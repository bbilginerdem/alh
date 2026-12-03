import { describe, expect, it } from "vitest";
import { drawSongs, GROUPS_PER_ROUND, makeGroups, pickWinner, SONGS_PER_GROUP } from "./draw";
import { formatDuration, formatRemaining, tuneKey } from "./normalize";
import type { DjSong } from "./types";

const song = (title: string, index: number): DjSong => ({
	id: `s${index + 1}`,
	title,
	artist: "Band",
	duration: 180,
	bpm: null,
	coverUrl: null,
	spotifyId: null,
});

// 12 songs, two of them versions of the same tune.
const SONGS = [
	"Savoy",
	"Flying Home",
	"Whoa Babe",
	"Down South Camp Meetin'",
	"Down South Camp Meeting - 1991 Remastered",
	"No Name Jive",
	"Lady Be Good",
	"Capitol Idea",
	"Don't Be That Way",
	"Basie Goes Wess",
	"Darktown Strutters Ball",
	"Vine Street Breakdown",
].map(song);

function seeded(seed: number) {
	let value = seed;
	return () => {
		value = (value * 16807) % 2147483647;
		return value / 2147483647;
	};
}

describe("drawSongs", () => {
	it("never takes two versions of the same tune", () => {
		for (let seed = 1; seed < 200; seed++) {
			const songs = drawSongs(SONGS, new Set(), seeded(seed), 5);
			expect(songs).toHaveLength(5);
			expect(new Set(songs.map((s) => tuneKey(s.title))).size).toBe(5);
		}
	});

	it("draws a full round of 80 by default, or everything left", () => {
		const pool = Array.from({ length: 300 }, (_, i) => song(`Tune ${i}`, i));
		expect(drawSongs(pool, new Set(), seeded(1))).toHaveLength(GROUPS_PER_ROUND * SONGS_PER_GROUP);
		expect(drawSongs(SONGS, new Set(), seeded(1))).toHaveLength(11);
	});

	it("skips excluded songs", () => {
		const exclude = new Set(SONGS.slice(0, 8).map((s) => s.id));
		const songs = drawSongs(SONGS, exclude, seeded(7));
		expect(songs.every((s) => !exclude.has(s.id))).toBe(true);
		expect(songs).toHaveLength(4);
	});

	it("returns what is left when the pool runs low", () => {
		expect(drawSongs(SONGS.slice(0, 2), new Set(), seeded(3))).toHaveLength(2);
		expect(drawSongs([], new Set(), seeded(3))).toEqual([]);
	});
});

describe("makeGroups", () => {
	it("splits into groups of 4 and keeps a last group only if it still offers a choice", () => {
		const songs = SONGS.slice(0, 10);
		expect(makeGroups(songs).map((group) => group.length)).toEqual([4, 4, 2]);
		expect(makeGroups(SONGS.slice(0, 9)).map((group) => group.length)).toEqual([4, 4]);
		expect(makeGroups(SONGS.slice(0, 1))).toEqual([]);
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
