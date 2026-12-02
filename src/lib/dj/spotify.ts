import type { SpotifyConfig } from "./config";
import type { DjStore } from "./store";
import type { DjSong } from "./types";

const ACCOUNTS = "https://accounts.spotify.com";
const API = "https://api.spotify.com/v1";

export const SPOTIFY_SCOPES = [
	"playlist-read-private",
	"playlist-read-collaborative",
	"playlist-modify-public",
	"playlist-modify-private",
].join(" ");

export const SPOTIFY_KEYS = {
	refresh: "dj:spotify:refresh",
	access: "dj:spotify:access",
} as const;

export class SpotifyNotConnectedError extends Error {
	constructor() {
		super("Spotify is not connected: open /api/dj/spotify/login once.");
	}
}

/**
 * Spotify only returns a playlist's songs to its owner or a collaborator (February 2026 change);
 * for anyone else the `items` field is simply missing. Thrown instead of quietly reading 0 songs.
 */
export class SpotifyPlaylistUnreadableError extends Error {
	readonly reason: "not-owner" | "empty";
	constructor(reason: "not-owner" | "empty") {
		super(
			reason === "not-owner"
				? "Spotify returned no songs for the source playlist: the connected account must own it or collaborate on it."
				: "The source playlist has no playable songs.",
		);
		this.reason = reason;
	}
}

export interface SpotifyPlaylistInfo {
	id: string;
	name: string;
	ownerId: string;
	ownerName: string;
	/** Song count; null when Spotify withholds the songs (playlist not owned by the account). */
	total: number | null;
}

export interface SpotifyStatus {
	account: { id: string; name: string } | null;
	source: SpotifyPlaylistInfo | { error: string };
	target: SpotifyPlaylistInfo | { error: string };
}

export function authorizeUrl(clientId: string, redirectUri: string, state: string): string {
	const params = new URLSearchParams({
		response_type: "code",
		client_id: clientId,
		scope: SPOTIFY_SCOPES,
		redirect_uri: redirectUri,
		state,
	});
	return `${ACCOUNTS}/authorize?${params}`;
}

interface TokenResponse {
	access_token: string;
	expires_in: number;
	refresh_token?: string;
}

async function requestToken(
	config: Pick<SpotifyConfig, "clientId" | "clientSecret">,
	body: Record<string, string>,
	fetchImpl: typeof fetch,
): Promise<TokenResponse> {
	const basic = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64");
	const response = await fetchImpl(`${ACCOUNTS}/api/token`, {
		method: "POST",
		headers: {
			Authorization: `Basic ${basic}`,
			"Content-Type": "application/x-www-form-urlencoded",
		},
		body: new URLSearchParams(body),
		cache: "no-store",
	});
	if (!response.ok) {
		throw new Error(`Spotify token request failed: ${response.status} ${await response.text()}`);
	}
	return (await response.json()) as TokenResponse;
}

/** Finishes the owner's one-time login and stores the refresh token. */
export async function connectSpotify(
	config: SpotifyConfig,
	store: DjStore,
	code: string,
	redirectUri: string,
	fetchImpl: typeof fetch = fetch,
): Promise<void> {
	const token = await requestToken(
		config,
		{ grant_type: "authorization_code", code, redirect_uri: redirectUri },
		fetchImpl,
	);
	if (!token.refresh_token) throw new Error("Spotify did not return a refresh token");
	await store.set(SPOTIFY_KEYS.refresh, token.refresh_token);
	await store.set(SPOTIFY_KEYS.access, token.access_token, {
		ex: Math.max(token.expires_in - 60, 60),
	});
}

const PAGE_SIZE = 50;
const PARALLEL_PAGES = 6;

interface PlaylistPage {
	items?: PlaylistEntry[];
	next?: string | null;
	total?: number;
	limit?: number;
}

// Spotify's February 2026 changes renamed playlist "tracks" to "items"; accept both shapes.
interface PlaylistEntry {
	is_local?: boolean;
	item?: SpotifyTrack | null;
	track?: SpotifyTrack | null;
}

interface SpotifyTrack {
	id: string | null;
	type?: string;
	name: string;
	is_local?: boolean;
	duration_ms: number;
	artists: { name: string }[];
	album?: { images?: { url: string; width: number | null }[] };
}

export function toSong(entry: PlaylistEntry): DjSong | null {
	const track = entry.item ?? entry.track;
	if (!track?.id || entry.is_local || track.is_local) return null;
	if (track.type && track.type !== "track") return null;
	const images = [...(track.album?.images ?? [])].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
	return {
		id: track.id,
		title: track.name,
		artist: track.artists.map((artist) => artist.name).join(", "),
		duration: Math.round(track.duration_ms / 1000),
		bpm: null,
		coverUrl: images[0]?.url ?? null,
		spotifyId: track.id,
	};
}

export function createSpotify(
	config: SpotifyConfig,
	store: DjStore,
	fetchImpl: typeof fetch = fetch,
) {
	async function accessToken(): Promise<string> {
		const cached = await store.get(SPOTIFY_KEYS.access);
		if (cached) return cached;
		const refresh = await store.get(SPOTIFY_KEYS.refresh);
		if (!refresh) throw new SpotifyNotConnectedError();
		const token = await requestToken(
			config,
			{ grant_type: "refresh_token", refresh_token: refresh },
			fetchImpl,
		);
		if (token.refresh_token) await store.set(SPOTIFY_KEYS.refresh, token.refresh_token);
		await store.set(SPOTIFY_KEYS.access, token.access_token, {
			ex: Math.max(token.expires_in - 60, 60),
		});
		return token.access_token;
	}

	async function api(url: string, init: RequestInit = {}): Promise<Response> {
		const response = await fetchImpl(url.startsWith("http") ? url : `${API}${url}`, {
			...init,
			headers: { ...init.headers, Authorization: `Bearer ${await accessToken()}` },
			cache: "no-store",
		});
		if (!response.ok) {
			throw new Error(`Spotify ${init.method ?? "GET"} ${url} failed: ${response.status}`);
		}
		return response;
	}

	return {
		/**
		 * Every playable track in the source playlist. Large playlists (thousands of songs) are read
		 * a few pages at a time in parallel, so one request stays well inside the function time limit.
		 */
		async playlistSongs(): Promise<DjSong[]> {
			const path = `/playlists/${encodeURIComponent(config.sourcePlaylistId)}/items`;
			const readPage = async (url: string) => (await (await api(url)).json()) as PlaylistPage;

			const first = await readPage(`${path}?limit=${PAGE_SIZE}&offset=0&additional_types=track`);
			if (!Array.isArray(first.items)) throw new SpotifyPlaylistUnreadableError("not-owner");
			const pages = [first];

			if (typeof first.total === "number") {
				// Step by the page size Spotify actually used, in case it caps `limit` lower.
				const size = first.limit || first.items?.length || PAGE_SIZE;
				const offsets: number[] = [];
				for (let offset = size; offset < first.total; offset += size) offsets.push(offset);
				for (let i = 0; i < offsets.length; i += PARALLEL_PAGES) {
					const batch = offsets.slice(i, i + PARALLEL_PAGES);
					pages.push(
						...(await Promise.all(
							batch.map((offset) =>
								readPage(`${path}?limit=${size}&offset=${offset}&additional_types=track`),
							),
						)),
					);
				}
			} else {
				let next = first.next ?? null;
				while (next) {
					const page = await readPage(next);
					pages.push(page);
					next = page.next ?? null;
				}
			}

			const songs = pages.flatMap((page) =>
				(page.items ?? []).map((entry) => toSong(entry)).filter((song) => song !== null),
			);
			if (songs.length === 0) throw new SpotifyPlaylistUnreadableError("empty");
			return songs;
		},

		/** For the owner page: which account is connected and who owns each playlist. */
		async status(): Promise<SpotifyStatus> {
			let account: SpotifyStatus["account"] = null;
			try {
				const me = (await (await api("/me")).json()) as {
					id: string;
					display_name?: string | null;
				};
				account = { id: me.id, name: me.display_name || me.id };
			} catch (error) {
				if (error instanceof SpotifyNotConnectedError) {
					const notConnected = { error: "Spotify bağlı değil." };
					return { account: null, source: notConnected, target: notConnected };
				}
				throw error;
			}

			const info = async (id: string): Promise<SpotifyPlaylistInfo | { error: string }> => {
				try {
					const playlist = (await (await api(`/playlists/${encodeURIComponent(id)}`)).json()) as {
						id: string;
						name: string;
						owner: { id: string; display_name?: string | null };
						// "items" since February 2026; "tracks" before.
						items?: { total?: number };
						tracks?: { total?: number };
					};
					return {
						id: playlist.id,
						name: playlist.name,
						ownerId: playlist.owner.id,
						ownerName: playlist.owner.display_name || playlist.owner.id,
						total: playlist.items?.total ?? playlist.tracks?.total ?? null,
					};
				} catch (error) {
					return { error: error instanceof Error ? error.message : String(error) };
				}
			};

			const [source, target] = await Promise.all([
				info(config.sourcePlaylistId),
				info(config.targetPlaylistId),
			]);
			return { account, source, target };
		},

		/** Appends tracks to the end of the target playlist, in order. */
		async addTracks(spotifyIds: string[]): Promise<void> {
			for (let i = 0; i < spotifyIds.length; i += 100) {
				const uris = spotifyIds.slice(i, i + 100).map((id) => `spotify:track:${id}`);
				await api(`/playlists/${encodeURIComponent(config.targetPlaylistId)}/items`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ uris }),
				});
			}
		},
	};
}
