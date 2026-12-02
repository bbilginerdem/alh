"use client";

import { useEffect, useState } from "react";
import { formatRemaining } from "@/lib/dj/normalize";
import type { DjRoundView } from "@/lib/dj/types";

interface RoundHeaderProps {
	round: DjRoundView;
	/** Server clock minus browser clock, so the countdown follows the server. */
	clockOffset: number;
}

export function RoundHeader({ round, clockOffset }: RoundHeaderProps) {
	const [now, setNow] = useState(() => Date.now() + clockOffset);

	useEffect(() => {
		setNow(Date.now() + clockOffset);
		const timer = setInterval(() => setNow(Date.now() + clockOffset), 30_000);
		return () => clearInterval(timer);
	}, [clockOffset]);

	const remaining = new Date(round.deadline).getTime() - now;

	return (
		<div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm text-zinc-300">
			<p>
				<span className="font-semibold text-orange-300">Tur #{round.number}</span> · {round.total}{" "}
				oy
			</p>
			<p>
				Oylama 20:00'de biter · <span className="text-zinc-100">{formatRemaining(remaining)}</span>{" "}
				kaldı
			</p>
		</div>
	);
}
