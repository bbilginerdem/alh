// BPM for /calma-listesi-olustur songs. Spotify no longer gives tempo to new apps, so tempos come from the DJ's
// chosic CSV exports (scripts/dj-bpm.mts → src/data/dj-bpm.json) and are matched by title + artist.
// Imports use the .ts extension because the script runs this file directly with Node.

import { simplify } from "./normalize.ts";

/** [title, artist, felt BPM] */
export type BpmRow = [title: string, artist: string, bpm: number];

/** Spotify reports swing tempos under 100 BPM at half time; the felt tempo is double. */
export function realBpm(listed: number): number {
	return listed > 0 && listed < 100 ? listed * 2 : listed;
}

const firstArtist = (artist: string) => artist.split(",")[0] ?? artist;
const fullKey = (title: string, artist: string) => `${simplify(title)}|${simplify(artist)}`;
const leadKey = (title: string, artist: string) =>
	`${simplify(title)}|${simplify(firstArtist(artist))}`;

/** Exact title + all artists first, then title + lead artist. Null when the song isn't known. */
export function createBpmLookup(rows: readonly BpmRow[]) {
	const byFull = new Map<string, number>();
	const byLead = new Map<string, number>();
	for (const [title, artist, bpm] of rows) {
		if (!byFull.has(fullKey(title, artist))) byFull.set(fullKey(title, artist), bpm);
		if (!byLead.has(leadKey(title, artist))) byLead.set(leadKey(title, artist), bpm);
	}
	return (title: string, artist: string): number | null =>
		byFull.get(fullKey(title, artist)) ?? byLead.get(leadKey(title, artist)) ?? null;
}

/**
 * The text inside quotes that open just before `from` ("" stands for one quote), and the index of
 * the closing quote. An unclosed quote runs to the end of the text.
 */
function readQuoted(text: string, from: number): { value: string; end: number } {
	let value = "";
	let i = from;
	while (i < text.length) {
		const close = text.indexOf('"', i);
		if (close === -1) return { value: value + text.slice(i), end: text.length };
		value += text.slice(i, close);
		if (text[close + 1] !== '"') return { value, end: close };
		value += '"';
		i = close + 2;
	}
	return { value, end: text.length };
}

/** The cells of every line, blank lines included. */
function csvRows(text: string): string[][] {
	const rows: string[][] = [];
	let row: string[] = [];
	let field = "";
	const endField = () => {
		row.push(field);
		field = "";
	};
	const endRow = () => {
		endField();
		rows.push(row);
		row = [];
	};

	let i = 0;
	while (i < text.length) {
		const char = text[i];
		if (char === '"') {
			const quoted = readQuoted(text, i + 1);
			field += quoted.value;
			i = quoted.end + 1;
		} else if (char === ",") {
			endField();
			i++;
		} else if (char === "\n" || char === "\r") {
			if (char === "\r" && text[i + 1] === "\n") i++;
			endRow();
			i++;
		} else {
			field += char;
			i++;
		}
	}
	if (field !== "" || row.length > 0) endRow();
	return rows;
}

/** Minimal RFC 4180 parser: quoted fields, escaped quotes, commas and newlines inside quotes. */
export function parseCsv(text: string): Record<string, string>[] {
	const rows = csvRows(text);
	const [header, ...body] = rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
	if (!header) return [];
	const keys = header.map((key) => key.replace(/^﻿/, "").trim());
	return body.map((cells) => Object.fromEntries(keys.map((key, i) => [key, cells[i] ?? ""])));
}

/**
 * BPM rows from one chosic export (Song, Artist and BPM columns). Rows without a BPM are skipped.
 * `halfTime: false` keeps tempos as listed: blues tempos of 60–100 are genuine.
 */
export function bpmRowsFromCsv(text: string, { halfTime = true } = {}): BpmRow[] {
	return parseCsv(text).flatMap((row) => {
		const title = row.Song?.trim();
		const artist = row.Artist?.trim();
		const listed = Number(row.BPM);
		// `listed > 0` also skips a missing or unreadable BPM (NaN).
		if (title && artist && listed > 0) {
			return [[title, artist, halfTime ? realBpm(listed) : listed] as BpmRow];
		}
		return [];
	});
}
