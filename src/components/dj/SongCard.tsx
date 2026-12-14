import { ExternalLink, LoaderCircle, Music, Play, Square, X } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { formatDuration } from "@/lib/dj/normalize";
import type { DjSong } from "@/lib/dj/types";
import { cn } from "@/lib/utils";
import { type PreviewStatus, SpotifyPreview } from "./SpotifyPreview";
import { useReveal } from "./useReveal";

export interface SongResult {
	votes: number;
	/** This song's part of the group's votes, 0 to 1. */
	share: number;
	/** No other song in the group has more votes. */
	leading: boolean;
}

/** The cover from Spotify, or a note icon where there is none. */
function Cover({ url }: Readonly<{ url: string | null }>) {
	if (url) {
		return (
			<Image
				src={url}
				alt=""
				width={56}
				height={56}
				unoptimized
				// Spotify's guidelines: artwork unaltered, 4 px corners at this size.
				className="pointer-events-none relative col-start-1 row-start-1 size-14 rounded"
			/>
		);
	}
	return (
		<span className="pointer-events-none relative col-start-1 row-start-1 flex size-14 items-center justify-center rounded bg-white/10 text-zinc-500">
			<Music className="size-6" aria-hidden />
		</span>
	);
}

/** The badge's text: the votes once they show, otherwise whether this is the pick. */
function PickLabel({
	result,
	selected,
	progress,
}: Readonly<{ result: SongResult | null; selected: boolean; progress: number }>) {
	if (!result) return selected ? "✓ Seçtin" : "Seç";
	return (
		<>
			{selected && "✓ Seçtin · "}
			<span data-votes className="text-sm leading-4 font-bold tabular-nums">
				{Math.round(result.votes * progress)}
			</span>{" "}
			oy
		</>
	);
}

/** ▶ while closed; then loading, ■ while it plays, or ✕ to close it. */
function PreviewIcon({ open, status }: Readonly<{ open: boolean; status: PreviewStatus }>) {
	if (!open) return <Play className="size-5" aria-hidden />;
	if (status === "loading") {
		return <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />;
	}
	if (status === "playing") return <Square className="size-4 fill-current" aria-hidden />;
	return <X className="size-5" aria-hidden />;
}

interface SongCardProps {
	song: DjSong;
	/** This visitor's pick. */
	selected: boolean;
	disabled: boolean;
	/** Set right after a pick in this group: the song's votes, shown climbing from 0. */
	result: SongResult | null;
	previewOpen: boolean;
	/** Entrance stagger, so the cards rise in one after another. */
	delayMs: number;
	onPick: () => void;
	onTogglePreview: () => void;
}

export function SongCard({
	song,
	selected,
	disabled,
	result,
	previewOpen,
	delayMs,
	onPick,
	onTogglePreview,
}: Readonly<SongCardProps>) {
	const [previewStatus, setPreviewStatus] = useState<PreviewStatus>("loading");
	const progress = useReveal(result !== null);
	const playing = previewOpen && previewStatus === "playing";

	return (
		<li
			style={{ animationDelay: `${delayMs}ms` }}
			className={cn(
				"animate-dj-in relative rounded-xl border bg-zinc-950/60 p-3 shadow-lg shadow-black/40 backdrop-blur-md transition-[border-color,box-shadow,opacity,scale] duration-200 motion-reduce:animate-none motion-reduce:transition-none sm:p-4",
				selected
					? "scale-[1.01] border-orange-300 shadow-[0_0_34px_-8px_rgba(253,186,116,0.6)]"
					: "border-white/10",
				!disabled &&
					"hover:border-orange-300/60 hover:shadow-[0_12px_36px_-14px_rgba(253,186,116,0.55)] has-[[data-pick]:active]:scale-[0.99]",
				disabled && !selected && !result && "opacity-60",
			)}
		>
			{/* The result bar fills the card behind its content, so nothing shifts. */}
			{result && (
				<span
					aria-hidden
					className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]"
				>
					<span
						data-vote-bar
						className={cn(
							"block h-full bg-linear-to-r",
							result.leading
								? "border-r-2 border-orange-300 from-orange-300/10 to-orange-300/40"
								: "border-r-2 border-white/30 from-white/5 to-white/15",
							result.votes === 0 && "border-r-0",
						)}
						style={{ width: `${result.share * progress * 100}%` }}
					/>
				</span>
			)}
			{/* Phone: cover, text and ▶ on one line; the Spotify link and "Seç" below. Wider: all on one line. */}
			<div className="group relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto]">
				{/* The whole card body picks the song: this button lies under the rest, which lets
				    taps through. Only ▶ and the Spotify link sit above it and stay separate. */}
				<button
					type="button"
					data-pick
					onClick={onPick}
					disabled={disabled}
					aria-pressed={selected}
					aria-label={`Seç: ${song.title} · ${song.artist}`}
					className="absolute -inset-1 cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-300 disabled:cursor-default"
				/>

				<Cover url={song.coverUrl} />

				<div className="pointer-events-none relative col-start-2 row-start-1 min-w-0">
					<p className="line-clamp-2 font-semibold text-white">{song.title}</p>
					<p className="mt-0.5 flex min-w-0 items-center gap-2 text-sm text-zinc-400">
						{song.bpm !== null && (
							<span className="shrink-0 rounded bg-orange-300/15 px-1.5 py-0.5 text-xs font-semibold text-orange-200 tabular-nums">
								{song.bpm} BPM
							</span>
						)}
						<span className="truncate">
							{song.artist}
							{song.duration > 0 && ` · ${formatDuration(song.duration)}`}
						</span>
					</p>
				</div>

				<span
					aria-hidden
					className={cn(
						"pointer-events-none relative col-span-2 col-start-2 row-start-2 justify-self-end rounded-full border px-3 py-1 text-xs font-semibold transition-[color,background-color,border-color,scale,box-shadow] duration-300 sm:col-span-1 sm:col-start-3 sm:row-start-1",
						selected
							? "border-orange-300 bg-orange-300 text-zinc-950"
							: cn(
									"border-orange-300/60 bg-black/70 text-orange-300",
									!disabled && "group-hover:bg-orange-300 group-hover:text-zinc-950",
								),
						disabled && !selected && !result && "invisible",
						result?.leading &&
							progress === 1 &&
							"scale-110 shadow-[0_0_18px_-2px_rgba(253,186,116,0.7)]",
					)}
				>
					<PickLabel result={result} selected={selected} progress={progress} />
				</span>

				{song.spotifyId && (
					<button
						type="button"
						onClick={() => {
							setPreviewStatus("loading");
							onTogglePreview();
						}}
						aria-expanded={previewOpen}
						aria-busy={previewOpen && previewStatus === "loading"}
						aria-label={previewOpen ? "Önizlemeyi kapat" : `${song.title} dinle`}
						className={cn(
							"relative col-start-3 row-start-1 flex size-11 cursor-pointer items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-300 sm:col-start-4",
							playing
								? "border-orange-300 bg-orange-300 text-zinc-950 hover:bg-orange-200"
								: "border-white/15 bg-black/50 text-orange-300 hover:border-orange-300/60 hover:bg-white/10",
						)}
					>
						<PreviewIcon open={previewOpen} status={previewStatus} />
					</button>
				)}

				{song.spotifyId && (
					// Spotify requires its metadata to link back to the track.
					<a
						href={`https://open.spotify.com/track/${song.spotifyId}`}
						target="_blank"
						rel="noopener noreferrer"
						className="relative col-span-2 col-start-1 row-start-2 inline-flex items-center gap-1 justify-self-start py-1 text-xs font-semibold tracking-wide text-zinc-300 uppercase hover:text-orange-300 focus-visible:outline-2 focus-visible:outline-orange-300 sm:col-span-1 sm:col-start-2"
					>
						Spotify'da dinle <ExternalLink className="size-3" aria-hidden />
					</a>
				)}
			</div>

			{previewOpen && song.spotifyId && (
				<SpotifyPreview spotifyId={song.spotifyId} onStatusChange={setPreviewStatus} />
			)}
		</li>
	);
}
