import { drawSongs, GROUPS_PER_ROUND, makeGroups, pickWinner, SONGS_PER_GROUP } from "./draw";
import type { DjStore } from "./store";
import type { DjGroupView, DjSong, DjState, DjWinner } from "./types";

// Spotify asks apps not to keep its metadata indefinitely: keep about one round of winners.
const HISTORY_SIZE = GROUPS_PER_ROUND;
const RECENT_SIZE = 10;
/** Votes and voter ids of a closed round are deleted after this. */
const CLOSED_ROUND_TTL_SECONDS = 7 * 24 * 60 * 60;
/**
 * Picks one network (IP address) can make in one group of a round per day: network keys are
 * anonymous and change every UTC day (network-hash.ts). A device picks once per group, but
 * clearing cookies makes a "new" device; this caps what that trick can add. It is above 1
 * because housemates, a studio's Wi-Fi or a mobile operator share one address.
 */
export const MAX_PICKS_PER_NETWORK = 8;

export const DJ_KEYS = {
	current: "dj:round:current",
	seq: "dj:round:seq",
	last: "dj:round:last",
	openLock: "dj:round:open-lock",
	round: (id: string) => `dj:round:${id}`,
	tickets: (id: string) => `dj:round:${id}:tickets`,
	/** "group:songId" → votes */
	votes: (id: string) => `dj:round:${id}:votes`,
	/** "group:songId:count" → ticket of the vote that reached that count (tie-breaks) */
	reached: (id: string) => `dj:round:${id}:reached`,
	/** "voterId:group" → songId */
	voters: (id: string) => `dj:round:${id}:voters`,
	/** "network:group" → picks from that network (key changes daily); deleted when the round ends */
	networks: (id: string) => `dj:round:${id}:networks`,
	closing: (id: string) => `dj:round:${id}:closing`,
	played: "dj:played",
	pending: "dj:pending",
	pendingLock: "dj:pending:lock",
	history: "dj:history",
} as const;

interface Round {
	id: string;
	number: number;
	groups: DjSong[][];
	status: "open" | "closed";
	/** Milliseconds; null for rounds stored before it was recorded. */
	openedAt: number | null;
	/** Started before groups existed: one group, with votes keyed by song id alone. */
	legacy: boolean;
}

/** What a server instance remembers about open rounds: their songs never change while open. */
export type RoundCache = Map<string, Omit<Round, "id" | "status">>;
const ROUND_CACHE_SIZE = 4;

export interface DjDeps {
	store: DjStore;
	/**
	 * Keeps open rounds' songs (about 20 KB each) in memory, so requests don't re-read them from
	 * Redis: fewer commands and far less bandwidth on Upstash's free tier. Per server instance.
	 */
	roundCache?: RoundCache;
	/** The songs rounds are drawn from. */
	loadPool: () => Promise<DjSong[]>;
	/** Appends winners to the Spotify playlist. Omitted in demo mode. */
	addTracks?: (spotifyIds: string[]) => Promise<void>;
	playlistUrl?: string | null;
	now?: () => Date;
	random?: () => number;
	onError?: (error: unknown) => void;
}

export type VoteResult =
	| { ok: true; state: DjState }
	| {
			ok: false;
			reason: "already-voted" | "closed" | "invalid" | "network-limit";
			myVote?: string;
			state: DjState;
	  };

export type StartResult =
	| { started: true; poolSize: number; groups: number }
	| { started: false; reason: "already-open" | "busy" }
	| { started: false; reason: "no-songs"; poolSize: number };

export type CloseNowResult =
	| { closed: null; state: DjState }
	| {
			closed: number;
			/** Each group's winner, in group order. Groups without votes have none. */
			winners: DjSong[];
			/** The winners are now on the Spotify playlist. */
			added: boolean;
			spotifyError: string | null;
			state: DjState;
	  };

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** One group's votes, keyed by song id. */
function groupCounts(
	round: Round,
	votes: Record<string, string>,
	group: number,
): Record<string, number> {
	return Object.fromEntries(
		(round.groups[group] ?? []).map((song) => {
			const raw = votes[`${group}:${song.id}`] ?? (round.legacy ? votes[song.id] : undefined);
			return [song.id, Number(raw ?? 0)];
		}),
	);
}

/** One group's tie-break tickets, keyed "songId:count" as pickWinner expects. */
function groupReached(
	round: Round,
	reached: Record<string, string>,
	group: number,
): Record<string, string> {
	const prefix = `${group}:`;
	const tickets: Record<string, string> = {};
	for (const [field, ticket] of Object.entries(reached)) {
		if (field.startsWith(prefix)) tickets[field.slice(prefix.length)] = ticket;
		else if (round.legacy) tickets[field] = ticket;
	}
	return tickets;
}

export function createDj(deps: DjDeps) {
	const { store } = deps;
	const now = () => deps.now?.() ?? new Date();
	const reportError =
		deps.onError ??
		// biome-ignore lint/suspicious/noConsole: server-side log for failed Spotify calls
		((error: unknown) => console.error("[dj]", error));

	async function loadRound(id: string): Promise<Round | null> {
		const cached = deps.roundCache?.get(id);
		if (cached) return { id, status: "open", ...cached };

		const hash = await store.hgetall(DJ_KEYS.round(id));
		if (!hash.number) return null;
		const legacy = hash.groups === undefined;
		const round: Round = {
			id,
			number: Number(hash.number),
			groups: legacy
				? [JSON.parse(hash.songs ?? "[]") as DjSong[]]
				: (JSON.parse(hash.groups ?? "[]") as DjSong[][]),
			status: hash.status === "closed" ? "closed" : "open",
			openedAt: Number(hash.openedAt) || null,
			legacy,
		};
		if (round.status === "open" && deps.roundCache) {
			if (deps.roundCache.size >= ROUND_CACHE_SIZE) deps.roundCache.clear();
			const { id: _id, status: _status, ...kept } = round;
			deps.roundCache.set(id, kept);
		}
		return round;
	}

	async function currentRound(): Promise<Round | null> {
		const id = await store.get(DJ_KEYS.current);
		return id ? loadRound(id) : null;
	}

	/**
	 * Ends a round and queues each group's winner for Spotify, in group order. Returns the
	 * winners, or null when another request is already closing this round.
	 */
	async function closeRound(round: Round): Promise<DjSong[] | null> {
		// Whatever happens next, this instance must re-read the round's status from Redis.
		deps.roundCache?.delete(round.id);
		// Exactly one caller closes a round, even if the owner presses the button twice.
		// The lock expires, so a close that crashed halfway is retried rather than stuck forever.
		if (!(await store.set(DJ_KEYS.closing(round.id), "1", { nx: true, ex: 300 }))) return null;

		const [votes, reached] = await Promise.all([
			store.hgetall(DJ_KEYS.votes(round.id)),
			store.hgetall(DJ_KEYS.reached(round.id)),
		]);
		const winners = round.groups.flatMap((songs, group) => {
			const winnerId = pickWinner(
				songs.map((song) => song.id),
				groupCounts(round, votes, group),
				groupReached(round, reached, group),
			);
			const winner = songs.find((song) => song.id === winnerId);
			return winner ? [winner] : [];
		});

		await store.hset(DJ_KEYS.round(round.id), {
			status: "closed",
			closedAt: String(now().getTime()),
			winnerIds: JSON.stringify(winners.map((song) => song.id)),
		});
		await Promise.all(
			[
				DJ_KEYS.round,
				DJ_KEYS.tickets,
				DJ_KEYS.votes,
				DJ_KEYS.reached,
				DJ_KEYS.voters,
				DJ_KEYS.closing,
			].map((key) => store.expire(key(round.id), CLOSED_ROUND_TTL_SECONDS)),
		);

		// The per-network counters have done their job; don't keep them.
		await store.del(DJ_KEYS.networks(round.id));

		for (const winner of winners) {
			await store.sadd(DJ_KEYS.played, winner.id);
			if (winner.spotifyId) await store.rpush(DJ_KEYS.pending, winner.spotifyId);
			const entry: DjWinner = { round: round.number, title: winner.title, artist: winner.artist };
			await store.lpush(DJ_KEYS.history, JSON.stringify(entry));
		}
		if (winners.length > 0) await store.ltrim(DJ_KEYS.history, 0, HISTORY_SIZE - 1);

		if ((await store.get(DJ_KEYS.current)) === round.id) await store.del(DJ_KEYS.current);
		return winners;
	}

	/**
	 * Draws 80 songs into 20 groups of 4 and opens a round. Only the owner starts rounds, and the
	 * round stays open (for days or weeks) until the owner ends it.
	 */
	async function openRound(): Promise<StartResult> {
		const at = now();
		if (!(await store.set(DJ_KEYS.openLock, "1", { nx: true, ex: 15 }))) {
			return { started: false, reason: "busy" };
		}

		try {
			if (await store.get(DJ_KEYS.current)) return { started: false, reason: "already-open" };
			const lastId = await store.get(DJ_KEYS.last);
			const previous = lastId ? await loadRound(lastId) : null;
			const exclude = new Set([
				...(await store.smembers(DJ_KEYS.played)),
				...(previous?.groups.flat().map((song) => song.id) ?? []),
			]);
			const pool = await deps.loadPool();
			const groups = makeGroups(
				drawSongs(pool, exclude, deps.random, GROUPS_PER_ROUND * SONGS_PER_GROUP),
			);
			if (groups.length === 0) return { started: false, reason: "no-songs", poolSize: pool.length };

			const number = await store.incr(DJ_KEYS.seq);
			// The number is for display; the id is unique even if the counter is ever reset, so a
			// browser's remembered picks never carry over to a different round.
			const id = `${number}-${at.getTime().toString(36)}`;
			await store.hset(DJ_KEYS.round(id), {
				number: String(number),
				groups: JSON.stringify(groups),
				status: "open",
				openedAt: String(at.getTime()),
			});
			await store.set(DJ_KEYS.current, id);
			await store.set(DJ_KEYS.last, id);
			return { started: true, poolSize: pool.length, groups: groups.length };
		} finally {
			await store.del(DJ_KEYS.openLock);
		}
	}

	/** Sends waiting winners to Spotify, oldest first. Failures stay queued for the next try. */
	async function flushPending(): Promise<void> {
		if (!deps.addTracks) return;
		if ((await store.llen(DJ_KEYS.pending)) === 0) return;
		if (!(await store.set(DJ_KEYS.pendingLock, "1", { nx: true, ex: 30 }))) return;

		try {
			const ids = await store.lrange(DJ_KEYS.pending, 0, -1);
			if (ids.length === 0) return;
			await deps.addTracks(ids);
			await store.ltrim(DJ_KEYS.pending, ids.length, -1);
		} finally {
			await store.del(DJ_KEYS.pendingLock);
		}
	}

	/** Retries Spotify adds that failed and clears a stale round pointer. Never opens or closes. */
	async function settle(): Promise<void> {
		const currentId = await store.get(DJ_KEYS.current);
		const round = currentId ? await loadRound(currentId) : null;
		if (currentId && round?.status !== "open") {
			// A closed round, or one whose data is gone: never let it block the next start.
			await store.del(DJ_KEYS.current);
		}

		try {
			await flushPending();
		} catch (error) {
			reportError(error);
		}
	}

	/** `known`: the open round the caller just loaded, so it isn't read again. */
	async function readState(known?: Round): Promise<DjState> {
		const at = now();
		const [round, history] = await Promise.all([
			known ?? currentRound(),
			store.lrange(DJ_KEYS.history, 0, RECENT_SIZE - 1),
		]);
		const base = {
			recent: history.map((entry) => JSON.parse(entry) as DjWinner),
			playlistUrl: deps.playlistUrl ?? null,
			serverTime: at.toISOString(),
		};

		if (round?.status === "open") {
			const votes = await store.hgetall(DJ_KEYS.votes(round.id));
			const groups: DjGroupView[] = round.groups.map((songs, group) => {
				const counts = groupCounts(round, votes, group);
				return { songs, counts, total: sum(Object.values(counts)) };
			});
			return {
				...base,
				status: "open",
				round: {
					id: round.id,
					number: round.number,
					groups,
					total: sum(groups.map((group) => group.total)),
					openedAt: round.openedAt === null ? null : new Date(round.openedAt).toISOString(),
				},
			};
		}

		return { ...base, status: "closed", round: null };
	}

	return {
		async getState(): Promise<DjState> {
			await settle();
			return readState();
		},

		/**
		 * One pick in one group. Each device picks once per group; picks are saved immediately.
		 * `network` (the anonymous daily key of the IP address) caps how many picks one network adds
		 * to a group in a day.
		 */
		async vote(
			voterId: string,
			roundId: string,
			group: number,
			songId: string,
			network?: string,
		): Promise<VoteResult> {
			const round = await currentRound();
			if (round?.id !== roundId || round.status !== "open") {
				return { ok: false, reason: "closed", state: await readState() };
			}
			if (!round.groups[group]?.some((song) => song.id === songId)) {
				return { ok: false, reason: "invalid", state: await readState() };
			}

			const voters = DJ_KEYS.voters(round.id);
			const voterField = `${voterId}:${group}`;
			const networks = DJ_KEYS.networks(round.id);
			const networkField = `${network}:${group}`;
			if (network && (await store.hincrby(networks, networkField, 1)) > MAX_PICKS_PER_NETWORK) {
				// Over the cap. A device repeating its own pick still hears "already picked".
				const myVote = await store.hget(voters, voterField);
				return myVote
					? { ok: false, reason: "already-voted", myVote, state: await readState(round) }
					: { ok: false, reason: "network-limit", state: await readState(round) };
			}

			if (!(await store.hsetnx(voters, voterField, songId))) {
				// A repeat from the same device isn't a new pick: give the network its slot back.
				if (network) await store.hincrby(networks, networkField, -1);
				const myVote = (await store.hget(voters, voterField)) ?? undefined;
				return { ok: false, reason: "already-voted", myVote, state: await readState() };
			}

			// Tickets number the votes in order, so a tie goes to the song that got there first.
			const ticket = await store.incr(DJ_KEYS.tickets(round.id));
			const count = await store.hincrby(DJ_KEYS.votes(round.id), `${group}:${songId}`, 1);
			await store.hset(DJ_KEYS.reached(round.id), {
				[`${group}:${songId}:${count}`]: String(ticket),
			});
			return { ok: true, state: await readState(round) };
		},

		/** Owner tool (/api/dj/admin): opens a round of 20 groups that stays open until ended. */
		async startRound(): Promise<StartResult & { state: DjState }> {
			await settle();
			const result = await openRound();
			return { ...result, state: await readState() };
		},

		/**
		 * Owner tool (/api/dj/admin): ends the open round and sends each group's winner to Spotify.
		 * This is the only way a round ends. No new round opens until the owner starts one.
		 */
		async closeNow(): Promise<CloseNowResult> {
			const round = await currentRound();
			if (round?.status !== "open") return { closed: null, state: await readState() };

			const winners = await closeRound(round);
			// Another request is closing it right now (a double press).
			if (winners === null) return { closed: null, state: await readState() };
			let spotifyError: string | null = null;
			try {
				await flushPending();
			} catch (error) {
				spotifyError = error instanceof Error ? error.message : String(error);
			}
			const added =
				winners.some((song) => song.spotifyId) &&
				spotifyError === null &&
				(await store.llen(DJ_KEYS.pending)) === 0;

			await settle();
			return { closed: round.number, winners, added, spotifyError, state: await readState() };
		},

		/**
		 * Owner tool (/api/dj/admin): empties "Son eklenenler" on the page. Only that list: the
		 * winners stay on the Spotify playlist (and in its queue if not sent yet) and are still never
		 * drawn again.
		 */
		async clearRecent(): Promise<{ cleared: number; state: DjState }> {
			const cleared = await store.llen(DJ_KEYS.history);
			if (cleared > 0) await store.del(DJ_KEYS.history);
			return { cleared, state: await readState() };
		},
	};
}

export type Dj = ReturnType<typeof createDj>;
