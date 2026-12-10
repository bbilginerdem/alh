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

/** Minimal RFC 4180 parser: quoted fields, escaped quotes, commas and newlines inside quotes. */
export function parseCsv(text: string): Record<string, string>[] {
	const rows: string[][] = [];
	let row: string[] = [];
	let field = "";
	let quoted = false;

	for (let i = 0; i < text.length; i++) {
		const char = text[i];
		if (quoted) {
			if (char === '"' && text[i + 1] === '"') {
				field += '"';
				i++;
			} else if (char === '"') {
				quoted = false;
			} else {
				field += char;
			}
		} else if (char === '"') {
			quoted = true;
		} else if (char === ",") {
			row.push(field);
			field = "";
		} else if (char === "\n" || char === "\r") {
			if (char === "\r" && text[i + 1] === "\n") i++;
			row.push(field);
			rows.push(row);
			row = [];
			field = "";
		} else {
			field += char;
		}
	}
	if (field !== "" || row.length > 0) {
		row.push(field);
		rows.push(row);
	}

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
		if (!title || !artist || !(listed > 0)) return [];
		return [[title, artist, halfTime ? realBpm(listed) : listed] as BpmRow];
	});
}
