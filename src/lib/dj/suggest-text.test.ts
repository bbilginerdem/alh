import { describe, expect, it } from "vitest";
import { cleanText, parseSuggestion } from "./suggest-text";

const parse = (title: string, artist = "Count Basie") => parseSuggestion({ title, artist });

describe("cleanText", () => {
	it("keeps one line of visible text", () => {
		expect(cleanText("  Shiny \t\n Stockings  ")).toBe("Shiny Stockings");
	});

	it("drops characters that hide or reorder text", () => {
		// Zero-width space, right-to-left override, soft hyphen, byte-order mark.
		expect(cleanText("Sa\u200Bvoy\u202E\u00AD\uFEFF")).toBe("Savoy");
	});

	it("folds look-alike forms, so they can't slip past the link check", () => {
		expect(cleanText("ｗｗｗ．ｓｐａｍ．ｃｏｍ")).toBe("www.spam.com");
	});
});

describe("parseSuggestion", () => {
	it("accepts real song and artist names, in any alphabet", () => {
		for (const [title, artist] of [
			["T'ain't What You Do (It's the Way That You Do It)", "Jimmie Lunceford"],
			["9:20 Special", "Count Basie & His Orchestra"],
			["A-Tisket, A-Tasket", "Ella Fitzgerald"],
			["Take the “A” Train", "Duke Ellington"],
			["Hey! Ba-Ba-Re-Bop", "Lionel Hampton"],
			["Üsküdar'a Gider İken", "Safiye Ayla"],
			["Очи чёрные", "Django Reinhardt"],
			["Mr. P.C.", "John Coltrane"],
		] as const) {
			expect(parseSuggestion({ title, artist })).toMatchObject({ ok: true, title, artist });
		}
	});

	it("gives the same key however the song is typed", () => {
		const a = parse("Shiny Stockings");
		const b = parse("  shiny   STOCKINGS! ", "count basie");
		expect(a.ok && b.ok && a.key === b.key).toBe(true);
		const other = parse("Shiny Stockings", "Ella Fitzgerald");
		expect(a.ok && other.ok && a.key !== other.key).toBe(true);
	});

	it("refuses links, e-mail addresses and handles", () => {
		for (const title of [
			"https://evil.example/x",
			"www.evil.example",
			"visit evil.com now",
			"ｗｗｗ．ｓｐａｍ．ｃｏｍ",
			"me@example.org",
			"t.me/spam buy now://",
			"best-swing-band.club",
			"Savoy shop.CO now",
		]) {
			expect(parse(title)).toMatchObject({ ok: false, field: "title", problem: "link" });
		}
		expect(parse("Savoy", "bit.ly/abc")).toMatchObject({ ok: false, field: "artist" });
	});

	it("doesn't take a dot inside a name for a link", () => {
		for (const title of ["Radio.comedy", "Mr. P.C.", "x.com"]) {
			expect(parse(title)).toMatchObject({ ok: true, title });
		}
	});

	it("refuses markup, emoji and other characters names don't have", () => {
		for (const title of ["<script>alert(1)</script>", "Savoy 🎷🎷", "a = b; drop", "{{7*7}}"]) {
			expect(parse(title)).toMatchObject({ ok: false, field: "title", problem: "characters" });
		}
		// Letters buried under stacked accents.
		expect(parse("Sá̂̃̄voy")).toMatchObject({
			ok: false,
			problem: "characters",
		});
	});

	it("refuses empty, too short, too long and keyboard-mash text", () => {
		expect(parse("")).toMatchObject({ ok: false, field: "title", problem: "length" });
		expect(parse("a")).toMatchObject({ ok: false, problem: "length" });
		expect(parse("!?")).toMatchObject({ ok: false, problem: "length" });
		expect(parse("x".repeat(81))).toMatchObject({ ok: false, problem: "length" });
		expect(parse("Savoy", "")).toMatchObject({ ok: false, field: "artist", problem: "length" });
		expect(parse("Savoy", "y".repeat(61))).toMatchObject({ ok: false, field: "artist" });
		expect(parse("aaaaaaaa")).toMatchObject({ ok: false, problem: "gibberish" });
	});

	it("returns the cleaned text, not what was sent", () => {
		expect(parse("Sa\u200Bvoy\u202E  Blues")).toMatchObject({ ok: true, title: "Savoy Blues" });
	});
});
