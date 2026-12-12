export interface DjSong {
	/** Spotify track id, or a "demo-" id in demo mode. */
	id: string;
	title: string;
	artist: string;
	/** Seconds; 0 when unknown (demo songs). */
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

/** Four songs (fewer in a short last group); visitors pick one. */
export interface DjGroupView {
	songs: DjSong[];
	/** Votes per song id. */
	counts: Record<string, number>;
	total: number;
}

export interface DjRoundView {
	id: string;
	number: number;
	groups: DjGroupView[];
	/** Votes across all groups. */
	total: number;
	/** When the owner started the round; null for rounds stored before it was recorded. */
	openedAt: string | null;
}

export interface DjState {
	/** open: a round is running · closed: no round right now · not-ready: not set up yet. */
	status: "open" | "closed" | "not-ready";
	round: DjRoundView | null;
	recent: DjWinner[];
	playlistUrl: string | null;
	serverTime: string;
	/**
	 * Whether "Şarkı öner" takes suggestions. Only on polls (GET /api/dj/round); answers to a
	 * pick leave it out.
	 */
	suggestOpen?: boolean;
}
