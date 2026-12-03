import type { DjGroupView, DjRoundView, DjSong } from "@/lib/dj/types";

/** The song with the most votes so far (null without votes). Ties go to the first listed. */
function leaderOf(group: DjGroupView): DjSong | null {
	let leader: DjSong | null = null;
	let best = 0;
	for (const song of group.songs) {
		const count = group.counts[song.id] ?? 0;
		if (count > best) {
			leader = song;
			best = count;
		}
	}
	return leader;
}

interface RoundSummaryProps {
	round: DjRoundView;
	/** This visitor's picks: group index → song id. */
	picks: Record<string, string>;
}

/** Shown after the last group: each pick and who leads that group right now. */
export function RoundSummary({ round, picks }: RoundSummaryProps) {
	const picked = round.groups.filter((_, index) => picks[index] !== undefined).length;

	return (
		<section className="animate-dj-in rounded-xl border border-orange-300/30 bg-zinc-950/60 p-4 shadow-lg shadow-black/40 backdrop-blur-md motion-reduce:animate-none sm:p-5">
			<p className="text-lg font-semibold text-orange-300">Bitti! {picked} seçimin kaydedildi.</p>
			<p className="mt-1 text-sm text-zinc-400">
				Sonuçlar tur bitene kadar değişebilir; tur bitince her grubun kazananı listeye eklenir.
			</p>
			<ol className="mt-4 space-y-2 text-sm">
				{round.groups.map((group, index) => {
					const mine = group.songs.find((song) => song.id === picks[index]);
					const leader = leaderOf(group);
					const leading = leader !== null && leader.id === mine?.id;
					return (
						<li
							key={group.songs.map((song) => song.id).join()}
							style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
							className="animate-dj-in flex gap-3 rounded-lg bg-white/5 px-3 py-2 motion-reduce:animate-none"
						>
							<span className="w-6 shrink-0 text-zinc-500 tabular-nums">{index + 1}</span>
							<span className="min-w-0 flex-1">
								<span className="block truncate text-zinc-100">{mine?.title ?? "—"}</span>
								<span className="block truncate text-xs text-zinc-400">
									{leading
										? "Senin seçimin önde ✓"
										: leader
											? `Önde: ${leader.title} (${group.counts[leader.id] ?? 0} oy)`
											: "Henüz oy yok"}
								</span>
							</span>
						</li>
					);
				})}
			</ol>
		</section>
	);
}
