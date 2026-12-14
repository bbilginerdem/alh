import { ExternalLink, ListMusic } from "lucide-react";
import type { DjWinner } from "@/lib/dj/types";

interface RecentWinnersProps {
	recent: DjWinner[];
	playlistUrl: string | null;
}

export function RecentWinners({ recent, playlistUrl }: Readonly<RecentWinnersProps>) {
	return (
		<section className="rounded-xl border border-white/10 bg-zinc-950/50 p-4 backdrop-blur-md">
			<h2 className="mb-3 flex items-center gap-2 font-semibold text-orange-300">
				<ListMusic className="size-4" aria-hidden /> Son eklenenler
			</h2>
			{recent.length === 0 ? (
				<p className="text-sm text-zinc-400">Henüz şarkı eklenmedi.</p>
			) : (
				<ol className="text-sm">
					{recent.map((winner, index) => (
						<li
							key={`${winner.round}|${winner.title}|${winner.artist}`}
							className="flex min-w-0 items-center gap-3 border-t border-white/5 py-1.5 first:border-t-0"
						>
							<span
								aria-hidden
								className="w-5 shrink-0 text-right text-xs text-zinc-500 tabular-nums"
							>
								{index + 1}
							</span>
							<span className="min-w-0">
								<span className="block truncate text-zinc-100">{winner.title}</span>
								<span className="block truncate text-xs text-zinc-400">{winner.artist}</span>
							</span>
						</li>
					))}
				</ol>
			)}
			{playlistUrl && (
				<a
					href={playlistUrl}
					target="_blank"
					rel="noopener noreferrer"
					className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full border border-orange-300/50 bg-black/50 px-4 text-sm text-orange-300 transition-colors hover:bg-orange-300 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-orange-300"
				>
					Spotify'da aç <ExternalLink className="size-4" aria-hidden />
				</a>
			)}
		</section>
	);
}
