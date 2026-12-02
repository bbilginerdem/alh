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
		/** Every playable track in the source playlist. */
		async playlistSongs(): Promise<DjSong[]> {
			const songs: DjSong[] = [];
			let next: string | null =
				`/playlists/${encodeURIComponent(config.sourcePlaylistId)}/items?limit=50&additional_types=track`;
			while (next) {
				const page = (await (await api(next)).json()) as {
					items?: PlaylistEntry[];
					next?: string | null;
				};
				for (const entry of page.items ?? []) {
					const song = toSong(entry);
					if (song) songs.push(song);
				}
				next = page.next ?? null;
			}
			return songs;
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
