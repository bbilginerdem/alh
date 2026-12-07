import { describe, expect, it, vi } from "vitest";
import { createDj, DJ_KEYS, MAX_PICKS_PER_NETWORK, type RoundCache } from "./rounds";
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

	it("the owner starts round #1: 20 groups of 4 different songs", async () => {
		const { dj } = setup();
		expect(await dj.startRound()).toMatchObject({ started: true, poolSize: 200, groups: 20 });
		const round = (await dj.getState()).round;
		expect(round?.number).toBe(1);
		expect(round?.groups).toHaveLength(20);
		expect(round?.groups.every((group) => group.songs.length === 4)).toBe(true);
		const all = round?.groups.flatMap((group) => group.songs.map((s) => s.id)) ?? [];
		expect(new Set(all).size).toBe(80);
		expect(round?.openedAt).toBe(NOON.toISOString());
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

	it("stays open for weeks until the owner ends it", async () => {
		const { dj, addTracks, setNow } = setup();
		const round = await openRound(dj);
		const [a] = ids(round, 0);

		setNow("2026-12-16T21:30:00Z");
		const later = await dj.getState();
		expect(later.status).toBe("open");
		expect(later.round?.id).toBe(round.id);
		expect((await dj.vote("d1", round.id, 0, a)).ok).toBe(true);
		expect(addTracks).not.toHaveBeenCalled();
	});

	it("ending adds each group's winner in group order, skipping groups without votes", async () => {
		const { dj, addTracks } = setup();
		const round = await openRound(dj);
		const [a, b] = ids(round, 0);
		const [, , c] = ids(round, 3);
		await dj.vote("d1", round.id, 0, a);
		await dj.vote("d2", round.id, 0, a);
		await dj.vote("d3", round.id, 0, b);
		await dj.vote("d1", round.id, 3, c);

		await dj.closeNow();
		const after = await dj.getState();
		expect(after.status).toBe("closed");
		expect(addTracks).toHaveBeenCalledWith([a, c]);
		expect(after.recent.map((winner) => winner.round)).toEqual([1, 1]);
		expect(await dj.vote("d4", round.id, 0, a)).toMatchObject({ ok: false, reason: "closed" });

		// Nothing reopens on its own; the next round waits for the owner.
		expect(await dj.getState()).toMatchObject({ status: "closed", round: null });
		const next = (await dj.startRound()).state.round;
		expect(next?.number).toBe(2);
		const before = new Set(round.groups.flatMap((group) => group.songs.map((s) => s.id)));
		const drawn = next?.groups.flatMap((group) => group.songs.map((s) => s.id)) ?? [];
		expect(drawn.some((id) => before.has(id))).toBe(false);
	});

	it("breaks a tie inside a group in favour of the song that got there first", async () => {
		const { dj, addTracks } = setup();
		const round = await openRound(dj);
		const [a, b] = ids(round, 5);
		for (let i = 0; i < 20; i++) {
			await dj.vote(`device-${i}`, round.id, 5, i % 2 === 0 ? b : a);
		}
		await dj.closeNow();
		expect(addTracks).toHaveBeenCalledWith([b]);
	});

	it("adds nothing when a round ends without votes", async () => {
		const { dj, addTracks } = setup();
		await openRound(dj);
		await dj.closeNow();
		const state = await dj.getState();
		expect(state.status).toBe("closed");
		expect(state.recent).toEqual([]);
		expect(addTracks).not.toHaveBeenCalled();
	});

	it("the owner can empty 'Son eklenenler' without touching the playlist or the drawn songs", async () => {
		const { dj, store, addTracks } = setup();
		const round = await openRound(dj);
		const [a] = ids(round, 0);
		await dj.vote("d1", round.id, 0, a);
		await dj.closeNow();
		expect((await dj.getState()).recent).toHaveLength(1);

		const result = await dj.clearRecent();
		expect(result.cleared).toBe(1);
		expect(result.state.recent).toEqual([]);
		expect((await dj.getState()).recent).toEqual([]);
		// The winner is still on the playlist and still never drawn again.
		expect(addTracks).toHaveBeenCalledWith([a]);
		expect(await store.smembers(DJ_KEYS.played)).toContain(a);
		expect((await dj.clearRecent()).cleared).toBe(0);

		// The next round's winners show up again.
		const next = await openRound(dj);
		const [b] = ids(next, 2);
		await dj.vote("d1", next.id, 2, b);
		await dj.closeNow();
		expect((await dj.getState()).recent.map((winner) => winner.round)).toEqual([2]);
	});

	it("keeps failed Spotify adds queued, in order, and retries them", async () => {
		let fail = true;
		const { dj, store, addTracks } = setup({
			addTracks: async () => {
				if (fail) throw new Error("Spotify down");
			},
		});

		const first = await openRound(dj);
		const [winner1] = ids(first, 0);
		const [winner2] = ids(first, 1);
		await dj.vote("d1", first.id, 0, winner1);
		await dj.vote("d1", first.id, 1, winner2);
		await dj.closeNow();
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
		await dj.closeNow();
		expect(await store.hgetall(DJ_KEYS.voters(round.id))).toEqual({ "device-1:0": a });

		setNow("2026-12-09T09:01:00Z");
		expect(await store.hgetall(DJ_KEYS.voters(round.id))).toEqual({});
		expect(await store.hgetall(DJ_KEYS.votes(round.id))).toEqual({});
		expect(await store.llen(DJ_KEYS.history)).toBe(1);
	});

	it("closeNow ends the round and adds every group's winner", async () => {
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
		const { dj, reads, addTracks } = setup({ roundCache });
		const round = await openRound(dj);
		const before = reads.get(DJ_KEYS.round(round.id)) ?? 0;

		for (let i = 0; i < 5; i++) await dj.getState();
		const [a] = ids(round, 0);
		await dj.vote("d1", round.id, 0, a);
		expect(reads.get(DJ_KEYS.round(round.id)) ?? 0).toBe(before);

		// Ending still works, and the ended round leaves the cache.
		await dj.closeNow();
		expect(await dj.getState()).toMatchObject({ status: "closed", round: null });
		expect(addTracks).toHaveBeenCalledWith([a]);
		expect(roundCache.has(round.id)).toBe(false);
	});

	it("ignores a second press while ending, and retries an end that crashed halfway", async () => {
		const { dj, store, setNow, addTracks } = setup({ roundCache: new Map() });
		const round = await openRound(dj);
		const [a] = ids(round, 0);
		await dj.vote("d1", round.id, 0, a);
		// An end that took the lock and never finished.
		await store.set(DJ_KEYS.closing(round.id), "1", { nx: true, ex: 300 });

		expect(await dj.closeNow()).toMatchObject({ closed: null });
		expect(addTracks).not.toHaveBeenCalled();

		setNow("2026-12-02T09:06:00Z");
		expect(await dj.closeNow()).toMatchObject({ closed: 1 });
		expect(addTracks).toHaveBeenCalledWith([a]);
	});

	it("clears a pointer to a round it can't read, so the next start works", async () => {
		const { dj, store } = setup();
		await store.set(DJ_KEYS.current, "1-gone");
		expect(await dj.getState()).toMatchObject({ status: "closed", round: null });
		expect(await store.get(DJ_KEYS.current)).toBeNull();
		expect(await dj.startRound()).toMatchObject({ started: true });
	});

	it("caps the picks one network can add to a group, however many devices it claims", async () => {
		const { dj } = setup();
		const round = await openRound(dj);
		const [a, b] = ids(round, 0);
		const [c] = ids(round, 1);

		// Clearing cookies makes a "new device" each time; the network stays the same.
		for (let n = 1; n <= MAX_PICKS_PER_NETWORK; n++) {
			expect(await dj.vote(`device-${n}`, round.id, 0, a, "net-1")).toMatchObject({ ok: true });
		}
		const over = await dj.vote("device-extra", round.id, 0, a, "net-1");
		expect(over).toMatchObject({ ok: false, reason: "network-limit" });
		expect(over.state.round?.groups[0]?.counts[a]).toBe(MAX_PICKS_PER_NETWORK);

		// Other groups and other networks are unaffected.
		expect(await dj.vote("device-extra", round.id, 1, c, "net-1")).toMatchObject({ ok: true });
		expect(await dj.vote("device-extra", round.id, 0, b, "net-2")).toMatchObject({ ok: true });
	});

	it("a device repeating its pick doesn't use up its network's picks", async () => {
		const { dj } = setup();
		const round = await openRound(dj);
		const [a, b] = ids(round, 0);

		expect(await dj.vote("device-1", round.id, 0, a, "net-1")).toMatchObject({ ok: true });
		for (let n = 0; n < MAX_PICKS_PER_NETWORK * 2; n++) {
			expect(await dj.vote("device-1", round.id, 0, b, "net-1")).toMatchObject({
				reason: "already-voted",
				myVote: a,
			});
		}
		// The rest of the network's picks are still there.
		for (let n = 2; n <= MAX_PICKS_PER_NETWORK; n++) {
			expect(await dj.vote(`device-${n}`, round.id, 0, b, "net-1")).toMatchObject({ ok: true });
		}
		// At the cap, the device that did pick still hears "already picked", not "limit".
		expect(await dj.vote("device-1", round.id, 0, b, "net-1")).toMatchObject({
			reason: "already-voted",
			myVote: a,
		});
	});

	it("deletes the per-network counters when the round ends", async () => {
		const { dj, store } = setup();
		const round = await openRound(dj);
		await dj.vote("device-1", round.id, 0, ids(round, 0)[0], "net-1");
		expect(await store.hgetall(DJ_KEYS.networks(round.id))).toEqual({ "net-1:0": "1" });

		await dj.closeNow();
		expect(await store.hgetall(DJ_KEYS.networks(round.id))).toEqual({});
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
