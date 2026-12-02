import { ExternalLink } from "lucide-react";
import type { DjWinner } from "@/lib/dj/types";

interface RecentWinnersProps {
	recent: DjWinner[];
	playlistUrl: string | null;
}

export function RecentWinners({ recent, playlistUrl }: RecentWinnersProps) {
	return (
		<section className="rounded-lg bg-white/5 p-4">
			<h2 className="mb-3 font-semibold text-orange-300">Son eklenenler</h2>
			{recent.length === 0 ? (
				<p className="text-sm text-zinc-400">Henüz şarkı eklenmedi.</p>
			) : (
				<ol className="space-y-2 text-sm">
					{recent.map((winner) => (
						<li key={winner.round} className="flex gap-2">
							<span className="w-9 shrink-0 text-zinc-500 tabular-nums">#{winner.round}</span>
							<span className="min-w-0">
								<span className="block truncate text-zinc-100">{winner.title}</span>
								<span className="block truncate text-zinc-400">{winner.artist}</span>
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
					className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-md border border-orange-300/40 px-4 text-sm text-orange-300 transition-colors hover:bg-orange-300/10 focus-visible:outline-2 focus-visible:outline-orange-300"
				>
					Spotify'da aç <ExternalLink className="size-4" aria-hidden />
				</a>
			)}
		</section>
	);
}
