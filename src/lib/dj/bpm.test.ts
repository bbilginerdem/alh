import { describe, expect, it } from "vitest";
import { bpmRowsFromCsv, createBpmLookup, parseCsv, realBpm } from "./bpm";

const CSV = [
	" #,Song,Artist,BPM,Camelot",
	"1,Savoy,Lucky Millinder,94,11A",
	'2,Broadway,"Oscar Peterson, Buddy DeSylva",95,1B',
	'3,"Say ""Si Si""",The Andrews Sisters,126,5B',
	"4,No Tempo,Nobody,,1A",
].join("\r\n");

describe("chosic CSV", () => {
	it("parses quoted fields, escaped quotes and the ' #' header", () => {
		const rows = parseCsv(CSV);
		expect(rows[1]).toMatchObject({ "#": "2", Artist: "Oscar Peterson, Buddy DeSylva" });
		expect(rows[2]?.Song).toBe('Say "Si Si"');
	});

	it("doubles half-time swing tempos, but keeps blues tempos as listed", () => {
		expect(realBpm(94)).toBe(188);
		expect(realBpm(126)).toBe(126);
		expect(bpmRowsFromCsv(CSV)).toEqual([
			["Savoy", "Lucky Millinder", 188],
			["Broadway", "Oscar Peterson, Buddy DeSylva", 190],
			['Say "Si Si"', "The Andrews Sisters", 126],
		]);
		expect(bpmRowsFromCsv(CSV, { halfTime: false })[0]).toEqual(["Savoy", "Lucky Millinder", 94]);
	});
});

describe("createBpmLookup", () => {
	const lookup = createBpmLookup([
		["Broadway", "Oscar Peterson, Buddy DeSylva", 190],
		["Savoy", "Lucky Millinder", 188],
	]);

	it("matches title and artists, ignoring case and punctuation", () => {
		expect(lookup("SAVOY", "lucky millinder")).toBe(188);
		expect(lookup("Broadway", "Oscar Peterson, Buddy DeSylva")).toBe(190);
	});

	it("falls back to title + lead artist when the artist lists differ", () => {
		expect(lookup("Broadway", "Oscar Peterson, Lew Brown")).toBe(190);
	});

	it("returns null for unknown songs and other artists' versions", () => {
		expect(lookup("Savoy", "Benny Goodman")).toBeNull();
		expect(lookup("Unknown", "Lucky Millinder")).toBeNull();
	});
});
