import type { DjRoundView } from "@/lib/dj/types";

export function RoundHeader({ round }: { round: DjRoundView }) {
	return (
		<p className="mb-5 text-sm text-zinc-300">
			<span className="font-semibold text-orange-300">Oylama açık</span> · {round.total} oy
		</p>
	);
}
