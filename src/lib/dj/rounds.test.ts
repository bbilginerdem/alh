import { describe, expect, it, vi } from "vitest";
import { createDj, DJ_KEYS } from "./rounds";
import { createMemoryStore } from "./store";
import type { DjSong } from "./types";

const POOL: DjSong[] = Array.from({ length: 30 }, (_, i) => ({
	id: `t${i + 1}`,
	title: `Tune ${i + 1}`,
	artist: "Band",
	duration: 180,
	bpm: null,
	coverUrl: null,
	spotifyId: `t${i + 1}`,
}));

// 12:00 in Ankara.
const NOON = new Date("2026-12-02T09:00:00Z");

function setup(options: { addTracks?: (ids: string[]) => Promise<void> } = {}) {
	let now = NOON;
	const store = createMemoryStore(() => now.getTime());
	const addTracks = vi.fn(options.addTracks ?? (async () => {}));
	const dj = createDj({
		store,
		loadPool: async () => POOL,
		addTracks,
		now: () => now,
		onError: () => {},
	});
	return {
		dj,
		store,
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

describe("rounds", () => {
	it("opens nothing on its own", async () => {
		const { dj } = setup();
		expect(await dj.getState()).toMatchObject({ status: "closed", round: null });
	});

	it("the owner starts round #1 with 5 songs and a 21:00 Ankara deadline", async () => {
		const { dj } = setup();
		expect(await dj.startRound()).toMatchObject({ started: true });
		const state = await dj.getState();
		expect(state.status).toBe("open");
		expect(state.round?.number).toBe(1);
		expect(state.round?.songs).toHaveLength(5);
		expect(state.round?.deadline).toBe("2026-12-02T18:00:00.000Z");
		expect(state.round?.total).toBe(0);
	});

	it("counts one vote per device and rejects bad votes", async () => {
		const { dj } = setup();
		const round = await openRound(dj);
		const [a, b] = round.songs;

		const first = await dj.vote("device-1", round.id, a?.id ?? "");
		expect(first.ok).toBe(true);
		expect(first.state.round?.counts[a?.id ?? ""]).toBe(1);

		const again = await dj.vote("device-1", round.id, b?.id ?? "");
		expect(again).toMatchObject({ ok: false, reason: "already-voted", myVote: a?.id });

		expect(await dj.vote("device-2", round.id, "not-in-round")).toMatchObject({
			reason: "invalid",
		});
		expect(await dj.vote("device-2", "999", a?.id ?? "")).toMatchObject({ reason: "closed" });
	});

	it("stays open all day however many votes come in", async () => {
		const { dj, addTracks } = setup();
		const round = await openRound(dj);
		const [a, b] = round.songs.map((song) => song.id) as [string, string];

		let last: Awaited<ReturnType<typeof dj.vote>> | undefined;
		for (let i = 0; i < 45; i++) {
			last = await dj.vote(`device-${i}`, round.id, i < 30 ? a : b);
		}

		expect(last?.ok).toBe(true);
		expect(last?.state.round).toMatchObject({ number: 1, total: 45 });
		expect(addTracks).not.toHaveBeenCalled();
	});

	it("breaks a 10–10 tie in favour of the song that got there first", async () => {
		const { dj, addTracks, setNow } = setup();
		const round = await openRound(dj);
		const [a, b] = round.songs.map((song) => song.id) as [string, string];

		for (let i = 0; i < 20; i++) {
			await dj.vote(`device-${i}`, round.id, i % 2 === 0 ? b : a);
		}
		setNow("2026-12-02T18:00:00Z");
		await dj.getState();
		expect(addTracks).toHaveBeenCalledWith([b]);
	});

	it("closes at 21:00 Ankara with the leader and waits for the owner to start the next", async () => {
		const { dj, addTracks, setNow } = setup();
		const round = await openRound(dj);
		const [a, b] = round.songs.map((song) => song.id) as [string, string];
		await dj.vote("d1", round.id, a);
		await dj.vote("d2", round.id, a);
		await dj.vote("d3", round.id, b);

		setNow("2026-12-02T18:00:05Z");
		const evening = await dj.getState();
		expect(evening.status).toBe("closed");
		expect(evening.recent[0]).toEqual({ round: 1, title: expect.any(String), artist: "Band" });
		expect(addTracks).toHaveBeenCalledWith([a]);
		expect(await dj.vote("d4", round.id, a)).toMatchObject({ ok: false, reason: "closed" });

		setNow("2026-12-02T21:00:01Z");
		expect(await dj.getState()).toMatchObject({ status: "closed", round: null });

		// Started at 22:00 Ankara, the round runs until 21:00 the next day.
		setNow("2026-12-02T19:00:00Z");
		const next = (await dj.startRound()).state;
		expect(next.round?.number).toBe(2);
		expect(next.round?.deadline).toBe("2026-12-03T18:00:00.000Z");
		const nextIds = next.round?.songs.map((song) => song.id) ?? [];
		expect(nextIds).toHaveLength(5);
		expect(nextIds.some((id) => round.songs.some((song) => song.id === id))).toBe(false);
	});

	it("adds nothing when a round ends at 21:00 without votes", async () => {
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
		const winner1 = first.songs[0]?.id ?? "";
		await dj.vote("d1", first.id, winner1);
		setNow("2026-12-02T18:30:00Z");
		await dj.getState();
		expect(await store.lrange(DJ_KEYS.pending, 0, -1)).toEqual([winner1]);

		setNow("2026-12-02T21:30:00Z");
		const second = await openRound(dj);
		const winner2 = second.songs[0]?.id ?? "";
		await dj.vote("d1", second.id, winner2);
		setNow("2026-12-03T18:30:00Z");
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
		await dj.vote("device-1", round.id, round.songs[0]?.id ?? "");
		setNow("2026-12-02T18:10:00Z");
		await dj.getState();
		expect(await store.hgetall(DJ_KEYS.voters(round.id))).toEqual({
			"device-1": round.songs[0]?.id,
		});

		setNow("2026-12-09T18:11:00Z");
		expect(await store.hgetall(DJ_KEYS.voters(round.id))).toEqual({});
		expect(await store.hgetall(DJ_KEYS.votes(round.id))).toEqual({});
		expect(await store.llen(DJ_KEYS.history)).toBe(1);
	});

	it("closeNow ends the round early and adds the winner; the next round waits for the owner", async () => {
		const { dj, addTracks } = setup();
		const round = await openRound(dj);
		const [a, b] = round.songs.map((song) => song.id) as [string, string];
		await dj.vote("d1", round.id, a);
		await dj.vote("d2", round.id, b);
		await dj.vote("d3", round.id, b);

		const result = await dj.closeNow();

		expect(result).toMatchObject({ closed: 1, added: true, spotifyError: null });
		expect(result.closed !== null && result.winner?.id).toBe(b);
		expect(addTracks).toHaveBeenCalledWith([b]);
		expect(result.state).toMatchObject({ status: "closed", round: null });
		expect(result.state.recent[0]?.round).toBe(1);
		expect((await dj.startRound()).state.round?.number).toBe(2);
	});

	it("closeNow reports a failed Spotify add and keeps it queued", async () => {
		const { dj, store } = setup({
			addTracks: async () => {
				throw new Error("Spotify 403");
			},
		});
		const round = await openRound(dj);
		const winner = round.songs[0]?.id ?? "";
		await dj.vote("d1", round.id, winner);

		const result = await dj.closeNow();

		expect(result).toMatchObject({ closed: 1, added: false, spotifyError: "Spotify 403" });
		expect(await store.lrange(DJ_KEYS.pending, 0, -1)).toEqual([winner]);
	});

	it("closeNow does nothing when no round is open", async () => {
		const { dj } = setup();
		expect(await dj.closeNow()).toMatchObject({ closed: null });
	});

	it("startRound won't open a second round or one without songs", async () => {
		const { dj, store } = setup();
		await dj.startRound();
		expect(await dj.startRound()).toMatchObject({ started: false, reason: "already-open" });

		await dj.closeNow();
		for (const song of POOL) await store.sadd(DJ_KEYS.played, song.id);
		expect(await dj.startRound()).toMatchObject({ started: false, reason: "no-songs" });
	});

	it("clears a pointer to a round it can't read, so the next start works", async () => {
		const { dj, store } = setup();
		await store.set(DJ_KEYS.current, "1-gone");
		expect(await dj.getState()).toMatchObject({ status: "closed", round: null });
		expect(await store.get(DJ_KEYS.current)).toBeNull();
		expect(await dj.startRound()).toMatchObject({ started: true });
	});

	it("never draws a song that already won", async () => {
		const { dj, store } = setup();
		const played = POOL.slice(0, 27).map((song) => song.id);
		for (const id of played) await store.sadd(DJ_KEYS.played, id);
		const round = await openRound(dj);
		expect(round.songs.map((song) => song.id).sort()).toEqual(["t28", "t29", "t30"]);
	});
});
