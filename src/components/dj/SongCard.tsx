import { Check, ExternalLink, Music, Play, X } from "lucide-react";
import Image from "next/image";
import { formatDuration } from "@/lib/dj/normalize";
import type { DjSong } from "@/lib/dj/types";
import { cn } from "@/lib/utils";

interface SongCardProps {
	song: DjSong;
	count: number;
	total: number;
	/** The visitor has voted in this round, so results are shown. */
	showResults: boolean;
	mine: boolean;
	disabled: boolean;
	previewOpen: boolean;
	onVote: () => void;
	onTogglePreview: () => void;
}

export function SongCard({
	song,
	count,
	total,
	showResults,
	mine,
	disabled,
	previewOpen,
	onVote,
	onTogglePreview,
}: SongCardProps) {
	const share = total > 0 ? Math.round((count / total) * 100) : 0;

	return (
		<li
			className={cn(
				"rounded-lg border bg-white/5 p-3 backdrop-blur-sm transition-colors sm:p-4",
				mine ? "border-orange-300" : "border-orange-300/20",
			)}
		>
			<div className="flex items-start gap-3">
				{song.coverUrl ? (
					<Image
						src={song.coverUrl}
						alt=""
						width={56}
						height={56}
						unoptimized
						// Spotify's guidelines: artwork unaltered, 4 px corners at this size.
						className="size-14 shrink-0 rounded"
					/>
				) : (
					<div className="flex size-14 shrink-0 items-center justify-center rounded bg-white/10 text-zinc-500">
						<Music className="size-6" aria-hidden />
					</div>
				)}

				<div className="min-w-0 flex-1">
					<p className="line-clamp-2 font-semibold text-white">{song.title}</p>
					<p className="flex min-w-0 items-center gap-2 text-sm text-zinc-400">
						{song.bpm !== null && (
							<span className="shrink-0 rounded bg-orange-300/15 px-1.5 py-0.5 text-xs font-semibold text-orange-200 tabular-nums">
								{song.bpm} BPM
							</span>
						)}
						<span className="truncate">
							{song.artist} · {formatDuration(song.duration)}
						</span>
					</p>
					{song.spotifyId && (
						// Spotify requires its metadata to link back to the track.
						<a
							href={`https://open.spotify.com/track/${song.spotifyId}`}
							target="_blank"
							rel="noopener noreferrer"
							className="mt-1 inline-flex items-center gap-1 text-xs font-semibold tracking-wide text-zinc-300 uppercase hover:text-orange-300 focus-visible:outline-2 focus-visible:outline-orange-300"
						>
							Spotify'da dinle <ExternalLink className="size-3" aria-hidden />
						</a>
					)}
				</div>

				{song.spotifyId && (
					<button
						type="button"
						onClick={onTogglePreview}
						aria-expanded={previewOpen}
						aria-label={previewOpen ? "Önizlemeyi kapat" : `${song.title} dinle`}
						className="flex size-11 shrink-0 items-center justify-center rounded-full border border-white/20 text-orange-300 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-orange-300"
					>
						{previewOpen ? (
							<X className="size-5" aria-hidden />
						) : (
							<Play className="size-5" aria-hidden />
						)}
					</button>
				)}
			</div>

			{previewOpen && song.spotifyId && (
				<iframe
					title={`${song.title} önizleme`}
					src={`https://open.spotify.com/embed/track/${song.spotifyId}?utm_source=generator&theme=0`}
					className="mt-3 h-20 w-full rounded-xl border-0"
					allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
					loading="lazy"
				/>
			)}

			<div className="mt-3">
				{showResults ? (
					<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
						<div className="h-2 min-w-24 flex-1 overflow-hidden rounded-full bg-white/10">
							<div
								className={cn(
									"h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none",
									mine ? "bg-orange-300" : "bg-zinc-400",
								)}
								style={{ width: `${share}%` }}
							/>
						</div>
						<span className="text-zinc-200 tabular-nums">{count} oy</span>
						{mine && (
							<span className="flex items-center gap-1 text-orange-300">
								<Check className="size-4" aria-hidden />
								Senin oyun
							</span>
						)}
					</div>
				) : (
					<button
						type="button"
						disabled={disabled}
						onClick={onVote}
						className="min-h-11 w-full rounded-md bg-orange-300 px-4 py-2 font-semibold text-zinc-900 transition-colors hover:bg-orange-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-300 disabled:cursor-wait disabled:opacity-60"
					>
						Oy ver
					</button>
				)}
			</div>
		</li>
	);
}
