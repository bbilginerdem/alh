// biome-ignore-all lint/suspicious/noConsole: command-line output
// Builds src/data/dj-bpm.json, the BPM table /calma-listesi-olustur shows on song cards, from chosic CSV exports.
//
//   pnpm dj:bpm "C:/Users/<you>/OneDrive/Documents/djing/chosic"
//
// Accepts CSV files or folders of them. Rows already in the table are kept, so songs removed
// from a CSV later (for example by delete_used.py) keep their BPM. Earlier arguments win when
// the same song appears twice, and so do rows already in the table. Swing tempos under 100 are
// doubled (half-time), except in files with "blues" in the name, where low tempos are genuine.

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { type BpmRow, bpmRowsFromCsv } from "../src/lib/dj/bpm.ts";
import { simplify } from "../src/lib/dj/normalize.ts";

const OUTPUT = "src/data/dj-bpm.json";
const inputs = process.argv.slice(2);
if (inputs.length === 0) {
	console.error('Usage: pnpm dj:bpm "<csv file or folder>" [...]');
	process.exit(1);
}

const files = inputs.flatMap((input) =>
	statSync(input).isDirectory()
		? readdirSync(input)
				.filter((name) => name.toLowerCase().endsWith(".csv"))
				.sort((a, b) => (a === "combined_fixed.csv" ? -1 : b === "combined_fixed.csv" ? 1 : 0))
				.map((name) => join(input, name))
		: [input],
);

const rows: BpmRow[] = existsSync(OUTPUT) ? JSON.parse(readFileSync(OUTPUT, "utf8")) : [];
const known = new Set(rows.map(([title, artist]) => `${simplify(title)}|${simplify(artist)}`));
const before = rows.length;

for (const file of files) {
	let added = 0;
	const halfTime = !/blues/i.test(basename(file));
	for (const row of bpmRowsFromCsv(readFileSync(file, "utf8"), { halfTime })) {
		const key = `${simplify(row[0])}|${simplify(row[1])}`;
		if (known.has(key)) continue;
		known.add(key);
		rows.push(row);
		added++;
	}
	console.log(`${file}: +${added}`);
}

writeFileSync(OUTPUT, `[\n${rows.map((row) => `\t${JSON.stringify(row)}`).join(",\n")}\n]\n`);
console.log(`${OUTPUT}: ${rows.length} songs (${rows.length - before} new)`);
