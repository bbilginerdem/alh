import type { DjRoundView } from "@/lib/dj/types";
import { MusicHelp } from "./MusicHelp";

export function RoundHeader({ round }: Readonly<{ round: DjRoundView }>) {
	// Demo songs have no Spotify id, and no music.
	const spotifyId = round.groups
		.flatMap((group) => group.songs)
		.find((song) => song.spotifyId)?.spotifyId;

	return (
		<div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3 text-sm text-zinc-300">
			<p className="inline-flex items-center gap-2 rounded-full border border-orange-300/30 bg-black/50 px-3 py-1">
				<span aria-hidden className="relative flex size-2">
					<span className="absolute inline-flex size-full animate-ping rounded-full bg-orange-300 opacity-60 motion-reduce:animate-none" />
					<span className="relative inline-flex size-2 rounded-full bg-orange-300" />
				</span>
				<span>
					<span className="font-semibold text-orange-300">Oylama açık</span> · {round.total} oy
				</span>
			</p>
			{spotifyId && <MusicHelp key={round.id} spotifyId={spotifyId} />}
		</div>
	);
}
