import { describe, expect, it } from "vitest";
import { DEMO_SONGS } from "./demo-songs";
import { drawSongs, pickWinner } from "./draw";
import { formatDuration, formatRemaining, tuneKey } from "./normalize";

function seeded(seed: number) {
	let value = seed;
	return () => {
		value = (value * 16807) % 2147483647;
		return value / 2147483647;
	};
}

describe("drawSongs", () => {
	it("draws 5 songs with no two versions of the same tune", () => {
		for (let seed = 1; seed < 200; seed++) {
			const songs = drawSongs(DEMO_SONGS, new Set(), seeded(seed));
			expect(songs).toHaveLength(5);
			expect(new Set(songs.map((song) => tuneKey(song.title))).size).toBe(5);
		}
	});

	it("skips excluded songs", () => {
		const exclude = new Set(DEMO_SONGS.slice(0, 8).map((song) => song.id));
		const songs = drawSongs(DEMO_SONGS, exclude, seeded(7));
		expect(songs.map((song) => song.id).every((id) => !exclude.has(id))).toBe(true);
		expect(songs).toHaveLength(4);
	});

	it("returns what is left when the pool runs low", () => {
		expect(drawSongs(DEMO_SONGS.slice(0, 2), new Set(), seeded(3))).toHaveLength(2);
		expect(drawSongs([], new Set(), seeded(3))).toEqual([]);
	});
});

describe("pickWinner", () => {
	it("picks the most votes", () => {
		expect(pickWinner(["a", "b"], { a: "3", b: "5" }, {})).toBe("b");
	});

	it("breaks a tie by who reached the count first", () => {
		const reached = { "a:2": "4", "b:2": "3" };
		expect(pickWinner(["a", "b"], { a: "2", b: "2" }, reached)).toBe("b");
	});

	it("has no winner without votes", () => {
		expect(pickWinner(["a", "b"], {}, {})).toBeNull();
	});
});

describe("formatting", () => {
	it("treats remasters, dates and dropped g's as the same tune", () => {
		expect(tuneKey("Down South Camp Meeting - 1991 Remastered")).toBe(
			tuneKey("Down South Camp Meetin'"),
		);
		expect(tuneKey("Atomic Cocktail (12-15-45)")).toBe("atomic cocktail");
	});

	it("formats durations and countdowns", () => {
		expect(formatDuration(190)).toBe("3:10");
		expect(formatRemaining(3 * 3_600_000 + 12 * 60_000)).toBe("3 sa 12 dk");
		expect(formatRemaining(12 * 60_000 + 5_000)).toBe("12 dk");
		expect(formatRemaining(30_000)).toBe("1 dk'dan az");
	});
});
