import { describe, expect, it } from "vitest";
import { djConfig, playlistId } from "./config";

const ID = "37i9dQZF1DXbITWG1ZJKYt";

describe("playlistId", () => {
	it("takes an ID, a share link or a Spotify URI", () => {
		expect(playlistId(ID)).toBe(ID);
		expect(playlistId(`https://open.spotify.com/playlist/${ID}?si=abc123`)).toBe(ID);
		expect(playlistId(`https://open.spotify.com/intl-tr/playlist/${ID}?si=abc123`)).toBe(ID);
		expect(playlistId(`spotify:playlist:${ID}`)).toBe(ID);
		expect(playlistId(null)).toBeNull();
	});
});

describe("djConfig", () => {
	it("is ready for Spotify only when all four Spotify values are set", () => {
		const env = {
			SPOTIFY_CLIENT_ID: "id",
			SPOTIFY_CLIENT_SECRET: "secret",
			SPOTIFY_SOURCE_PLAYLIST_ID: `https://open.spotify.com/playlist/${ID}?si=x`,
			SPOTIFY_TARGET_PLAYLIST_ID: "target",
		} as unknown as NodeJS.ProcessEnv;

		expect(djConfig(env).spotify).toMatchObject({
			sourcePlaylistId: ID,
			targetPlaylistId: "target",
		});
		expect(djConfig({ ...env, SPOTIFY_TARGET_PLAYLIST_ID: "" }).spotify).toBeNull();
	});
});
