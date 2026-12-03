"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { visitorOrder } from "@/lib/dj/order";
import type { DjState } from "@/lib/dj/types";
import { cn } from "@/lib/utils";
import { HowItWorks, HowItWorksCompact } from "./HowItWorks";
import { RecentWinners } from "./RecentWinners";
import { RoundHeader } from "./RoundHeader";
import { RoundSummary } from "./RoundSummary";
import { SongCard } from "./SongCard";

// Each poll costs a few Redis commands on Upstash's free tier, so the page checks for news only
// as often as it's useful: while choosing, other people's picks matter; on the summary screen or
// with no round open, nothing changes quickly. Hidden tabs don't poll at all.
const POLL_MS = 20_000;
const IDLE_POLL_MS = 60_000;
const PICKS_KEY = "dj-picks";
const SEEDS_KEY = "dj-seeds";
const KEEP_ROUNDS = 20;
/** How long a group's result stays on screen before the next group slides in. */
const RESULT_MS = 1400;
const LEAVE_MS = 260;

/** round id → group index → picked song id */
type Picks = Record<string, Record<string, string>>;
/** round id → seed of this visitor's shuffled order */
type Seeds = Record<string, number>;

function readStored<T extends object>(key: string): T {
	try {
		const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "{}");
		return (parsed && typeof parsed === "object" ? parsed : {}) as T;
	} catch {
		return {} as T;
	}
}

function store(key: string, value: object) {
	try {
		const kept = Object.fromEntries(Object.entries(value).slice(-KEEP_ROUNDS));
		localStorage.setItem(key, JSON.stringify(kept));
	} catch {
		// Private mode or blocked storage: picks still count, they just aren't remembered here.
	}
}

const prefersReducedMotion = () =>
	typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts a pick right away, before the server answers. */
function withPick(state: DjState | null, roundId: string, group: number, songId: string) {
	if (!state?.round || state.round.id !== roundId) return state;
	const groups = state.round.groups.map((current, index) =>
		index !== group
			? current
			: {
					...current,
					counts: { ...current.counts, [songId]: (current.counts[songId] ?? 0) + 1 },
					total: current.total + 1,
				},
	);
	return { ...state, round: { ...state.round, groups, total: state.round.total + 1 } };
}

function Message({ title, children }: { title: string; children?: React.ReactNode }) {
	return (
		<div className="animate-dj-in rounded-xl border border-orange-300/20 bg-zinc-950/60 p-6 text-center backdrop-blur-md motion-reduce:animate-none">
			<p className="text-lg font-semibold text-orange-300">{title}</p>
			{children && <div className="mt-2 text-zinc-300">{children}</div>}
		</div>
	);
}

function Skeleton() {
	return (
		<ul aria-hidden className="grid gap-3">
			{[1, 2, 3, 4].map((n) => (
				<li
					key={n}
					className="h-24 animate-pulse rounded-xl bg-white/5 motion-reduce:animate-none"
				/>
			))}
		</ul>
	);
}

function GroupProgress({
	position,
	done,
	total,
}: {
	position: number;
	done: number;
	total: number;
}) {
	return (
		<div className="mb-4">
			<div className="mb-1.5 flex justify-between text-xs text-zinc-400">
				<span>
					Grup <span className="font-semibold text-orange-300">{position}</span> / {total}
				</span>
				<span>{done} seçim</span>
			</div>
			<div
				role="progressbar"
				aria-label="Gruplardaki ilerleme"
				aria-valuemin={0}
				aria-valuemax={total}
				aria-valuenow={done}
				className="h-1.5 overflow-hidden rounded-full bg-white/10"
			>
				<div
					className="h-full rounded-full bg-orange-300 transition-[width] duration-500 ease-out motion-reduce:transition-none"
					style={{ width: `${(done / Math.max(total, 1)) * 100}%` }}
				/>
			</div>
		</div>
	);
}

export function DjVoting() {
	const [state, setState] = useState<DjState | null>(null);
	const [failed, setFailed] = useState(false);
	const [picks, setPicks] = useState<Picks>({});
	const [seeds, setSeeds] = useState<Seeds>({});
	/** The group whose result is on screen right after a pick. */
	const [showing, setShowing] = useState<number | null>(null);
	const [leaving, setLeaving] = useState(false);
	const [voting, setVoting] = useState(false);
	const [preview, setPreview] = useState<string | null>(null);
	const [clockOffset, setClockOffset] = useState(0);
	const [announcement, setAnnouncement] = useState("");
	const latest = useRef<DjState | null>(null);

	const apply = useCallback((next: DjState) => {
		const previous = latest.current;
		// Polls can come back from the CDN a few seconds stale; never step backwards.
		if (previous && next.serverTime < previous.serverTime) return;

		const previousRound = previous?.round;
		if (previousRound && next.round?.id !== previousRound.id) {
			setPreview(null);
			setShowing(null);
			const added = next.recent.filter((winner) => winner.round === previousRound.number).length;
			if (added > 0)
				toast.success(`Tur #${previousRound.number} bitti: ${added} şarkı listeye eklendi.`);
		}

		latest.current = next;
		setState(next);
		setClockOffset(new Date(next.serverTime).getTime() - Date.now());
	}, []);

	const load = useCallback(async () => {
		try {
			const response = await fetch("/api/dj/round");
			if (!response.ok && response.status !== 503) throw new Error(String(response.status));
			apply((await response.json()) as DjState);
			setFailed(false);
		} catch {
			setFailed(true);
		}
	}, [apply]);

	/** True on the summary screen and when no round is open: poll slowly. */
	const idle = useRef(false);

	useEffect(() => {
		setPicks(readStored<Picks>(PICKS_KEY));
		setSeeds(readStored<Seeds>(SEEDS_KEY));
		void load();
		let timer = 0;
		const schedule = () => {
			timer = window.setTimeout(
				async () => {
					if (document.visibilityState === "visible") await load();
					schedule();
				},
				idle.current ? IDLE_POLL_MS : POLL_MS,
			);
		};
		schedule();
		const refreshIfVisible = () => {
			if (document.visibilityState === "visible") void load();
		};
		document.addEventListener("visibilitychange", refreshIfVisible);
		return () => {
			window.clearTimeout(timer);
			document.removeEventListener("visibilitychange", refreshIfVisible);
		};
	}, [load]);

	const round = state?.status === "open" ? state.round : null;
	const roundId = round?.id;

	// This visitor's own random order for the round, kept across reloads.
	useEffect(() => {
		if (!roundId) return;
		setSeeds((current) => {
			if (current[roundId] !== undefined) return current;
			const next = { ...current, [roundId]: Math.floor(Math.random() * 2 ** 31) };
			store(SEEDS_KEY, next);
			return next;
		});
	}, [roundId]);

	const seed = roundId ? seeds[roundId] : undefined;
	const sizes = round?.groups.map((group) => group.songs.length).join(",") ?? "";
	const order = useMemo(
		() => (seed === undefined || !sizes ? null : visitorOrder(sizes.split(",").map(Number), seed)),
		[seed, sizes],
	);

	const mine = useMemo(() => (roundId ? (picks[roundId] ?? {}) : {}), [picks, roundId]);
	const done = round ? round.groups.filter((_, index) => mine[index] !== undefined).length : 0;
	const nextGroup = order?.groups.find((index) => mine[index] === undefined) ?? null;
	const currentGroup = showing ?? nextGroup;
	const finished = !round || (order !== null && currentGroup === null);

	useEffect(() => {
		idle.current = finished;
	}, [finished]);

	const advance = useCallback(() => {
		setLeaving(true);
		window.setTimeout(
			() => {
				setShowing(null);
				setLeaving(false);
				setPreview(null);
			},
			prefersReducedMotion() ? 0 : LEAVE_MS,
		);
	}, []);

	// After a pick, show the group's result for a moment, then slide in the next group.
	useEffect(() => {
		if (showing === null || voting) return;
		const timer = window.setTimeout(advance, RESULT_MS);
		return () => window.clearTimeout(timer);
	}, [showing, voting, advance]);

	async function pick(group: number, songId: string) {
		if (!round || voting || showing !== null || mine[group] !== undefined) return;
		const id = round.id;
		const before = picks;
		const optimistic: Picks = { ...picks, [id]: { ...mine, [group]: songId } };
		setVoting(true);
		setPicks(optimistic);
		setShowing(group);
		setState((current) => withPick(current, id, group, songId));

		try {
			const response = await fetch("/api/dj/vote", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ roundId: id, group, songId }),
			});
			const body = (await response.json().catch(() => ({}))) as {
				state?: DjState;
				myVote?: string;
			};

			if (response.ok) {
				store(PICKS_KEY, optimistic);
				setAnnouncement(`Seçimin kaydedildi. ${done + 1} / ${round.groups.length}`);
			} else if (response.status === 409) {
				// This device already picked in this group (e.g. browser storage was cleared).
				const fixed: Picks = { ...before, [id]: { ...mine, [group]: body.myVote ?? songId } };
				setPicks(fixed);
				store(PICKS_KEY, fixed);
			} else {
				setPicks(before);
				setShowing(null);
				if (response.status === 410) toast.error("Bu oylama bitti.");
				else if (response.status === 429) toast.error("Çok hızlı! Biraz bekle.");
				else toast.error("Bir sorun oldu, tekrar dene.");
			}

			if (body.state) apply(body.state);
			else void load();
		} catch {
			setPicks(before);
			setShowing(null);
			toast.error("Bir sorun oldu, tekrar dene.");
			void load();
		} finally {
			setVoting(false);
		}
	}

	let content: React.ReactNode;
	if (!state) {
		content = failed ? (
			<Message title="Bir sorun oldu.">
				<button
					type="button"
					onClick={() => void load()}
					className="min-h-11 rounded-md border border-orange-300/40 px-4 text-orange-300 hover:bg-orange-300/10"
				>
					Tekrar dene
				</button>
			</Message>
		) : (
			<Skeleton />
		);
	} else if (round && !order) {
		content = <Skeleton />;
	} else if (round && order && currentGroup === null) {
		content = <RoundSummary round={round} picks={mine} />;
	} else if (round && order && currentGroup !== null) {
		const group = round.groups[currentGroup];
		const positions = order.songs[currentGroup] ?? [];
		const showResults = showing === currentGroup;
		content = group ? (
			<>
				<GroupProgress
					position={order.groups.indexOf(currentGroup) + 1}
					done={done}
					total={round.groups.length}
				/>
				<div className="mb-3 flex items-center justify-between gap-4">
					<p className="text-sm text-zinc-400" aria-live="polite">
						{showResults ? "Seçimin kaydedildi." : `${group.songs.length} şarkıdan birini seç.`}
					</p>
					{/* Spotify's guidelines: its metadata comes with the full white logo, at least 70 px wide. */}
					<Image
						src="/images/spotify-logo-white.svg"
						alt="Spotify"
						width={84}
						height={23}
						unoptimized
						className="h-[23px] w-[84px] shrink-0"
					/>
				</div>
				<ul
					key={`${round.id}:${currentGroup}`}
					className={cn(
						"grid grid-cols-1 gap-3",
						leaving && "animate-dj-out motion-reduce:animate-none",
					)}
				>
					{positions.map((position, index) => {
						const song = group.songs[position];
						if (!song) return null;
						return (
							<SongCard
								key={song.id}
								song={song}
								count={group.counts[song.id] ?? 0}
								groupTotal={group.total}
								showResults={showResults}
								selected={mine[currentGroup] === song.id}
								disabled={voting}
								previewOpen={preview === song.id}
								delayMs={index * 70}
								onPick={() => void pick(currentGroup, song.id)}
								onTogglePreview={() => setPreview((open) => (open === song.id ? null : song.id))}
							/>
						);
					})}
				</ul>
				{showResults && !voting && (
					<div className="mt-4 flex justify-end">
						<button
							type="button"
							onClick={advance}
							className="animate-dj-in cursor-pointer rounded-full border border-orange-300/60 bg-black/60 px-4 py-2 text-sm font-semibold text-orange-300 transition-colors hover:bg-orange-300 hover:text-zinc-950 motion-reduce:animate-none"
						>
							{done >= round.groups.length ? "Özeti gör →" : "Sonraki grup →"}
						</button>
					</div>
				)}
			</>
		) : null;
	} else if (state.status === "closed") {
		content = <Message title="Şu an açık oylama yok.">Yeni tur açılınca burada görünecek.</Message>;
	} else {
		content = <Message title="Oylama yakında açılıyor." />;
	}

	return (
		<div className="mx-auto w-full max-w-6xl px-4 py-8 text-zinc-100 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start lg:gap-10">
			<div>
				<h1 className="mb-1 text-4xl md:text-5xl">Şarkını Seç</h1>
				<p className="mb-4 text-sm text-zinc-400">
					Ziyaretçilerin oylarıyla büyüyen bir çalma listesi deneyi.
				</p>
				{round && <RoundHeader round={round} clockOffset={clockOffset} />}
				<div className="lg:hidden">
					<HowItWorksCompact />
				</div>
				<section aria-label="Şarkılar">{content}</section>
				<div className="mt-8 lg:hidden">
					<RecentWinners recent={state?.recent ?? []} playlistUrl={state?.playlistUrl ?? null} />
				</div>
			</div>

			<aside className="hidden space-y-6 lg:sticky lg:top-24 lg:block">
				<HowItWorks />
				<RecentWinners recent={state?.recent ?? []} playlistUrl={state?.playlistUrl ?? null} />
			</aside>

			<p aria-live="polite" className="sr-only">
				{announcement}
			</p>
		</div>
	);
}
