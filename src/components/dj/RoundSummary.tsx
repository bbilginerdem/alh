import { ExternalLink, Share2 } from "lucide-react";
import toast from "react-hot-toast";
import type { DjGroupView, DjRoundView, DjSong } from "@/lib/dj/types";

/** The phone's share sheet where there is one; otherwise the link is copied. */
async function share() {
	const url = `${window.location.origin}/calma-listesi-olustur`;
	try {
		if (navigator.share) {
			await navigator.share({
				title: "Şarkını Seç",
				text: "Ankara Lindy Hop çalma listesi için şarkını seç.",
				url,
			});
		} else {
			await navigator.clipboard.writeText(url);
			toast.success("Bağlantı kopyalandı.");
		}
	} catch {
		// The visitor closed the share sheet, or the browser refused: nothing to do.
	}
}

const action =
	"inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-orange-300/50 bg-black/50 px-4 text-sm text-orange-300 transition-colors hover:bg-orange-300 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-orange-300";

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

/** The line under a pick: it leads, another song does, or nobody has voted yet. */
function standingText(group: DjGroupView, leader: DjSong | null, leading: boolean): string {
	if (leading) return "Senin seçimin önde ✓";
	if (leader) return `Önde: ${leader.title} (${group.counts[leader.id] ?? 0} oy)`;
	return "Henüz oy yok";
}

interface RoundSummaryProps {
	round: DjRoundView;
	/** This visitor's picks: group index → song id. */
	picks: Record<string, string>;
	playlistUrl: string | null;
}

/** Shown after the last group: each pick and who leads that group right now. */
export function RoundSummary({ round, picks, playlistUrl }: Readonly<RoundSummaryProps>) {
	const picked = round.groups.filter((_, index) => picks[index] !== undefined).length;

	return (
		<section className="animate-dj-in rounded-xl border border-orange-300/30 bg-zinc-950/60 p-4 shadow-lg shadow-black/40 backdrop-blur-md motion-reduce:animate-none sm:p-5">
			<p className="text-lg font-semibold text-orange-300">Bitti! {picked} seçimin kaydedildi.</p>
			<p className="mt-1 text-sm text-zinc-400">
				Sonuçlar oylama bitene kadar değişebilir; bitince her grubun kazananı listeye eklenir.
			</p>
			<div className="mt-3 flex flex-wrap gap-2">
				<button type="button" onClick={() => void share()} className={action}>
					<Share2 className="size-4" aria-hidden /> Arkadaşlarınla paylaş
				</button>
				{playlistUrl && (
					<a href={playlistUrl} target="_blank" rel="noopener noreferrer" className={action}>
						Çalma listesini aç <ExternalLink className="size-4" aria-hidden />
					</a>
				)}
			</div>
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
									{standingText(group, leader, leading)}
								</span>
							</span>
						</li>
					);
				})}
			</ol>
		</section>
	);
}
