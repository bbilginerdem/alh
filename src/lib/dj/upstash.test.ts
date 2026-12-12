import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDj } from "./rounds";
import { createUpstashStore, hashFromReply } from "./store";
import { parseSuggestion } from "./suggest-text";
import { createSuggestions } from "./suggestions";
import type { DjSong } from "./types";

// Runs the real @upstash/redis client against a fake Upstash REST endpoint that answers the way
// Redis does (HGETALL → flat [field, value, …] list, SET NX → "OK" or null, …). The in-memory
// store can't catch mistakes in how the client's replies are read; this test can.

type Value = string | Map<string, string> | Set<string> | string[];

function fakeUpstash() {
	const data = new Map<string, Value>();
	const commands: string[][] = [];

	const asList = (key: string) => (data.get(key) as string[] | undefined) ?? [];
	const asHash = (key: string) => {
		const existing = data.get(key) as Map<string, string> | undefined;
		if (existing) return existing;
		const hash = new Map<string, string>();
		data.set(key, hash);
		return hash;
	};
	const span = (length: number, start: number, stop: number) => {
		const from = start < 0 ? Math.max(length + start, 0) : start;
		const to = stop < 0 ? length + stop : Math.min(stop, length - 1);
		return [from, to + 1] as const;
	};

	function run([name, key = "", ...args]: string[]): unknown {
		switch (name?.toLowerCase()) {
			case "get":
				return (data.get(key) as string | undefined) ?? null;
			case "set": {
				const flags = args.slice(1).map((arg) => arg.toLowerCase());
				if (flags.includes("nx") && data.has(key)) return null;
				data.set(key, args[0] ?? "");
				return "OK";
			}
			case "del":
				return data.delete(key) ? 1 : 0;
			case "incr": {
				const next = Number(data.get(key) ?? 0) + 1;
				data.set(key, String(next));
				return next;
			}
			case "expire":
				return data.has(key) ? 1 : 0;
			case "hgetall":
				return [...((data.get(key) as Map<string, string> | undefined) ?? new Map())].flat();
			case "hget":
				return (data.get(key) as Map<string, string> | undefined)?.get(args[0] ?? "") ?? null;
			case "hset": {
				const hash = asHash(key);
				for (let i = 0; i < args.length; i += 2) hash.set(args[i] ?? "", args[i + 1] ?? "");
				return args.length / 2;
			}
			case "hsetnx": {
				const hash = asHash(key);
				if (hash.has(args[0] ?? "")) return 0;
				hash.set(args[0] ?? "", args[1] ?? "");
				return 1;
			}
			case "hincrby": {
				const hash = asHash(key);
				const next = Number(hash.get(args[0] ?? "") ?? 0) + Number(args[1]);
				hash.set(args[0] ?? "", String(next));
				return next;
			}
			case "hdel":
				return (data.get(key) as Map<string, string> | undefined)?.delete(args[0] ?? "") ? 1 : 0;
			case "hlen":
				return (data.get(key) as Map<string, string> | undefined)?.size ?? 0;
			case "sadd": {
				const set = (data.get(key) as Set<string> | undefined) ?? new Set<string>();
				data.set(key, set);
				for (const member of args) set.add(member);
				return args.length;
			}
			case "smembers":
				return [...((data.get(key) as Set<string> | undefined) ?? [])];
			case "rpush":
			case "lpush": {
				const list = asList(key);
				const next = name.toLowerCase() === "rpush" ? [...list, ...args] : [...args, ...list];
				data.set(key, next);
				return next.length;
			}
			case "llen":
				return asList(key).length;
			case "lrange": {
				const list = asList(key);
				return list.slice(...span(list.length, Number(args[0]), Number(args[1])));
			}
			case "ltrim": {
				const list = asList(key);
				data.set(key, list.slice(...span(list.length, Number(args[0]), Number(args[1]))));
				return "OK";
			}
			default:
				throw new Error(`fake Upstash: unsupported command ${name}`);
		}
	}

	const exec = (raw: unknown[]) => {
		const command = raw.map(String);
		commands.push(command);
		return { result: run(command) };
	};

	// Single commands POST [name, ...args] and get { result }; the client's auto-pipelining POSTs
	// [[name, ...args], …] to /pipeline and gets [{ result }, …].
	const fetchStub = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
		const body = JSON.parse(String(init?.body)) as unknown[];
		const reply = Array.isArray(body[0]) ? (body as unknown[][]).map(exec) : exec(body);
		return new Response(JSON.stringify(reply), {
			headers: { "Content-Type": "application/json" },
		});
	});

	return { fetchStub, commands };
}

const POOL: DjSong[] = Array.from({ length: 200 }, (_, i) => ({
	id: `track${i + 1}`,
	title: `Tune ${i + 1}`,
	artist: "Band",
	duration: 180,
	bpm: 180,
	coverUrl: null,
	spotifyId: `track${i + 1}`,
}));

describe("hashFromReply", () => {
	it("reads Redis' flat HGETALL list, an empty reply and an object", () => {
		expect(hashFromReply(["number", "1", "status", "open"])).toEqual({
			number: "1",
			status: "open",
		});
		expect(hashFromReply([])).toEqual({});
		expect(hashFromReply(null)).toEqual({});
		expect(hashFromReply({ number: 1, status: "open" })).toEqual({ number: "1", status: "open" });
	});
});

describe("a full round over the real Upstash client", () => {
	let upstash: ReturnType<typeof fakeUpstash>;

	beforeEach(() => {
		upstash = fakeUpstash();
		vi.stubGlobal("fetch", upstash.fetchStub);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("starts 20 groups, counts picks, ends with every group's winner on Spotify, starts again", async () => {
		const store = createUpstashStore("https://fake.upstash.io", "fake-token");
		const addTracks = vi.fn(async (_ids: string[]) => {});
		const dj = createDj({
			store,
			roundCache: new Map(),
			loadPool: async () => POOL,
			addTracks,
			now: () => new Date("2026-12-03T09:00:00Z"),
			onError: (error) => {
				throw error;
			},
		});

		expect(await dj.getState()).toMatchObject({ status: "closed", round: null });

		const started = await dj.startRound();
		expect(started).toMatchObject({ started: true, poolSize: 200, groups: 20 });
		const round = started.state.round;
		expect(round?.groups).toHaveLength(20);
		expect(round?.groups.every((group) => group.songs.length === 4)).toBe(true);
		expect(round?.number).toBe(1);
		expect(round?.openedAt).toBe("2026-12-03T09:00:00.000Z");
		expect(await dj.startRound()).toMatchObject({ started: false, reason: "already-open" });

		// The free tier is 500K commands a month: a poll and a pick must stay cheap.
		upstash.commands.length = 0;
		await dj.getState();
		expect(upstash.commands.length).toBeLessThanOrEqual(5);
		expect(
			upstash.commands.some(([name, key]) => name === "hgetall" && key === `dj:round:${round?.id}`),
		).toBe(false);

		const groupSongs = (group: number) => (round?.groups[group]?.songs ?? []).map((s) => s.id);
		const [a, b] = groupSongs(0) as [string, string];
		const [c] = groupSongs(7) as [string];
		const id = round?.id ?? "";
		upstash.commands.length = 0;
		await dj.vote("v1", id, 0, a, "net-1");
		expect(upstash.commands.length).toBeLessThanOrEqual(8);
		await dj.vote("v2", id, 0, b, "net-1");
		await dj.vote("v3", id, 0, b, "net-2");
		const fourth = await dj.vote("v3", id, 7, c, "net-2");
		expect(fourth.state.round?.groups[0]?.counts).toMatchObject({ [a]: 1, [b]: 2 });
		expect(fourth.state.round?.groups[7]?.counts).toMatchObject({ [c]: 1 });
		expect(fourth.state.round?.total).toBe(4);
		expect(await dj.vote("v3", id, 0, a, "net-2")).toMatchObject({
			reason: "already-voted",
			myVote: b,
		});
		expect(
			upstash.commands.some(
				([name, key]) => name === "hincrby" && key === `dj:round:${id}:networks`,
			),
		).toBe(true);

		const closed = await dj.closeNow();
		expect(closed).toMatchObject({ closed: 1, added: true, spotifyError: null });
		expect(closed.closed !== null && closed.winners.map((s) => s.id)).toEqual([b, c]);
		expect(addTracks).toHaveBeenCalledWith([b, c]);
		expect(closed.state).toMatchObject({ status: "closed", round: null });
		expect(closed.state.recent[0]).toMatchObject({ round: 1, title: expect.any(String) });

		const again = await dj.startRound();
		expect(again.state.round?.number).toBe(2);
		const drawn = again.state.round?.groups.flatMap((group) => group.songs.map((s) => s.id)) ?? [];
		expect(drawn.includes(b) || drawn.includes(c)).toBe(false);

		// The client really went over HTTP, including the replies that used to be misread.
		const sent = new Set(upstash.commands.map(([name]) => name));
		expect(sent.has("hgetall") && sent.has("hget")).toBe(true);
	});

	it("records, counts, lists and deletes song suggestions", async () => {
		const store = createUpstashStore("https://fake.upstash.io", "fake-token");
		const suggestions = createSuggestions({ store, now: () => new Date("2026-12-12T10:00:00Z") });
		const song = (title: string) => {
			const parsed = parseSuggestion({ title, artist: "Count Basie" });
			if (!parsed.ok) throw new Error(title);
			return parsed;
		};

		expect(await suggestions.isOpen()).toBe(true);
		upstash.commands.length = 0;
		expect(await suggestions.add(song("Shiny Stockings"), "net-1")).toEqual({
			ok: true,
			duplicate: false,
			count: 1,
		});
		// One suggestion stays cheap, and a repeat is cheaper still.
		expect(upstash.commands.length).toBeLessThanOrEqual(9);
		upstash.commands.length = 0;
		expect(await suggestions.add(song("Shiny Stockings"), "net-1")).toMatchObject({
			duplicate: true,
		});
		expect(upstash.commands.length).toBeLessThanOrEqual(4);
		expect(await suggestions.add(song("Shiny Stockings"), "net-2")).toMatchObject({ count: 2 });
		await suggestions.add(song("Splanky"), "net-2");

		expect(await suggestions.list()).toEqual([
			expect.objectContaining({ title: "Shiny Stockings", artist: "Count Basie", count: 2 }),
			expect.objectContaining({ title: "Splanky", count: 1 }),
		]);

		expect(await suggestions.remove(song("Splanky").key)).toBe(true);
		expect(await suggestions.remove(song("Splanky").key)).toBe(false);
		await suggestions.setOpen(false);
		expect(await suggestions.isOpen()).toBe(false);
		expect(await suggestions.add(song("Corner Pocket"), "net-3")).toEqual({
			ok: false,
			reason: "closed",
		});
		await suggestions.setOpen(true);
		expect(await suggestions.clear()).toBe(1);
		expect(await suggestions.list()).toEqual([]);

		const sent = new Set(upstash.commands.map(([name]) => name));
		expect(sent.has("hlen") && sent.has("hdel") && sent.has("hsetnx")).toBe(true);
	});
});
