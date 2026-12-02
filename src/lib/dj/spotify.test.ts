import { describe, expect, it, vi } from "vitest";
import { packPool, unpackPool } from "./pool";
import {
	createSpotify,
	SPOTIFY_KEYS,
	SpotifyNotConnectedError,
	SpotifyPlaylistUnreadableError,
	toSong,
} from "./spotify";
import { createMemoryStore } from "./store";

const CONFIG = {
	clientId: "client",
	clientSecret: "secret",
	sourcePlaylistId: "source",
	targetPlaylistId: "target",
};

const track = (id: string, name = `Song ${id}`) => ({
	id,
	type: "track",
	name,
	duration_ms: 190_400,
	artists: [{ name: "Count Basie" }, { name: "Lester Young" }],
	album: {
		images: [
			{ url: "https://i.scdn.co/640", width: 640 },
			{ url: "https://i.scdn.co/64", width: 64 },
		],
	},
});

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("toSong", () => {
	it("reads both the new `item` and the old `track` playlist entry shapes", () => {
		const expected = {
			id: "1",
			title: "Song 1",
			artist: "Count Basie, Lester Young",
			duration: 190,
			bpm: null,
			coverUrl: "https://i.scdn.co/64",
			spotifyId: "1",
		};
		expect(toSong({ item: track("1") })).toEqual(expected);
		expect(toSong({ track: track("1") })).toEqual(expected);
	});

	it("skips local files, episodes and removed tracks", () => {
		expect(toSong({ is_local: true, item: track("1") })).toBeNull();
		expect(toSong({ item: { ...track("2"), type: "episode" } })).toBeNull();
		expect(toSong({ item: null })).toBeNull();
	});
});

describe("createSpotify", () => {
	it("asks for the one-time login when no refresh token is stored", async () => {
		const spotify = createSpotify(CONFIG, createMemoryStore(), vi.fn());
		await expect(spotify.addTracks(["x"])).rejects.toBeInstanceOf(SpotifyNotConnectedError);
	});

	it("refreshes the token, then appends winners to the target playlist", async () => {
		const store = createMemoryStore();
		await store.set(SPOTIFY_KEYS.refresh, "refresh-1");
		const fetchMock = vi.fn(async (url: string | URL | Request, _init?: RequestInit) => {
			if (String(url).includes("/api/token")) {
				return json({ access_token: "access-1", expires_in: 3600, refresh_token: "refresh-2" });
			}
			return json({ snapshot_id: "s" }, 201);
		});

		await createSpotify(CONFIG, store, fetchMock).addTracks(["a", "b"]);

		const [url, init] = fetchMock.mock.calls[1] ?? [];
		expect(String(url)).toBe("https://api.spotify.com/v1/playlists/target/items");
		expect(init?.method).toBe("POST");
		expect(JSON.parse(String(init?.body))).toEqual({
			uris: ["spotify:track:a", "spotify:track:b"],
		});
		expect((init?.headers as Record<string, string> | undefined)?.Authorization).toBe(
			"Bearer access-1",
		);
		expect(await store.get(SPOTIFY_KEYS.refresh)).toBe("refresh-2");
	});

	it("reads every page of the source playlist", async () => {
		const store = createMemoryStore();
		await store.set(SPOTIFY_KEYS.access, "access-1");
		const fetchMock = vi.fn(async (url: string | URL | Request) =>
			String(url).includes("page=2")
				? json({ items: [{ item: track("3") }], next: null })
				: json({
						items: [{ item: track("1") }, { is_local: true, item: track("2") }],
						next: "https://api.spotify.com/v1/playlists/source/items?page=2",
					}),
		);

		const songs = await createSpotify(CONFIG, store, fetchMock).playlistSongs();

		expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/playlists/source/items");
		expect(songs.map((song) => song.id)).toEqual(["1", "3"]);
	});

	it("reads a 3,600-song playlist in parallel pages, keeping playlist order", async () => {
		const store = createMemoryStore();
		await store.set(SPOTIFY_KEYS.access, "access-1");
		const total = 3600;
		let inFlight = 0;
		let maxInFlight = 0;
		const fetchMock = vi.fn(async (url: string | URL | Request) => {
			inFlight++;
			maxInFlight = Math.max(maxInFlight, inFlight);
			await new Promise((resolve) => setTimeout(resolve, 1));
			inFlight--;
			const params = new URL(String(url), "https://api.spotify.com").searchParams;
			const offset = Number(params.get("offset"));
			const limit = Number(params.get("limit"));
			const items = Array.from({ length: Math.min(limit, total - offset) }, (_, i) => ({
				item: track(String(offset + i)),
			}));
			return json({ items, total, limit, next: null });
		});

		const songs = await createSpotify(CONFIG, store, fetchMock).playlistSongs();

		expect(fetchMock).toHaveBeenCalledTimes(72);
		expect(maxInFlight).toBeGreaterThan(1);
		expect(maxInFlight).toBeLessThanOrEqual(6);
		expect(songs).toHaveLength(total);
		expect(songs.slice(0, 3).map((song) => song.id)).toEqual(["0", "1", "2"]);
		expect(songs.at(-1)?.id).toBe("3599");
	});
});

describe("cached playlist", () => {
	it("survives packing and stays small", () => {
		const songs = Array.from({ length: 3600 }, (_, i) => ({
			...(toSong({ item: track(`id${i}`, `Some Swing Tune Number ${i}`) }) as NonNullable<
				ReturnType<typeof toSong>
			>),
			coverUrl: `https://i.scdn.co/image/ab67616d00004851${"0".repeat(24)}${i}`,
		}));
		const packed = packPool(songs);
		expect(unpackPool(packed)).toEqual(songs);
		expect(packed.length).toBeLessThan(700_000);
	});
});

describe("source playlist checks", () => {
	const connectedStore = async () => {
		const store = createMemoryStore();
		await store.set(SPOTIFY_KEYS.access, "access-1");
		return store;
	};

	it("says so when Spotify withholds the songs of a playlist the account doesn't own", async () => {
		const fetchMock = vi.fn(async () => json({ total: 3600, limit: 50, next: null }));
		const spotify = createSpotify(CONFIG, await connectedStore(), fetchMock);
		await expect(spotify.playlistSongs()).rejects.toMatchObject({ reason: "not-owner" });
	});

	it("says so when the playlist has no playable songs", async () => {
		const fetchMock = vi.fn(async () =>
			json({ items: [{ is_local: true, item: track("1") }], total: 1, limit: 50, next: null }),
		);
		const spotify = createSpotify(CONFIG, await connectedStore(), fetchMock);
		await expect(spotify.playlistSongs()).rejects.toBeInstanceOf(SpotifyPlaylistUnreadableError);
	});

	it("reports the connected account and each playlist's owner", async () => {
		const fetchMock = vi.fn(async (url: string | URL | Request) => {
			const path = String(url);
			if (path.endsWith("/me")) return json({ id: "me", display_name: "Behzat" });
			if (path.includes("/playlists/source")) {
				return json({
					id: "source",
					name: "Swing pool",
					owner: { id: "someone", display_name: "X" },
				});
			}
			return json({ id: "target", name: "Votes", owner: { id: "me", display_name: "Behzat" } });
		});
		const status = await createSpotify(CONFIG, await connectedStore(), fetchMock).status();
		expect(status.account).toEqual({ id: "me", name: "Behzat" });
		expect(status.source).toMatchObject({ name: "Swing pool", ownerId: "someone" });
		expect(status.target).toMatchObject({ name: "Votes", ownerId: "me" });
	});

	it("reports a missing connection instead of failing", async () => {
		const status = await createSpotify(CONFIG, createMemoryStore(), vi.fn()).status();
		expect(status.account).toBeNull();
	});
});
