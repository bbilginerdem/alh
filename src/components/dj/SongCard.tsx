import { ExternalLink, Music, Play, X } from "lucide-react";
import Image from "next/image";
import { formatDuration } from "@/lib/dj/normalize";
import type { DjSong } from "@/lib/dj/types";
import { cn } from "@/lib/utils";

interface SongCardProps {
	song: DjSong;
	count: number;
	/** Votes in this song's group, for the result bar. */
	groupTotal: number;
	/** The group's result is on screen (right after this visitor picked). */
	showResults: boolean;
	/** This visitor's pick. */
	selected: boolean;
	disabled: boolean;
	previewOpen: boolean;
	/** Entrance stagger, so the cards rise in one after another. */
	delayMs: number;
	onPick: () => void;
	onTogglePreview: () => void;
}

export function SongCard({
	song,
	count,
	groupTotal,
	showResults,
	selected,
	disabled,
	previewOpen,
	delayMs,
	onPick,
	onTogglePreview,
}: SongCardProps) {
	const share = groupTotal > 0 ? Math.round((count / groupTotal) * 100) : 0;

	return (
		<li
			style={{ animationDelay: `${delayMs}ms` }}
			className={cn(
				"animate-dj-in rounded-xl border bg-zinc-950/60 p-3 shadow-lg shadow-black/40 backdrop-blur-md transition-[border-color,box-shadow,opacity,scale] duration-300 motion-reduce:animate-none motion-reduce:transition-none sm:p-4",
				selected
					? "scale-[1.01] border-orange-300 shadow-[0_0_34px_-8px_rgba(253,186,116,0.6)]"
					: "border-white/10",
				!showResults &&
					!disabled &&
					"hover:border-orange-300/60 hover:shadow-[0_12px_36px_-14px_rgba(253,186,116,0.55)]",
				showResults && !selected && "opacity-60",
			)}
		>
			<div className="flex items-center gap-3">
				{/* The whole card body picks the song; preview and the Spotify link stay separate. */}
				<button
					type="button"
					onClick={onPick}
					disabled={disabled || showResults}
					aria-pressed={selected}
					aria-label={`Seç: ${song.title} · ${song.artist}`}
					className="group flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-300 disabled:cursor-default"
				>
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
						<span className="flex size-14 shrink-0 items-center justify-center rounded bg-white/10 text-zinc-500">
							<Music className="size-6" aria-hidden />
						</span>
					)}

					<span className="min-w-0 flex-1">
						<span className="line-clamp-2 block font-semibold text-white">{song.title}</span>
						<span className="mt-0.5 flex min-w-0 items-center gap-2 text-sm text-zinc-400">
							{song.bpm !== null && (
								<span className="shrink-0 rounded bg-orange-300/15 px-1.5 py-0.5 text-xs font-semibold text-orange-200 tabular-nums">
									{song.bpm} BPM
								</span>
							)}
							<span className="truncate">
								{song.artist}
								{song.duration > 0 && ` · ${formatDuration(song.duration)}`}
							</span>
						</span>
					</span>

					{(!showResults || selected) && (
						<span
							aria-hidden
							className={cn(
								"shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-colors duration-200",
								selected
									? "border-orange-300 bg-orange-300 text-zinc-950"
									: "border-orange-300/60 bg-black/70 text-orange-300 group-hover:bg-orange-300 group-hover:text-zinc-950",
							)}
						>
							{selected ? "✓ Seçtin" : "Seç"}
						</span>
					)}
				</button>

				{song.spotifyId && (
					<button
						type="button"
						onClick={onTogglePreview}
						aria-expanded={previewOpen}
						aria-label={previewOpen ? "Önizlemeyi kapat" : `${song.title} dinle`}
						className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/50 text-orange-300 transition-colors hover:border-orange-300/60 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-orange-300"
					>
						{previewOpen ? (
							<X className="size-5" aria-hidden />
						) : (
							<Play className="size-5" aria-hidden />
						)}
					</button>
				)}
			</div>

			{(song.spotifyId || showResults) && (
				<div className="mt-2 flex min-h-5 items-center justify-between gap-3 pl-[68px]">
					{song.spotifyId ? (
						// Spotify requires its metadata to link back to the track.
						<a
							href={`https://open.spotify.com/track/${song.spotifyId}`}
							target="_blank"
							rel="noopener noreferrer"
							className="inline-flex items-center gap-1 text-xs font-semibold tracking-wide text-zinc-300 uppercase hover:text-orange-300 focus-visible:outline-2 focus-visible:outline-orange-300"
						>
							Spotify'da dinle <ExternalLink className="size-3" aria-hidden />
						</a>
					) : (
						<span />
					)}
					{showResults && <span className="text-sm text-zinc-200 tabular-nums">{count} oy</span>}
				</div>
			)}

			{showResults && (
				<div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
					<div
						className={cn(
							"animate-dj-grow h-full origin-left rounded-full motion-reduce:animate-none",
							selected ? "bg-orange-300" : "bg-zinc-500",
						)}
						style={{ width: `${share}%` }}
					/>
				</div>
			)}

			{previewOpen && song.spotifyId && (
				<iframe
					title={`${song.title} önizleme`}
					src={`https://open.spotify.com/embed/track/${song.spotifyId}?utm_source=generator&theme=0`}
					className="mt-3 h-20 w-full rounded-xl border-0"
					allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
					loading="lazy"
				/>
			)}
		</li>
	);
}
