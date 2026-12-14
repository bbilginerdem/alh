import type { DjStore } from "./store";

// "Şarkı öner": visitors suggest songs for the source playlist. Only the owner ever sees them
// (on /api/dj/admin), so nothing a visitor types is shown to another visitor. Every limit below
// is a hard cap on what this feature can write to Redis, whoever is sending.

/** Different songs the box holds. When it is full, new songs are refused until the owner clears it. */
export const MAX_SUGGESTIONS = 200;
/** Above 1 because housemates, a studio's Wi-Fi or a mobile operator share one address. */
export const MAX_SUGGESTIONS_PER_NETWORK_PER_DAY = 10;
/** From everyone together: many addresses (a botnet) still can't write more than this in a day. */
export const MAX_SUGGESTIONS_PER_DAY = 300;

const DAY_SECONDS = 24 * 60 * 60;
/** The field counting every network's suggestions of the day; network keys are hex, so no clash. */
const EVERYONE = "*";

export const SUGGEST_KEYS = {
	/** song key → {title, artist, at} (JSON) */
	items: "dj:suggest:items",
	/** song key → networks that suggested it */
	counts: "dj:suggest:counts",
	/** "1" while the owner has turned suggestions off */
	off: "dj:suggest:off",
	/** "networkKey|song key" → "1", per calendar month: a network counts once per song */
	seen: (month: string) => `dj:suggest:seen:${month}`,
	/** networkKey → suggestions sent that day (UTC) */
	quota: (day: string) => `dj:suggest:quota:${day}`,
} as const;

export interface DjSuggestion {
	key: string;
	title: string;
	artist: string;
	/** Networks that suggested it. */
	count: number;
	/** First suggested, in milliseconds. */
	at: number;
}

export type SuggestResult =
	/** `duplicate`: this network had already suggested this song; nothing changed. */
	| { ok: true; duplicate: boolean; count: number | null }
	| { ok: false; reason: "closed" | "rate-limited" | "daily-limit" | "full" };

interface SuggestionsDeps {
	store: DjStore;
	now?: () => Date;
}

export function createSuggestions({ store, now = () => new Date() }: SuggestionsDeps) {
	const stamps = (at: Date) => {
		const iso = at.toISOString();
		const previous = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() - 1, 1));
		return {
			day: iso.slice(0, 10),
			month: iso.slice(0, 7),
			previousMonth: previous.toISOString().slice(0, 7),
		};
	};

	return {
		async isOpen(): Promise<boolean> {
			return (await store.get(SUGGEST_KEYS.off)) === null;
		},

		/** Owner tool: turns the box back on. */
		async open(): Promise<void> {
			await store.del(SUGGEST_KEYS.off);
		},

		/** Owner tool: turns the box off: nothing is accepted. */
		async close(): Promise<void> {
			await store.set(SUGGEST_KEYS.off, "1");
		},

		/**
		 * Records one suggestion that has already passed `parseSuggestion`. `network` is the keyed
		 * hash of the sender's address: it is what the daily limit and "once per song" are counted by.
		 */
		async add(
			suggestion: { title: string; artist: string; key: string },
			network: string,
		): Promise<SuggestResult> {
			if ((await store.get(SUGGEST_KEYS.off)) !== null) return { ok: false, reason: "closed" };

			const at = now();
			const { day, month } = stamps(at);
			const quota = SUGGEST_KEYS.quota(day);
			const sent = await store.hincrby(quota, network, 1);
			if (sent === 1) await store.expire(quota, 2 * DAY_SECONDS);
			if (sent > MAX_SUGGESTIONS_PER_NETWORK_PER_DAY) return { ok: false, reason: "rate-limited" };
			if ((await store.hincrby(quota, EVERYONE, 1)) > MAX_SUGGESTIONS_PER_DAY) {
				return { ok: false, reason: "daily-limit" };
			}

			const seen = SUGGEST_KEYS.seen(month);
			const seenField = `${network}|${suggestion.key}`;
			if (!(await store.hsetnx(seen, seenField, "1"))) {
				return { ok: true, duplicate: true, count: null };
			}
			// The network hashes are only needed for a while: this month's are gone 40 days after
			// the month's last suggestion.
			await store.expire(seen, 40 * DAY_SECONDS);

			const entry = JSON.stringify({
				title: suggestion.title,
				artist: suggestion.artist,
				at: at.getTime(),
			});
			const fresh = await store.hsetnx(SUGGEST_KEYS.items, suggestion.key, entry);
			if (fresh && (await store.hlen(SUGGEST_KEYS.items)) > MAX_SUGGESTIONS) {
				await store.hdel(SUGGEST_KEYS.items, suggestion.key);
				await store.hdel(seen, seenField);
				return { ok: false, reason: "full" };
			}
			const count = await store.hincrby(SUGGEST_KEYS.counts, suggestion.key, 1);
			return { ok: true, duplicate: false, count };
		},

		/** Owner page: the most suggested first, then the newest. */
		async list(): Promise<DjSuggestion[]> {
			const [items, counts] = await Promise.all([
				store.hgetall(SUGGEST_KEYS.items),
				store.hgetall(SUGGEST_KEYS.counts),
			]);
			const suggestions: DjSuggestion[] = [];
			for (const [key, raw] of Object.entries(items)) {
				try {
					const entry = JSON.parse(raw) as { title?: unknown; artist?: unknown; at?: unknown };
					if (typeof entry.title !== "string" || typeof entry.artist !== "string") continue;
					suggestions.push({
						key,
						title: entry.title,
						artist: entry.artist,
						count: Math.max(1, Number(counts[key]) || 1),
						at: Number(entry.at) || 0,
					});
				} catch {
					// An entry that isn't ours: leave it out.
				}
			}
			return suggestions.sort((a, b) => b.count - a.count || b.at - a.at);
		},

		/** Owner tool: deletes one suggestion. The same network can't put it back this month. */
		async remove(key: string): Promise<boolean> {
			const removed = await store.hdel(SUGGEST_KEYS.items, key);
			await store.hdel(SUGGEST_KEYS.counts, key);
			return removed;
		},

		/** Owner tool: empties the box and starts everyone's limits over. */
		async clear(): Promise<number> {
			const { day, month, previousMonth } = stamps(now());
			const cleared = await store.hlen(SUGGEST_KEYS.items);
			await Promise.all(
				[
					SUGGEST_KEYS.items,
					SUGGEST_KEYS.counts,
					SUGGEST_KEYS.seen(month),
					SUGGEST_KEYS.seen(previousMonth),
					SUGGEST_KEYS.quota(day),
				].map((key) => store.del(key)),
			);
			return cleared;
		},
	};
}

export type Suggestions = ReturnType<typeof createSuggestions>;
