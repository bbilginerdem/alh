import type { DjRoundView } from "@/lib/dj/types";
import { RoundHeader } from "./RoundHeader";
import { Vinyl } from "./Vinyl";

/** The top of the page: the title, what this is, and a record that turns while voting is open. */
export function DjHero({ round }: Readonly<{ round: DjRoundView | null }>) {
	return (
		<header className="relative mb-6 overflow-hidden rounded-2xl border border-white/10 bg-linear-to-br from-zinc-900/90 via-zinc-950/80 to-orange-950/50 px-5 py-6 shadow-xl shadow-black/40 backdrop-blur-md sm:px-8 sm:py-9">
			<div
				aria-hidden
				className="pointer-events-none absolute -top-14 -right-16 opacity-60 sm:top-1/2 sm:-right-12 sm:-translate-y-1/2 sm:opacity-100 lg:right-10"
			>
				<Vinyl
					className="size-48 sm:size-72"
					spin={round ? "slow" : "none"}
					label="ALH"
					labelClassName="text-[10px] sm:text-sm"
				/>
				{/* The tonearm: on the record while voting is open, parked otherwise. */}
				<span
					className={`absolute -top-2 right-2 hidden h-44 w-1.5 origin-top rounded-full bg-zinc-300 shadow-lg transition-[rotate] duration-700 motion-reduce:transition-none sm:block ${round ? "rotate-[24deg]" : "rotate-[4deg]"}`}
				>
					<span className="absolute -top-2 -left-2 size-6 rounded-full bg-zinc-500 ring-2 ring-zinc-700" />
					<span className="absolute -bottom-1 -left-1.5 h-6 w-4.5 rounded-sm bg-orange-300" />
				</span>
			</div>

			<div className="relative sm:max-w-[60%]">
				<p className="text-[11px] font-semibold tracking-[0.2em] text-orange-300/90">
					ANKARA LINDY HOP · DENEY
				</p>
				<h1 className="mt-1 text-4xl md:text-6xl">Şarkını Seç</h1>
				<p className="mt-2 max-w-md text-sm text-zinc-300 md:text-base">
					Ziyaretçilerin oylarıyla büyüyen bir çalma listesi deneyi.
				</p>
				{round && <RoundHeader round={round} />}
			</div>
		</header>
	);
}
