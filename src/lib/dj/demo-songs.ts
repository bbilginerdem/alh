import type { DjSong } from "./types";

/** Songs for DJ_DEMO=1 (local work and tests). No Spotify ids, so no preview or playlist adds. */
export const DEMO_SONGS: DjSong[] = [
	["Savoy", "Lucky Millinder", 180],
	["Flying Home", "Teddy Wilson", 287],
	["Whoa Babe", "Lionel Hampton", 172],
	["Down South Camp Meetin'", "Benny Goodman", 190],
	["Down South Camp Meeting - 1991 Remastered", "Benny Goodman", 197],
	["No Name Jive", "Gene Krupa", 176],
	["Lady Be Good", "Hep Chaps", 211],
	["Capitol Idea", "Tommy Dorsey", 207],
	["Don't Be That Way", "Teddy Wilson Sextet", 221],
	["Basie Goes Wess", "Count Basie", 233],
	["Darktown Strutters Ball", "Ella Fitzgerald and Her Savoy Eight", 183],
	["Vine Street Breakdown - Remastered", "Buddy Tate", 167],
].map(([title, artist, duration], index) => ({
	id: `demo-${index + 1}`,
	title: String(title),
	artist: String(artist),
	duration: Number(duration),
	bpm: null,
	coverUrl: null,
	spotifyId: null,
}));
