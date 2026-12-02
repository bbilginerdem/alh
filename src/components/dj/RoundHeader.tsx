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
	const percent = Math.min(100, Math.round((round.total / round.target) * 100));

	return (
		<div className="mb-5">
			<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm text-zinc-300">
				<p>
					<span className="font-semibold text-orange-300">Tur #{round.number}</span> · {round.total}{" "}
					/ {round.target} oy
				</p>
				<p>
					20:00'e <span className="text-zinc-100">{formatRemaining(remaining)}</span> kaldı
				</p>
			</div>
			<div
				role="progressbar"
				aria-label="Turdaki oy sayısı"
				aria-valuemin={0}
				aria-valuemax={round.target}
				aria-valuenow={round.total}
				className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"
			>
				<div
					className="h-full rounded-full bg-orange-300 transition-[width] duration-500 motion-reduce:transition-none"
					style={{ width: `${percent}%` }}
				/>
			</div>
		</div>
	);
}
