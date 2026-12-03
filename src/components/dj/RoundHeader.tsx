import type { DjRoundView } from "@/lib/dj/types";

/** "3 Aralık" in Ankara time. */
function startDate(iso: string) {
	return new Date(iso).toLocaleDateString("tr-TR", {
		timeZone: "Europe/Istanbul",
		day: "numeric",
		month: "long",
	});
}

export function RoundHeader({ round }: { round: DjRoundView }) {
	return (
		<div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm text-zinc-300">
			<p>
				<span className="font-semibold text-orange-300">Tur #{round.number}</span> · {round.total}{" "}
				oy
			</p>
			<p>
				Oylama açık
				{round.openedAt && (
					<>
						{" "}
						· başlangıç <span className="text-zinc-100">{startDate(round.openedAt)}</span>
					</>
				)}
			</p>
		</div>
	);
}
