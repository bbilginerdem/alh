import { ExternalLink } from "lucide-react";
import type { DjWinner } from "@/lib/dj/types";

interface RecentWinnersProps {
	recent: DjWinner[];
	playlistUrl: string | null;
}

/** Consecutive winners of the same round, newest round first. */
function byRound(recent: DjWinner[]) {
	const rounds: { round: number; winners: DjWinner[] }[] = [];
	for (const winner of recent) {
		const last = rounds.at(-1);
		if (last?.round === winner.round) last.winners.push(winner);
		else rounds.push({ round: winner.round, winners: [winner] });
	}
	return rounds;
}

export function RecentWinners({ recent, playlistUrl }: RecentWinnersProps) {
	return (
		<section className="rounded-xl border border-white/10 bg-zinc-950/50 p-4 backdrop-blur-md">
			<h2 className="mb-3 font-semibold text-orange-300">Son eklenenler</h2>
			{recent.length === 0 ? (
				<p className="text-sm text-zinc-400">Henüz şarkı eklenmedi.</p>
			) : (
				<div className="space-y-3 text-sm">
					{byRound(recent).map(({ round, winners }) => (
						<div key={round}>
							<p className="mb-1 text-xs font-semibold tracking-wide text-zinc-500 uppercase">
								Tur #{round}
							</p>
							<ol className="space-y-1.5">
								{winners.map((winner) => (
									<li key={`${winner.title}|${winner.artist}`} className="min-w-0">
										<span className="block truncate text-zinc-100">{winner.title}</span>
										<span className="block truncate text-xs text-zinc-400">{winner.artist}</span>
									</li>
								))}
							</ol>
						</div>
					))}
				</div>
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
