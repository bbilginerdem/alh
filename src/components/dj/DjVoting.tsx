"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { visitorOrder } from "@/lib/dj/order";
import type { DjGroupView, DjState } from "@/lib/dj/types";
import { cn } from "@/lib/utils";
import { DjTerms } from "./DjTerms";
import { HowItWorks, HowItWorksCompact } from "./HowItWorks";
import { RecentWinners } from "./RecentWinners";
import { RoundHeader } from "./RoundHeader";
import { RoundSummary } from "./RoundSummary";
import { SongCard } from "./SongCard";
import { prefersReducedMotion, REVEAL_MS } from "./useReveal";

// Each poll costs a few Redis commands on Upstash's free tier, so the page checks for news only
// as often as it's useful: while choosing, other people's picks matter; on the summary screen or
// with no round open, nothing changes quickly. Hidden tabs don't poll at all.
const POLL_MS = 20_000;
const IDLE_POLL_MS = 60_000;
const PICKS_KEY = "dj-picks";
const SEEDS_KEY = "dj-seeds";
const KEEP_ROUNDS = 20;
/** After a pick the votes climb (REVEAL_MS), stay readable a moment, then the group slides away. */
const HOLD_MS = 1100;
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

/** One song's votes in its group, for the bars shown after a pick. */
function resultOf(group: DjGroupView, songId: string) {
	const votes = group.counts[songId] ?? 0;
	return {
		votes,
		share: group.total > 0 ? votes / group.total : 0,
		leading: votes > 0 && votes === Math.max(...Object.values(group.counts)),
	};
}

/** For screen readers: "Savoy 5 oy, Whoa Babe 2 oy". */
function spokenResults(state: DjState | undefined, group: number) {
	const view = state?.round?.groups[group];
	return view?.songs.map((song) => `${song.title} ${view.counts[song.id] ?? 0} oy`).join(", ");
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
				<span>{total - done} grup kaldı</span>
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
	/** The newest picks, for answers that arrive after later picks were made. */
	const picksRef = useRef<Picks>({});
	const [seeds, setSeeds] = useState<Seeds>({});
	/** The group that was just picked: it stays on screen to show its votes, then slides away. */
	const [leavingGroup, setLeavingGroup] = useState<number | null>(null);
	const [sliding, setSliding] = useState(false);
	const [preview, setPreview] = useState<string | null>(null);
	const [announcement, setAnnouncement] = useState("");
	const latest = useRef<DjState | null>(null);
	const groupArea = useRef<HTMLDivElement>(null);
	/** A pick was just made: when the next group is in, bring it into view and focus it. */
	const movedOn = useRef(false);
	/** The first pick's answer sets the dj_voter cookie; later picks wait for it. */
	const firstVote = useRef<Promise<void> | null>(null);

	const savePicks = useCallback((change: (current: Picks) => Picks) => {
		const next = change(picksRef.current);
		picksRef.current = next;
		setPicks(next);
		store(PICKS_KEY, next);
	}, []);

	const apply = useCallback((next: DjState) => {
		const previous = latest.current;
		// Polls can come back from the CDN a few seconds stale; never step backwards.
		if (previous && next.serverTime < previous.serverTime) return;

		const previousRound = previous?.round;
		if (previousRound && next.round?.id !== previousRound.id) {
			setPreview(null);
			setLeavingGroup(null);
			setSliding(false);
			const added = next.recent.filter((winner) => winner.round === previousRound.number).length;
			if (added > 0) toast.success(`Oylama bitti: ${added} şarkı listeye eklendi.`);
		}

		latest.current = next;
		setState(next);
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
		const stored = readStored<Picks>(PICKS_KEY);
		picksRef.current = stored;
		setPicks(stored);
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
	const currentGroup = leavingGroup ?? nextGroup;
	const finished = !round || (order !== null && currentGroup === null);

	useEffect(() => {
		idle.current = finished;
	}, [finished]);

	// Right after a pick: show how many votes each song has, slide the group away, bring in the next.
	useEffect(() => {
		if (leavingGroup === null) return;
		const finish = () => {
			setLeavingGroup(null);
			setSliding(false);
			setPreview(null);
		};
		if (prefersReducedMotion()) {
			const end = window.setTimeout(finish, REVEAL_MS + HOLD_MS);
			return () => window.clearTimeout(end);
		}
		const slide = window.setTimeout(() => setSliding(true), REVEAL_MS + HOLD_MS);
		const end = window.setTimeout(finish, REVEAL_MS + HOLD_MS + LEAVE_MS);
		return () => {
			window.clearTimeout(slide);
			window.clearTimeout(end);
		};
	}, [leavingGroup]);

	// The next group is in: if its top scrolled out of view, bring it back, and move keyboard
	// focus to its first song (the button that was pressed is gone).
	// biome-ignore lint/correctness/useExhaustiveDependencies: runs when the group on screen changes
	useEffect(() => {
		if (!movedOn.current || leavingGroup !== null) return;
		movedOn.current = false;
		const area = groupArea.current;
		if (!area) return;
		if (area.getBoundingClientRect().top < 0) {
			area.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });
		}
		area.querySelector<HTMLButtonElement>("button[data-pick]")?.focus({ preventScroll: true });
	}, [leavingGroup, currentGroup]);

	/** Saves one pick on the server while its votes show; a failure brings the group back. */
	async function send(id: string, group: number, songId: string, saved: string) {
		const undo = () => {
			savePicks((current) => {
				const { [group]: _undone, ...rest } = current[id] ?? {};
				return { ...current, [id]: rest };
			});
			// Still showing this group's votes: stop, so it can be picked in again.
			setLeavingGroup((current) => (current === group ? null : current));
			setSliding(false);
		};
		const earlier = firstVote.current;
		let settled = () => {};
		firstVote.current ??= new Promise<void>((resolve) => {
			settled = resolve;
		});
		await earlier;

		try {
			const response = await fetch("/api/dj/vote", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ roundId: id, group, songId }),
				// Still sent if the visitor leaves the page right after picking.
				keepalive: true,
			});
			const body = (await response.json().catch(() => ({}))) as {
				state?: DjState;
				myVote?: string;
				reason?: string;
			};

			if (response.ok) {
				const results = spokenResults(body.state, group);
				setAnnouncement(results ? `${saved}. ${results}` : saved);
			} else if (response.status === 409) {
				// This device already picked in this group (e.g. browser storage was cleared).
				const counted = body.myVote ?? songId;
				savePicks((current) => ({ ...current, [id]: { ...current[id], [group]: counted } }));
			} else if (body.reason === "network-limit") {
				// Not counted, and trying again won't help: the visitor carries on with the next group.
				toast.error("Bu ağdan bu grupta çok fazla seçim yapıldı; bu seçimin sayılmadı.");
			} else {
				undo();
				if (response.status === 410) toast.error("Bu oylama bitti.");
				else if (response.status === 429) toast.error("Çok hızlı! Biraz bekleyip tekrar seç.");
				else toast.error("Seçimin kaydedilemedi, tekrar dene.");
			}

			if (body.state) apply(body.state);
			else void load();
		} catch {
			undo();
			toast.error("Seçimin kaydedilemedi, tekrar dene.");
			void load();
		} finally {
			settled();
		}
	}

	function pick(group: number, songId: string) {
		if (!round || leavingGroup !== null || mine[group] !== undefined) return;
		const id = round.id;
		savePicks((current) => ({ ...current, [id]: { ...current[id], [group]: songId } }));
		setLeavingGroup(group);
		movedOn.current = true;
		setState((current) => withPick(current, id, group, songId));
		void send(id, group, songId, `Seçimin kaydedildi. ${done + 1} / ${round.groups.length}`);
	}

	let content: React.ReactNode;
	if (!state) {
		content = failed ? (
			<Message title="Bir sorun oldu.">
				<button
					type="button"
					onClick={() => void load()}
					className="min-h-11 cursor-pointer rounded-md border border-orange-300/40 px-4 text-orange-300 hover:bg-orange-300/10"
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
		content = <RoundSummary round={round} picks={mine} playlistUrl={state.playlistUrl} />;
	} else if (round && order && currentGroup !== null) {
		const group = round.groups[currentGroup];
		const positions = order.songs[currentGroup] ?? [];
		content = group ? (
			<div ref={groupArea} className="scroll-mt-24">
				<GroupProgress
					position={order.groups.indexOf(currentGroup) + 1}
					done={done}
					total={round.groups.length}
				/>
				<div className="mb-3 flex items-center justify-between gap-4">
					<p className="text-sm text-zinc-400">{group.songs.length} şarkıdan birini seç.</p>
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
						sliding && "animate-dj-out motion-reduce:animate-none",
					)}
				>
					{positions.map((position, index) => {
						const song = group.songs[position];
						if (!song) return null;
						return (
							<SongCard
								key={song.id}
								song={song}
								selected={mine[currentGroup] === song.id}
								disabled={leavingGroup !== null}
								result={leavingGroup === null ? null : resultOf(group, song.id)}
								previewOpen={preview === song.id}
								delayMs={index * 60}
								onPick={() => pick(currentGroup, song.id)}
								onTogglePreview={() => setPreview((open) => (open === song.id ? null : song.id))}
							/>
						);
					})}
				</ul>
				<p className="mt-3 text-xs text-zinc-500">
					Seçim yaparak{" "}
					<a
						href="#dj-kosullar"
						className="underline underline-offset-2 hover:text-orange-300 focus-visible:outline-2 focus-visible:outline-orange-300"
					>
						koşulları
					</a>{" "}
					kabul etmiş olursun.
				</p>
			</div>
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
				{round && <RoundHeader round={round} />}
				<div className="lg:hidden">
					<HowItWorksCompact />
				</div>
				<section aria-label="Şarkılar">{content}</section>
				<div className="mt-8 lg:hidden">
					<RecentWinners recent={state?.recent ?? []} playlistUrl={state?.playlistUrl ?? null} />
				</div>
				<DjTerms />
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
