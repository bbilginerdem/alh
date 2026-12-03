import { tuneKey } from "./normalize";
import type { DjSong } from "./types";

/** A round is this many groups of this many songs; visitors pick one song in each group. */
export const GROUPS_PER_ROUND = 20;
export const SONGS_PER_GROUP = 4;

/**
 * Picks up to `count` random songs, skipping excluded ids and never taking two versions
 * of the same tune.
 */
export function drawSongs(
	pool: readonly DjSong[],
	exclude: ReadonlySet<string>,
	random: () => number = Math.random,
	count = GROUPS_PER_ROUND * SONGS_PER_GROUP,
): DjSong[] {
	const candidates = pool.filter((song) => !exclude.has(song.id));
	const picked: DjSong[] = [];
	const tunes = new Set<string>();

	// Partial Fisher–Yates: shuffle only as far as needed.
	for (let i = 0; i < candidates.length && picked.length < count; i++) {
		const j = i + Math.floor(random() * (candidates.length - i));
		const chosen = candidates[j] as DjSong;
		candidates[j] = candidates[i] as DjSong;
		candidates[i] = chosen;
		const tune = tuneKey(chosen.title);
		if (tunes.has(tune)) continue;
		tunes.add(tune);
		picked.push(chosen);
	}
	return picked;
}

/** Splits drawn songs into groups; a short last group is kept while it still offers a choice. */
export function makeGroups(songs: readonly DjSong[], size = SONGS_PER_GROUP): DjSong[][] {
	const groups: DjSong[][] = [];
	for (let i = 0; i < songs.length; i += size) {
		const group = songs.slice(i, i + size);
		if (group.length >= 2) groups.push(group);
	}
	return groups;
}

/**
 * The song with the most votes; on a tie, the one that reached that count first.
 * `reached` maps "songId:count" to the round-wide ticket number of the vote that got it there.
 */
export function pickWinner(
	songIds: readonly string[],
	votes: Record<string, string | number>,
	reached: Record<string, string | number>,
): string | null {
	let winner: string | null = null;
	let best = 0;
	let bestTicket = Number.POSITIVE_INFINITY;

	for (const id of songIds) {
		const count = Number(votes[id] ?? 0);
		if (count === 0) continue;
		const ticket = Number(reached[`${id}:${count}`] ?? Number.POSITIVE_INFINITY);
		if (count > best || (count === best && ticket < bestTicket)) {
			winner = id;
			best = count;
			bestTicket = ticket;
		}
	}
	return winner;
}
