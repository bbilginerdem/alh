export interface DjSong {
	/** Spotify track id, or a "demo-" id in demo mode. */
	id: string;
	title: string;
	artist: string;
	/** Seconds. */
	duration: number;
	/** Felt tempo from the DJ's chosic exports (src/data/dj-bpm.json); null when unknown. */
	bpm: number | null;
	coverUrl: string | null;
	/** Null for demo songs, which can't be previewed or added to Spotify. */
	spotifyId: string | null;
}

export interface DjWinner {
	round: number;
	title: string;
	artist: string;
}

export interface DjRoundView {
	id: string;
	number: number;
	songs: DjSong[];
	counts: Record<string, number>;
	total: number;
	deadline: string;
}

export interface DjState {
	/** open: a round is running · closed: after 20:00 · not-ready: not set up or no songs left. */
	status: "open" | "closed" | "not-ready";
	round: DjRoundView | null;
	reopensAt: string | null;
	recent: DjWinner[];
	playlistUrl: string | null;
	serverTime: string;
}
