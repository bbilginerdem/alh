export interface DjSong {
	/** Spotify track id, or a "demo-" id in demo mode. */
	id: string;
	title: string;
	artist: string;
	/** Seconds. */
	duration: number;
	coverUrl: string | null;
	/** Null for demo songs, which can't be previewed or added to Spotify. */
	spotifyId: string | null;
}

export type ClosedBy = "votes" | "deadline";

export interface DjWinner {
	round: number;
	title: string;
	artist: string;
	closedBy: ClosedBy;
}

export interface DjRoundView {
	id: string;
	number: number;
	songs: DjSong[];
	counts: Record<string, number>;
	total: number;
	target: number;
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
