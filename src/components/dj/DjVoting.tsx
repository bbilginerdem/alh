"use client";

import { ExternalLink, Send } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { type VisitorOrder, visitorOrder } from "@/lib/dj/order";
import type { DjGroupView, DjRoundView, DjState } from "@/lib/dj/types";
import { cn } from "@/lib/utils";
import { DjHero } from "./DjHero";
import { DjTerms } from "./DjTerms";
import { HowItWorks, HowItWorksCompact } from "./HowItWorks";
import { RecentWinners } from "./RecentWinners";
import { RoundSummary } from "./RoundSummary";
import { SongCard } from "./SongCard";
import { SuggestSong } from "./SuggestSong";
import { prefersReducedMotion, REVEAL_MS } from "./useReveal";
import { Vinyl } from "./Vinyl";

// Each poll costs a few Redis commands on Upstash's free tier, so the page checks for news only
// as often as it's useful: while choosing, other people's picks matter; on the summary screen or
// with no round open, nothing changes quickly. Hidden tabs don't poll at all.
const POLL_MS = 20_000;
const IDLE_POLL_MS = 60_000;
const PICKS_KEY = "dj-picks";
const SEEDS_KEY = "dj-seeds";
const KEEP_ROUNDS = 20;
/** After a pick the votes climb (REVEAL_MS), stay readable a moment, then the group slides away. */
const HOLD_MS = 2600;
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
	if (state?.round?.id !== roundId) return state;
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

const messageAction =
	"inline-flex min-h-11 items-center gap-2 rounded-full border border-orange-300/50 bg-black/50 px-4 text-sm text-orange-300 transition-colors hover:bg-orange-300 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-orange-300";

/** A turntable at rest, for when there is nothing to vote on. */
function IdleTurntable() {
	return (
		<div
			aria-hidden
			className="relative mx-auto mb-6 h-36 w-52 rounded-2xl border border-white/10 bg-linear-to-b from-zinc-800 to-zinc-950 shadow-xl shadow-black/50"
		>
			<Vinyl className="absolute top-4 left-5 size-28" label="ALH" labelClassName="text-[6px]" />
			<span className="absolute top-4 right-7 h-20 w-1 origin-top rotate-[6deg] rounded-full bg-zinc-300">
				<span className="absolute -top-1.5 -left-1.5 size-4 rounded-full bg-zinc-500 ring-2 ring-zinc-700" />
				<span className="absolute -bottom-1 -left-1 h-3.5 w-3 rounded-sm bg-orange-300" />
			</span>
			<span className="absolute right-5 bottom-4 size-2 rounded-full bg-zinc-600" />
			<span className="absolute right-9 bottom-4 size-2 rounded-full bg-zinc-600" />
		</div>
	);
}

function Message({
	title,
	children,
	art = false,
}: Readonly<{
	title: string;
	children?: React.ReactNode;
	/** Shows the resting turntable above the text. */
	art?: boolean;
}>) {
	return (
		<div className="animate-dj-in rounded-2xl border border-orange-300/20 bg-zinc-950/60 px-6 py-8 text-center shadow-lg shadow-black/40 backdrop-blur-md motion-reduce:animate-none sm:py-10">
			{art && <IdleTurntable />}
			<p className="text-xl font-semibold text-orange-300">{title}</p>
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
}: Readonly<{
	position: number;
	done: number;
	total: number;
}>) {
	return (
		<div className="mb-4">
			<div className="mb-1.5 flex justify-between text-xs text-zinc-400">
				<span>
					Grup <span className="font-semibold text-orange-300">{position}</span> / {total}
				</span>
				<span>{total - done} grup kaldı</span>
			</div>
			<progress
				aria-label="Gruplardaki ilerleme"
				max={total}
				value={done}
				className="block h-1.5 w-full appearance-none overflow-hidden rounded-full border-0 bg-white/10 [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-orange-300 [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-orange-300"
			/>
		</div>
	);
}

function LoadFailed({ onRetry }: Readonly<{ onRetry: () => void }>) {
	return (
		<Message title="Bir sorun oldu.">
			<button
				type="button"
				onClick={onRetry}
				className="min-h-11 cursor-pointer rounded-md border border-orange-300/40 px-4 text-orange-300 hover:bg-orange-300/10"
			>
				Tekrar dene
			</button>
		</Message>
	);
}

function ClosedMessage({
	suggestOpen,
	playlistUrl,
}: Readonly<{ suggestOpen: boolean; playlistUrl: string | null }>) {
	return (
		<Message title="Şu an açık oylama yok." art>
			<p>Yenisi açılınca burada görünecek.</p>
			{(suggestOpen || playlistUrl) && (
				<div className="mt-5 flex flex-wrap justify-center gap-2">
					{suggestOpen && (
						<a href="#dj-oner" className={messageAction}>
							<Send className="size-4" aria-hidden /> Bu arada bir şarkı öner
						</a>
					)}
					{playlistUrl && (
						<a
							href={playlistUrl}
							target="_blank"
							rel="noopener noreferrer"
							className={messageAction}
						>
							Çalma listesini aç <ExternalLink className="size-4" aria-hidden />
						</a>
					)}
				</div>
			)}
		</Message>
	);
}

interface GroupPickerProps {
	round: DjRoundView;
	order: VisitorOrder;
	/** The group on screen (by index). */
	currentGroup: number;
	/** How many groups this visitor has picked in. */
	done: number;
	/** This visitor's pick in the group on screen, if any. */
	picked: string | undefined;
	leavingGroup: number | null;
	sliding: boolean;
	/** The song whose preview is open. */
	preview: string | null;
	areaRef: React.RefObject<HTMLDivElement | null>;
	onPick: (songId: string) => void;
	onTogglePreview: (songId: string) => void;
}

/** One group of songs to choose from, with the progress through the round above it. */
function GroupPicker({
	round,
	order,
	currentGroup,
	done,
	picked,
	leavingGroup,
	sliding,
	preview,
	areaRef,
	onPick,
	onTogglePreview,
}: Readonly<GroupPickerProps>) {
	const group = round.groups[currentGroup];
	if (!group) return null;
	const positions = order.songs[currentGroup] ?? [];
	return (
		<div ref={areaRef} className="scroll-mt-24">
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
							selected={picked === song.id}
							disabled={leavingGroup !== null}
							result={leavingGroup === null ? null : resultOf(group, song.id)}
							previewOpen={preview === song.id}
							delayMs={index * 60}
							onPick={() => onPick(song.id)}
							onTogglePreview={() => onTogglePreview(song.id)}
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
	/** Whether "Şarkı öner" is shown. Polls say; answers to a pick don't, so it is kept apart. */
	const [suggestOpen, setSuggestOpen] = useState(false);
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
		if (next.suggestOpen !== undefined) setSuggestOpen(next.suggestOpen);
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

	/** What the songs area shows: loading, the group to pick in, the summary, or a message. */
	function renderContent(): React.ReactNode {
		if (!state) return failed ? <LoadFailed onRetry={() => void load()} /> : <Skeleton />;
		if (round) {
			if (!order) return <Skeleton />;
			if (currentGroup === null) {
				return <RoundSummary round={round} picks={mine} playlistUrl={state.playlistUrl} />;
			}
			return (
				<GroupPicker
					round={round}
					order={order}
					currentGroup={currentGroup}
					done={done}
					picked={mine[currentGroup]}
					leavingGroup={leavingGroup}
					sliding={sliding}
					preview={preview}
					areaRef={groupArea}
					onPick={(songId) => pick(currentGroup, songId)}
					onTogglePreview={(songId) => setPreview((open) => (open === songId ? null : songId))}
				/>
			);
		}
		if (state.status === "closed") {
			return <ClosedMessage suggestOpen={suggestOpen} playlistUrl={state.playlistUrl} />;
		}
		return <Message title="Oylama yakında açılıyor." art />;
	}

	return (
		<div className="mx-auto w-full max-w-6xl px-4 py-8 text-zinc-100">
			<DjHero round={round} />

			<div className="lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start lg:gap-8">
				<div>
					<div className="lg:hidden">
						<HowItWorksCompact />
					</div>
					<section aria-label="Şarkılar">{renderContent()}</section>
				</div>

				{/* One column on phones: this comes after the songs. */}
				<aside className="mt-8 space-y-6 lg:mt-0">
					<div className="hidden lg:block">
						<HowItWorks />
					</div>
					<RecentWinners recent={state?.recent ?? []} playlistUrl={state?.playlistUrl ?? null} />
					{suggestOpen && <SuggestSong />}
				</aside>
			</div>

			<DjTerms />

			<p aria-live="polite" className="sr-only">
				{announcement}
			</p>
		</div>
	);
}
