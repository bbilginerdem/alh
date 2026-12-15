import { describe, expect, it } from "vitest";
import { createMemoryStore } from "./store";
import { parseSuggestion } from "./suggest-text";
import {
	createSuggestions,
	MAX_SUGGESTIONS,
	MAX_SUGGESTIONS_PER_DAY,
	MAX_SUGGESTIONS_PER_NETWORK_PER_DAY,
	SUGGEST_KEYS,
} from "./suggestions";

function song(title: string, artist = "Count Basie") {
	const parsed = parseSuggestion({ title, artist });
	if (!parsed.ok) throw new Error(`not a valid suggestion: ${title}`);
	return parsed;
}

function setup(start = "2026-12-12T10:00:00Z") {
	let at = new Date(start);
	const store = createMemoryStore(() => at.getTime());
	const suggestions = createSuggestions({ store, now: () => at });
	return {
		store,
		suggestions,
		setTime(next: string) {
			at = new Date(next);
		},
	};
}

/** Distinct, valid titles: 12 → "Tune bc". (Digits become letters; every number gives its own.) */
const tune = (n: number) => `Tune ${[...String(n)].map((d) => "abcdefghij"[Number(d)]).join("")}`;

describe("suggestions", () => {
	it("records a song once and counts each network that asks for it", async () => {
		const { suggestions } = setup();
		expect(await suggestions.add(song("Shiny Stockings"), "net-1")).toEqual({
			ok: true,
			duplicate: false,
			count: 1,
		});
		expect(await suggestions.add(song("shiny stockings!"), "net-2")).toMatchObject({ count: 2 });
		await suggestions.add(song("Savoy", "Lucky Millinder"), "net-1");

		expect(await suggestions.list()).toEqual([
			expect.objectContaining({ title: "Shiny Stockings", artist: "Count Basie", count: 2 }),
			expect.objectContaining({ title: "Savoy", count: 1 }),
		]);
	});

	it("doesn't let one network push a song up by repeating it", async () => {
		const { suggestions } = setup();
		await suggestions.add(song("Savoy"), "net-1");
		for (let n = 0; n < 5; n++) {
			expect(await suggestions.add(song("Savoy"), "net-1")).toEqual({
				ok: true,
				duplicate: true,
				count: null,
			});
		}
		expect((await suggestions.list())[0]?.count).toBe(1);
	});

	it("caps what one network can send in a day, then lets it back in the next day", async () => {
		const { suggestions, setTime } = setup();
		for (let n = 0; n < MAX_SUGGESTIONS_PER_NETWORK_PER_DAY; n++) {
			expect((await suggestions.add(song(tune(n)), "net-1")).ok).toBe(true);
		}
		expect(await suggestions.add(song("One More"), "net-1")).toEqual({
			ok: false,
			reason: "rate-limited",
		});
		// Someone else isn't affected.
		expect((await suggestions.add(song("One More"), "net-2")).ok).toBe(true);
		expect(await suggestions.list()).toHaveLength(MAX_SUGGESTIONS_PER_NETWORK_PER_DAY + 1);

		setTime("2026-12-13T00:00:01Z");
		expect((await suggestions.add(song("Next Day"), "net-1")).ok).toBe(true);
	});

	it("caps what everyone together can send in a day", async () => {
		const { suggestions } = setup();
		for (let n = 0; n < MAX_SUGGESTIONS_PER_DAY; n++) {
			await suggestions.add(song(tune(n % 150)), `net-${n}`);
		}
		expect(await suggestions.add(song("Too Many"), "net-fresh")).toEqual({
			ok: false,
			reason: "daily-limit",
		});
	});

	it("refuses new songs when the box is full, but still counts known ones", async () => {
		const { suggestions, setTime } = setup();
		// Spread over days and networks, so neither daily limit is in the way.
		for (let n = 0; n < MAX_SUGGESTIONS; n++) {
			setTime(`2026-11-${String(1 + Math.floor(n / 100)).padStart(2, "0")}T10:00:00Z`);
			await suggestions.add(song(tune(n)), `net-${n}`);
		}
		setTime("2026-11-20T10:00:00Z");
		expect(await suggestions.list()).toHaveLength(MAX_SUGGESTIONS);
		expect(await suggestions.add(song("One Too Many"), "net-x")).toEqual({
			ok: false,
			reason: "full",
		});
		expect(await suggestions.list()).toHaveLength(MAX_SUGGESTIONS);
		expect(await suggestions.add(song(tune(0)), "net-x")).toMatchObject({ ok: true, count: 2 });

		// Once the owner makes room, the refused song can be sent again.
		await suggestions.remove(song(tune(1)).key);
		expect(await suggestions.add(song("One Too Many"), "net-x")).toMatchObject({ ok: true });
	});

	it("takes nothing while the owner has it turned off", async () => {
		const { suggestions, store } = setup();
		expect(await suggestions.isOpen()).toBe(true);
		await suggestions.close();
		expect(await suggestions.isOpen()).toBe(false);
		expect(await suggestions.add(song("Savoy"), "net-1")).toEqual({ ok: false, reason: "closed" });
		// Nothing was written, not even a counter.
		expect(await store.hgetall(SUGGEST_KEYS.quota("2026-12-12"))).toEqual({});

		await suggestions.open();
		expect((await suggestions.add(song("Savoy"), "net-1")).ok).toBe(true);
	});

	it("lets the owner delete one suggestion or empty the box, which starts the limits over", async () => {
		const { suggestions } = setup();
		for (let n = 0; n < 3; n++) await suggestions.add(song(tune(n)), "net-1");
		expect(await suggestions.remove(song(tune(0)).key)).toBe(true);
		expect(await suggestions.remove("no-such-key")).toBe(false);
		expect(await suggestions.list()).toHaveLength(2);
		// A deleted suggestion isn't put back by the network that sent it.
		expect(await suggestions.add(song(tune(0)), "net-1")).toMatchObject({ duplicate: true });
		expect(await suggestions.list()).toHaveLength(2);

		for (let n = 3; n < MAX_SUGGESTIONS_PER_NETWORK_PER_DAY; n++) {
			await suggestions.add(song(tune(n)), "net-1");
		}
		expect(await suggestions.add(song("Over The Limit"), "net-1")).toMatchObject({ ok: false });

		expect(await suggestions.clear()).toBe(MAX_SUGGESTIONS_PER_NETWORK_PER_DAY - 2);
		expect(await suggestions.list()).toEqual([]);
		expect(await suggestions.add(song(tune(0)), "net-1")).toMatchObject({ ok: true, count: 1 });
	});

	it("forgets the network keys 2 days after the day they count, but keeps the songs", async () => {
		const { suggestions, store, setTime } = setup("2026-12-12T10:00:00Z");
		await suggestions.add(song("Savoy"), "net-1");
		expect(Object.keys(await store.hgetall(SUGGEST_KEYS.seen("2026-12-12")))).toHaveLength(1);

		setTime("2026-12-14T10:00:01Z");
		expect(await store.hgetall(SUGGEST_KEYS.quota("2026-12-12"))).toEqual({});
		expect(await store.hgetall(SUGGEST_KEYS.seen("2026-12-12"))).toEqual({});
		// The song itself stays until the owner deletes it.
		expect(await suggestions.list()).toHaveLength(1);
	});

	it("counts a network once per song a day", async () => {
		const { suggestions, setTime } = setup("2026-12-12T10:00:00Z");
		await suggestions.add(song("Savoy"), "net-1");
		expect(await suggestions.add(song("Savoy"), "net-1")).toMatchObject({ duplicate: true });
		setTime("2026-12-13T10:00:00Z");
		expect(await suggestions.add(song("Savoy"), "net-1")).toMatchObject({
			duplicate: false,
			count: 2,
		});
	});

	it("leaves out stored entries that aren't suggestions", async () => {
		const { suggestions, store } = setup();
		await suggestions.add(song("Savoy"), "net-1");
		await store.hset(SUGGEST_KEYS.items, { broken: "not json", odd: JSON.stringify({ title: 1 }) });
		expect((await suggestions.list()).map((entry) => entry.title)).toEqual(["Savoy"]);
	});
});
