"use client";

import { CircleQuestionMark } from "lucide-react";
import { useState } from "react";

const STEPS = [
	"Her turda 20 grup var: her grupta 4 şarkıdan birini seç.",
	"Oylama 21:00'de biter; her grubun kazananı listeye eklenir.",
	"Kazanan şarkılarla birlikte bir çalma listesi oluşturuyoruz.",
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
				▶ ile dinle: Spotify Premium'la tam şarkı, değilse 30 sn önizleme. Oynatıcı yalnızca basınca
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
					20 grupta 4 şarkıdan birini seç. 21:00'de her grubun kazananı listeye eklenir.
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
