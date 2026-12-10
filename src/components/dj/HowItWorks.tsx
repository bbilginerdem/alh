"use client";

import { CircleQuestionMark } from "lucide-react";
import { useState } from "react";

const STEPS = [
	"▶ ile şarkıları dinle: her birinin 30 saniyelik önizlemesi var.",
	"4 şarkıdan birini seç. Her şarkının kaç oy aldığını görürsün, sonra sıradaki grup gelir.",
	"20 grubun her birinde en çok oy alan şarkı, oylama bitince çalma listesine eklenir.",
];

function Steps() {
	return (
		<>
			<ol className="space-y-2 text-sm text-zinc-200">
				{STEPS.map((step, index) => (
					<li key={step} className="flex gap-2">
						<span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-orange-300 text-xs font-bold text-zinc-900">
							{index + 1}
						</span>
						<span>{step}</span>
					</li>
				))}
			</ol>
			<p className="mt-3 text-xs text-zinc-400">
				Seçimin hemen kaydedilir ve değiştirilemez. Spotify oynatıcısı yalnızca sen isteyince
				yüklenir.
			</p>
		</>
	);
}

/** Desktop sidebar. */
export function HowItWorks() {
	return (
		<section className="rounded-xl border border-orange-300/20 bg-zinc-950/50 p-4 backdrop-blur-md">
			<h2 className="mb-3 font-semibold text-orange-300">Nasıl çalışır?</h2>
			<Steps />
		</section>
	);
}

/** Mobile: one line, with the steps behind a button. */
export function HowItWorksCompact() {
	const [open, setOpen] = useState(false);

	return (
		<section className="mb-5 rounded-xl border border-orange-300/20 bg-zinc-950/50 px-4 py-2 text-sm backdrop-blur-md">
			<div className="flex items-center justify-between gap-3">
				<p className="text-zinc-200">
					Şarkılardan birini seç, oyları gör. En çok oy alanlar çalma listesine eklenir.
				</p>
				<button
					type="button"
					aria-expanded={open}
					aria-controls="dj-how-it-works"
					aria-label="Nasıl çalışır?"
					onClick={() => setOpen((value) => !value)}
					className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-orange-300 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-orange-300"
				>
					<CircleQuestionMark className="size-5" aria-hidden />
				</button>
			</div>
			{open && (
				<div id="dj-how-it-works" className="pt-1 pb-2">
					<Steps />
				</div>
			)}
		</section>
	);
}
