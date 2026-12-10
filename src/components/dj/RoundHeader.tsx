import type { DjRoundView } from "@/lib/dj/types";
import { MusicHelp } from "./MusicHelp";

export function RoundHeader({ round }: { round: DjRoundView }) {
	// Demo songs have no Spotify id, and no music.
	const spotifyId = round.groups
		.flatMap((group) => group.songs)
		.find((song) => song.spotifyId)?.spotifyId;

	return (
		<div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 text-sm text-zinc-300">
			<p>
				<span className="font-semibold text-orange-300">Oylama açık</span> · {round.total} oy
			</p>
			{spotifyId && <MusicHelp key={round.id} spotifyId={spotifyId} />}
		</div>
	);
}
