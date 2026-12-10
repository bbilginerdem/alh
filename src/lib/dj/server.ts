import bpmTable from "@/data/dj-bpm.json";
import { MIN_ADMIN_TOKEN_LENGTH } from "./auth";
import { type BpmRow, createBpmLookup } from "./bpm";
import { djConfig } from "./config";
import { createSharedCache } from "./guard";
import { packPool, unpackPool } from "./pool";
import { createDj, type Dj, type RoundCache } from "./rounds";
import { createSpotify, type SpotifyStatus } from "./spotify";
import { createMemoryStore, createUpstashStore, type DjStore } from "./store";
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
 * The public round state, shared by every visitor and kept in memory for 5 seconds. Requests
 * that dodge Vercel's CDN cache with made-up query strings then cost no Redis commands.
 */
export const sharedState = createSharedCache(async () => {
	const dj = getDj();
	return dj ? dj.getState() : notReadyState();
}, 5_000);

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
