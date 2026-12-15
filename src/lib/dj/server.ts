import bpmTable from "@/data/dj-bpm.json";
import { clientIp, networkHash } from "@/lib/network-hash";
import { MIN_ADMIN_TOKEN_LENGTH } from "./auth";
import { type BpmRow, createBpmLookup } from "./bpm";
import { djConfig } from "./config";
import { createSharedCache } from "./guard";
import { packPool, unpackPool } from "./pool";
import { createDj, type Dj, type RoundCache } from "./rounds";
import { createSpotify, type SpotifyStatus } from "./spotify";
import { createMemoryStore, createUpstashStore, type DjStore } from "./store";
import { createSuggestions, type Suggestions } from "./suggestions";
import type { DjSong, DjState } from "./types";

/** Cached copy of the source playlist, so a new round doesn't re-read Spotify every time. */
export const POOL_KEY = "dj:pool";
const POOL_TTL_SECONDS = 6 * 60 * 60;

export const VOTER_COOKIE = "dj_voter";
export const OAUTH_STATE_COOKIE = "dj_oauth_state";

const lookupBpm = createBpmLookup(bpmTable as unknown as BpmRow[]);
const withBpm = (songs: DjSong[]) =>
	songs.map((song) => ({ ...song, bpm: song.bpm ?? lookupBpm(song.title, song.artist) }));

/** DJ_DEMO=1: songs from the BPM table, without Spotify ids (no previews, no playlist adds). */
function demoPool(): DjSong[] {
	return (bpmTable as unknown as BpmRow[]).slice(0, 240).map(([title, artist, bpm], index) => ({
		id: `demo-${index + 1}`,
		title,
		artist,
		duration: 0,
		bpm,
		coverUrl: null,
		spotifyId: null,
	}));
}

/** Open rounds' songs, kept for as long as this server instance lives. */
const roundCache: RoundCache = new Map();

const globalForDj = globalThis as typeof globalThis & { __djMemoryStore?: DjStore };

/** Upstash in production; memory in demo mode and in local runs without Upstash keys. */
export function getDjStore(): DjStore | null {
	const config = djConfig();
	if (!config.demo && config.upstash) {
		return createUpstashStore(config.upstash.url, config.upstash.token);
	}
	if (config.demo || !config.production) {
		globalForDj.__djMemoryStore ??= createMemoryStore();
		return globalForDj.__djMemoryStore;
	}
	return null;
}

/** Null when /calma-listesi-olustur isn't set up yet. */
export function getDj(): Dj | null {
	const config = djConfig();
	const store = getDjStore();
	if (!store) return null;
	if (config.demo) return createDj({ store, roundCache, loadPool: async () => demoPool() });
	if (!config.spotify) return null;

	const spotify = createSpotify(config.spotify, store);
	return createDj({
		store,
		roundCache,
		async loadPool() {
			const cached = await store.get(POOL_KEY);
			if (cached) return withBpm(unpackPool(cached));
			const songs = await spotify.playlistSongs();
			if (songs.length > 0) {
				try {
					await store.set(POOL_KEY, packPool(songs), { ex: POOL_TTL_SECONDS });
				} catch (error) {
					// Not fatal: the round still opens; the playlist is just read again next time.
					// biome-ignore lint/suspicious/noConsole: server-side log
					console.error("[dj] caching the playlist failed", error);
				}
			}
			return withBpm(songs);
		},
		addTracks: (spotifyIds) => spotify.addTracks(spotifyIds),
		playlistUrl: `https://open.spotify.com/playlist/${config.spotify.targetPlaylistId}`,
	});
}

/** For the owner page. Null when Spotify isn't configured. */
export async function getSpotifyStatus(): Promise<SpotifyStatus | null> {
	const config = djConfig();
	const store = getDjStore();
	if (!config.spotify || !store || config.demo) return null;
	return createSpotify(config.spotify, store).status();
}

/**
 * "Şarkı öner". Null until voting is set up and the owner key works: without the owner page
 * nobody could read the suggestions, and the key is what keeps the network hashes one-way.
 */
export function getSuggestions(): Suggestions | null {
	const store = getDjStore();
	if (!store || !getDj() || !ownerKey().key) return null;
	return createSuggestions({ store });
}

/**
 * Whether the suggestion box is open, remembered for a minute per server instance: it only
 * changes when the owner flips it, and visitors' polls shouldn't each pay a Redis read for it.
 */
export const suggestionsOpen = createSharedCache(async () => {
	try {
		return (await getSuggestions()?.isOpen()) ?? false;
	} catch (error) {
		// biome-ignore lint/suspicious/noConsole: server-side log
		console.error("[dj] suggestions", error);
		return false;
	}
}, 60_000);

/**
 * The public round state, shared by every visitor and kept in memory for 5 seconds. Requests
 * that dodge Vercel's CDN cache with made-up query strings then cost no Redis commands.
 */
export const sharedState = createSharedCache(async (): Promise<DjState> => {
	const dj = getDj();
	const [state, suggestOpen] = await Promise.all([
		dj ? dj.getState() : notReadyState(),
		suggestionsOpen.get(),
	]);
	return { ...state, suggestOpen };
}, 5_000);

/**
 * The visitor's network as an anonymous key that changes every UTC day (see network-hash.ts);
 * the address itself is never stored. Callers have already checked that voting is set up.
 */
export async function requestNetwork(headers: Headers): Promise<string> {
	const store = getDjStore();
	if (!store) throw new Error("DJ store is not configured");
	return networkHash({
		store,
		secret: djConfig().adminToken,
		purpose: "dj-network",
		ip: clientIp(headers),
	});
}

/**
 * Senders this server instance already knows are over a suggestion limit today. They are turned
 * away from memory, so hammering the endpoint costs no Redis commands at all.
 */
const overLimit = { networks: new Map<string, number>(), everyoneUntil: 0 };
const MAX_REMEMBERED_NETWORKS = 5_000;

const nextUtcMidnight = (now: number) => {
	const day = new Date(now);
	return Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() + 1);
};

export const suggestLimits = {
	/** The limit this sender is known to be over, if any. */
	check(network: string, now = Date.now()): "rate-limited" | "daily-limit" | null {
		if (overLimit.everyoneUntil > now) return "daily-limit";
		const until = overLimit.networks.get(network);
		if (until === undefined) return null;
		if (until > now) return "rate-limited";
		overLimit.networks.delete(network);
		return null;
	},
	/** Both limits are per UTC day, so they are remembered until midnight. */
	remember(reason: "rate-limited" | "daily-limit", network: string, now = Date.now()) {
		if (reason === "daily-limit") {
			overLimit.everyoneUntil = nextUtcMidnight(now);
			return;
		}
		if (overLimit.networks.size >= MAX_REMEMBERED_NETWORKS) overLimit.networks.clear();
		overLimit.networks.set(network, nextUtcMidnight(now));
	},
	/** The owner emptied the box: everyone's limits start over. */
	reset() {
		overLimit.networks.clear();
		overLimit.everyoneUntil = 0;
	},
};

export function notReadyState(): DjState {
	return {
		status: "not-ready",
		round: null,
		recent: [],
		playlistUrl: null,
		serverTime: new Date().toISOString(),
	};
}

/**
 * The owner key (DJ_ADMIN_TOKEN) when it can be used to sign in. `tooShort`: it is set but, in
 * production, too short to be safe, so the owner page stays closed.
 */
export function ownerKey(): { key: string | null; tooShort: boolean } {
	const { adminToken, production } = djConfig();
	if (!adminToken) return { key: null, tooShort: false };
	if (production && adminToken.length < MIN_ADMIN_TOKEN_LENGTH)
		return { key: null, tooShort: true };
	return { key: adminToken, tooShort: false };
}
