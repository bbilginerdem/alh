// /dj settings are read straight from process.env instead of src/lib/env.mts: they are all
// optional, and env.mts throws when the contact-form keys are missing (as they are locally).

export interface SpotifyConfig {
	clientId: string;
	clientSecret: string;
	/** Songs are drawn from this playlist. */
	sourcePlaylistId: string;
	/** Winners are appended to this playlist. */
	targetPlaylistId: string;
}

export interface DjConfig {
	/** Built-in songs, memory store, no Spotify. For local work and tests. */
	demo: boolean;
	upstash: { url: string; token: string } | null;
	spotify: SpotifyConfig | null;
	adminToken: string | null;
	cronSecret: string | null;
	production: boolean;
}

export function djConfig(env: NodeJS.ProcessEnv = process.env): DjConfig {
	const value = (name: string) => env[name]?.trim() || null;
	const url = value("UPSTASH_REDIS_REST_URL");
	const token = value("UPSTASH_REDIS_REST_TOKEN");
	const clientId = value("SPOTIFY_CLIENT_ID");
	const clientSecret = value("SPOTIFY_CLIENT_SECRET");
	const sourcePlaylistId = value("SPOTIFY_SOURCE_PLAYLIST_ID");
	const targetPlaylistId = value("SPOTIFY_TARGET_PLAYLIST_ID");

	return {
		demo: value("DJ_DEMO") === "1",
		upstash: url && token ? { url, token } : null,
		spotify:
			clientId && clientSecret && sourcePlaylistId && targetPlaylistId
				? { clientId, clientSecret, sourcePlaylistId, targetPlaylistId }
				: null,
		adminToken: value("DJ_ADMIN_TOKEN"),
		cronSecret: value("CRON_SECRET"),
		production: env.NODE_ENV === "production",
	};
}
