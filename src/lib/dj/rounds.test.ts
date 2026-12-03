import { describe, expect, it, vi } from "vitest";
import { createDj, DJ_KEYS, type RoundCache } from "./rounds";
import { createMemoryStore, type DjStore } from "./store";
import type { DjSong } from "./types";

const song = (n: number): DjSong => ({
	id: `t${n}`,
	title: `Tune ${n}`,
	artist: "Band",
	duration: 180,
	bpm: null,
	coverUrl: null,
	spotifyId: `t${n}`,
});

const POOL: DjSong[] = Array.from({ length: 200 }, (_, i) => song(i + 1));

// 12:00 in Ankara.
const NOON = new Date("2026-12-02T09:00:00Z");

function setup(
	options: {
		pool?: DjSong[];
		addTracks?: (ids: string[]) => Promise<void>;
		roundCache?: RoundCache;
	} = {},
) {
	let now = NOON;
	const memory = createMemoryStore(() => now.getTime());
	// Counts HGETALL reads per key, to check what the round cache saves.
	const reads = new Map<string, number>();
	const store: DjStore = {
		...memory,
		hgetall: (key) => {
			reads.set(key, (reads.get(key) ?? 0) + 1);
			return memory.hgetall(key);
		},
	};
	const addTracks = vi.fn(options.addTracks ?? (async () => {}));
	const dj = createDj({
		store,
		roundCache: options.roundCache,
		loadPool: async () => options.pool ?? POOL,
		addTracks,
		now: () => now,
		onError: () => {},
	});
	return {
		dj,
		store,
		reads,
		addTracks,
		setNow: (iso: string) => {
			now = new Date(iso);
		},
	};
}

async function openRound(dj: ReturnType<typeof setup>["dj"]) {
	await dj.startRound();
	const state = await dj.getState();
	if (!state.round) throw new Error("expected an open round");
	return state.round;
}

/** Song ids of one group. */
const ids = (round: Awaited<ReturnType<typeof openRound>>, group: number) =>
	(round.groups[group]?.songs ?? []).map((s) => s.id) as [string, string, string, string];

describe("rounds", () => {
	it("opens nothing on its own", async () => {
		const { dj } = setup();
		expect(await dj.getState()).toMatchObject({ status: "closed", round: null });
	});

	it("the owner starts round #1: 20 groups of 4 different songs, ending 21:00 Ankara", async () => {
		const { dj } = setup();
		expect(await dj.startRound()).toMatchObject({ started: true, poolSize: 200, groups: 20 });
		const round = (await dj.getState()).round;
		expect(round?.number).toBe(1);
		expect(round?.groups).toHaveLength(20);
		expect(round?.groups.every((group) => group.songs.length === 4)).toBe(true);
		const all = round?.groups.flatMap((group) => group.songs.map((s) => s.id)) ?? [];
		expect(new Set(all).size).toBe(80);
		expect(round?.deadline).toBe("2026-12-02T18:00:00.000Z");
		expect(round?.total).toBe(0);
	});

	it("makes fewer groups from a small pool, keeping a short last group", async () => {
		const { dj } = setup({ pool: POOL.slice(0, 10) });
		expect(await dj.startRound()).toMatchObject({ started: true, groups: 3 });
		const round = (await dj.getState()).round;
		expect(round?.groups.map((group) => group.songs.length)).toEqual([4, 4, 2]);
	});

	it("takes one pick per device per group, and rejects bad picks", async () => {
		const { dj } = setup();
		const round = await openRound(dj);
		const [a, b] = ids(round, 0);
		const [c] = ids(round, 1);

		const first = await dj.vote("device-1", round.id, 0, a);
		expect(first.ok).toBe(true);
		expect(first.state.round?.groups[0]?.counts[a]).toBe(1);
		expect(first.state.round?.total).toBe(1);

		expect(await dj.vote("device-1", round.id, 0, b)).toMatchObject({
			ok: false,
			reason: "already-voted",
			myVote: a,
		});
		// A different group is a separate pick.
		expect((await dj.vote("device-1", round.id, 1, c)).ok).toBe(true);

		expect(await dj.vote("device-2", round.id, 0, c)).toMatchObject({ reason: "invalid" });
		expect(await dj.vote("device-2", round.id, 99, a)).toMatchObject({ reason: "invalid" });
		expect(await dj.vote("device-2", "999", 0, a)).toMatchObject({ reason: "closed" });
	});

	it("at 21:00 adds each group's winner in group order, skipping groups without votes", async () => {
		const { dj, addTracks, setNow } = setup();
		const round = await openRound(dj);
		const [a, b] = ids(round, 0);
		const [, , c] = ids(round, 3);
		await dj.vote("d1", round.id, 0, a);
		await dj.vote("d2", round.id, 0, a);
		await dj.vote("d3", round.id, 0, b);
		await dj.vote("d1", round.id, 3, c);

		setNow("2026-12-02T18:00:05Z");
		const evening = await dj.getState();
		expect(evening.status).toBe("closed");
		expect(addTracks).toHaveBeenCalledWith([a, c]);
		expect(evening.recent.map((winner) => winner.round)).toEqual([1, 1]);
		expect(await dj.vote("d4", round.id, 0, a)).toMatchObject({ ok: false, reason: "closed" });

		// Nothing reopens on its own; a round started at 22:00 Ankara runs until 21:00 tomorrow.
		setNow("2026-12-02T21:00:01Z");
		expect(await dj.getState()).toMatchObject({ status: "closed", round: null });
		setNow("2026-12-02T19:00:00Z");
		const next = (await dj.startRound()).state.round;
		expect(next?.number).toBe(2);
		expect(next?.deadline).toBe("2026-12-03T18:00:00.000Z");
		const before = new Set(round.groups.flatMap((group) => group.songs.map((s) => s.id)));
		const after = next?.groups.flatMap((group) => group.songs.map((s) => s.id)) ?? [];
		expect(after.some((id) => before.has(id))).toBe(false);
	});

	it("breaks a tie inside a group in favour of the song that got there first", async () => {
		const { dj, addTracks, setNow } = setup();
		const round = await openRound(dj);
		const [a, b] = ids(round, 5);
		for (let i = 0; i < 20; i++) {
			await dj.vote(`device-${i}`, round.id, 5, i % 2 === 0 ? b : a);
		}
		setNow("2026-12-02T18:00:00Z");
		await dj.getState();
		expect(addTracks).toHaveBeenCalledWith([b]);
	});

	it("adds nothing when a round ends without votes", async () => {
		const { dj, addTracks, setNow } = setup();
		await openRound(dj);
		setNow("2026-12-02T19:00:00Z");
		const state = await dj.getState();
		expect(state.status).toBe("closed");
		expect(state.recent).toEqual([]);
		expect(addTracks).not.toHaveBeenCalled();
	});

	it("keeps failed Spotify adds queued, in order, and retries them", async () => {
		let fail = true;
		const { dj, store, addTracks, setNow } = setup({
			addTracks: async () => {
				if (fail) throw new Error("Spotify down");
			},
		});

		const first = await openRound(dj);
		const [winner1] = ids(first, 0);
		const [winner2] = ids(first, 1);
		await dj.vote("d1", first.id, 0, winner1);
		await dj.vote("d1", first.id, 1, winner2);
		setNow("2026-12-02T18:30:00Z");
		await dj.getState();
		expect(await store.lrange(DJ_KEYS.pending, 0, -1)).toEqual([winner1, winner2]);

		fail = false;
		await dj.getState();
		expect(addTracks).toHaveBeenLastCalledWith([winner1, winner2]);
		expect(await store.llen(DJ_KEYS.pending)).toBe(0);
	});

	it("deletes a closed round's votes and voter ids after 7 days, keeping the winner list", async () => {
		const { dj, store, setNow } = setup();
		const round = await openRound(dj);
		const [a] = ids(round, 0);
		await dj.vote("device-1", round.id, 0, a);
		setNow("2026-12-02T18:10:00Z");
		await dj.getState();
		expect(await store.hgetall(DJ_KEYS.voters(round.id))).toEqual({ "device-1:0": a });

		setNow("2026-12-09T18:11:00Z");
		expect(await store.hgetall(DJ_KEYS.voters(round.id))).toEqual({});
		expect(await store.hgetall(DJ_KEYS.votes(round.id))).toEqual({});
		expect(await store.llen(DJ_KEYS.history)).toBe(1);
	});

	it("closeNow ends the round early and adds every group's winner", async () => {
		const { dj, addTracks } = setup();
		const round = await openRound(dj);
		const [a] = ids(round, 0);
		const [b] = ids(round, 19);
		await dj.vote("d1", round.id, 0, a);
		await dj.vote("d1", round.id, 19, b);

		const result = await dj.closeNow();

		expect(result).toMatchObject({ closed: 1, added: true, spotifyError: null });
		expect(result.closed !== null && result.winners.map((s) => s.id)).toEqual([a, b]);
		expect(addTracks).toHaveBeenCalledWith([a, b]);
		expect(result.state).toMatchObject({ status: "closed", round: null });
		expect((await dj.startRound()).state.round?.number).toBe(2);
	});

	it("closeNow reports a failed Spotify add and keeps it queued", async () => {
		const { dj, store } = setup({
			addTracks: async () => {
				throw new Error("Spotify 403");
			},
		});
		const round = await openRound(dj);
		const [winner] = ids(round, 0);
		await dj.vote("d1", round.id, 0, winner);

		const result = await dj.closeNow();

		expect(result).toMatchObject({ closed: 1, added: false, spotifyError: "Spotify 403" });
		expect(await store.lrange(DJ_KEYS.pending, 0, -1)).toEqual([winner]);
	});

	it("closeNow does nothing when no round is open", async () => {
		const { dj } = setup();
		expect(await dj.closeNow()).toMatchObject({ closed: null });
	});

	it("startRound won't open a second round, or one without songs", async () => {
		const { dj, store } = setup();
		await dj.startRound();
		expect(await dj.startRound()).toMatchObject({ started: false, reason: "already-open" });

		await dj.closeNow();
		for (const s of POOL) await store.sadd(DJ_KEYS.played, s.id);
		expect(await dj.startRound()).toMatchObject({ started: false, reason: "no-songs" });
	});

	it("with the round cache, reads an open round's songs from Redis only once", async () => {
		const roundCache: RoundCache = new Map();
		const { dj, reads, setNow, addTracks } = setup({ roundCache });
		const round = await openRound(dj);
		const before = reads.get(DJ_KEYS.round(round.id)) ?? 0;

		for (let i = 0; i < 5; i++) await dj.getState();
		const [a] = ids(round, 0);
		await dj.vote("d1", round.id, 0, a);
		expect(reads.get(DJ_KEYS.round(round.id)) ?? 0).toBe(before);

		// Closing still works, and the closed round leaves the cache.
		setNow("2026-12-02T18:00:01Z");
		expect(await dj.getState()).toMatchObject({ status: "closed", round: null });
		expect(addTracks).toHaveBeenCalledWith([a]);
		expect(roundCache.has(round.id)).toBe(false);
	});

	it("retries a close that crashed halfway, once its lock expires", async () => {
		const { dj, store, setNow, addTracks } = setup({ roundCache: new Map() });
		const round = await openRound(dj);
		const [a] = ids(round, 0);
		await dj.vote("d1", round.id, 0, a);
		// A close that took the lock just before 21:00 and never finished.
		setNow("2026-12-02T17:59:00Z");
		await store.set(DJ_KEYS.closing(round.id), "1", { nx: true, ex: 300 });

		setNow("2026-12-02T18:00:10Z");
		await dj.getState();
		expect(addTracks).not.toHaveBeenCalled();

		setNow("2026-12-02T18:06:00Z");
		expect(await dj.getState()).toMatchObject({ status: "closed", round: null });
		expect(addTracks).toHaveBeenCalledWith([a]);
	});

	it("clears a pointer to a round it can't read, so the next start works", async () => {
		const { dj, store } = setup();
		await store.set(DJ_KEYS.current, "1-gone");
		expect(await dj.getState()).toMatchObject({ status: "closed", round: null });
		expect(await store.get(DJ_KEYS.current)).toBeNull();
		expect(await dj.startRound()).toMatchObject({ started: true });
	});

	it("never draws a song that already won", async () => {
		const { dj, store } = setup({ pool: POOL.slice(0, 30) });
		for (const s of POOL.slice(0, 27)) await store.sadd(DJ_KEYS.played, s.id);
		const round = await openRound(dj);
		const drawn = round.groups.flatMap((group) => group.songs.map((s) => s.id)).sort();
		expect(drawn).toEqual(["t28", "t29", "t30"]);
	});

	it("still reads and closes a round started before groups existed", async () => {
		const { dj, store, addTracks } = setup();
		const legacySongs = POOL.slice(0, 5);
		await store.hset(DJ_KEYS.round("1-old"), {
			number: "1",
			songs: JSON.stringify(legacySongs),
			status: "open",
			deadline: String(new Date("2026-12-02T18:00:00Z").getTime()),
		});
		await store.set(DJ_KEYS.current, "1-old");
		await store.hset(DJ_KEYS.votes("1-old"), { t3: "2", t1: "1" });

		const state = await dj.getState();
		expect(state.round?.groups).toHaveLength(1);
		expect(state.round?.groups[0]?.counts).toMatchObject({ t3: 2, t1: 1 });

		const result = await dj.closeNow();
		expect(result.closed !== null && result.winners.map((s) => s.id)).toEqual(["t3"]);
		expect(addTracks).toHaveBeenCalledWith(["t3"]);
	});
});
