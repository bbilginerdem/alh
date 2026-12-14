import type { DjSong } from "./types";

// The cached source playlist can hold thousands of songs, so it is stored as compact rows
// ([id, title, artist, seconds, cover]) with the common cover-URL prefix dropped: roughly
// 150 bytes a song instead of 250. BPM isn't cached: it is looked up after loading, so a new
// BPM table takes effect without waiting for the cache to expire.

const COVER_PREFIX = "https://i.scdn.co/image/";

type Row = [id: string, title: string, artist: string, duration: number, cover: string];

export function packPool(songs: readonly DjSong[]): string {
	const rows: Row[] = songs.map((song) => [
		song.id,
		song.title,
		song.artist,
		song.duration,
		song.coverUrl?.startsWith(COVER_PREFIX)
			? song.coverUrl.slice(COVER_PREFIX.length)
			: (song.coverUrl ?? ""),
	]);
	return JSON.stringify(rows);
}

function unpackCover(cover: string): string | null {
	if (!cover) return null;
	return cover.startsWith("http") ? cover : `${COVER_PREFIX}${cover}`;
}

export function unpackPool(json: string): DjSong[] {
	return (JSON.parse(json) as Row[]).map(([id, title, artist, duration, cover]) => ({
		id,
		title,
		artist,
		duration,
		bpm: null,
		coverUrl: unpackCover(cover),
		spotifyId: id,
	}));
}
