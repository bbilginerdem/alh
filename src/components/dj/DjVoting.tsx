"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import type { DjState } from "@/lib/dj/types";
import { HowItWorks, HowItWorksCompact } from "./HowItWorks";
import { RecentWinners } from "./RecentWinners";
import { RoundHeader } from "./RoundHeader";
import { SongCard } from "./SongCard";

const POLL_MS = 10_000;
const VOTES_KEY = "dj-votes";
const KEEP_ROUNDS = 50;

type MyVotes = Record<string, string>;

function readVotes(): MyVotes {
	try {
		const parsed: unknown = JSON.parse(localStorage.getItem(VOTES_KEY) ?? "{}");
		return parsed && typeof parsed === "object" ? (parsed as MyVotes) : {};
	} catch {
		return {};
	}
}

function saveVotes(votes: MyVotes) {
	const kept = Object.fromEntries(Object.entries(votes).slice(-KEEP_ROUNDS));
	try {
		localStorage.setItem(VOTES_KEY, JSON.stringify(kept));
	} catch {
		// Private mode or blocked storage: the vote still counts, it just isn't remembered here.
	}
}

function Message({ title, children }: { title: string; children?: React.ReactNode }) {
	return (
		<div className="rounded-lg border border-orange-300/20 bg-white/5 p-6 text-center">
			<p className="text-lg font-semibold text-orange-300">{title}</p>
			{children && <div className="mt-2 text-zinc-300">{children}</div>}
		</div>
	);
}

function Skeleton() {
	return (
		<ul aria-hidden className="space-y-3">
			{[1, 2, 3, 4, 5].map((n) => (
				<li
					key={n}
					className="h-34 animate-pulse rounded-lg bg-white/5 motion-reduce:animate-none"
				/>
			))}
		</ul>
	);
}

export function DjVoting() {
	const [state, setState] = useState<DjState | null>(null);
	const [failed, setFailed] = useState(false);
	const [votes, setVotes] = useState<MyVotes>({});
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
			const winner = next.recent[0];
			if (winner?.round === previousRound.number) {
				toast.success(`Kazanan: ${winner.title}. Listeye eklendi.`);
			}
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

	useEffect(() => {
		setVotes(readVotes());
		void load();
		const refreshIfVisible = () => {
			if (document.visibilityState === "visible") void load();
		};
		const timer = setInterval(refreshIfVisible, POLL_MS);
		document.addEventListener("visibilitychange", refreshIfVisible);
		return () => {
			clearInterval(timer);
			document.removeEventListener("visibilitychange", refreshIfVisible);
		};
	}, [load]);

	async function vote(songId: string) {
		const round = state?.round;
		if (!round || voting || votes[round.id]) return;

		const before = votes;
		const optimistic = { ...votes, [round.id]: songId };
		setVoting(true);
		setVotes(optimistic);
		setState((current) =>
			current?.round?.id === round.id
				? {
						...current,
						round: {
							...current.round,
							counts: {
								...current.round.counts,
								[songId]: (current.round.counts[songId] ?? 0) + 1,
							},
							total: current.round.total + 1,
						},
					}
				: current,
		);

		try {
			const response = await fetch("/api/dj/vote", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ roundId: round.id, songId }),
			});
			const body = (await response.json().catch(() => ({}))) as {
				state?: DjState;
				myVote?: string;
			};

			if (response.ok) {
				saveVotes(optimistic);
				setAnnouncement("Oyun kaydedildi.");
			} else if (response.status === 409) {
				const mine = { ...before, [round.id]: body.myVote ?? songId };
				setVotes(mine);
				saveVotes(mine);
				toast("Bu turda zaten oy verdin.");
			} else {
				setVotes(before);
				if (response.status === 410) toast.error("Bugünkü oylama bitti.");
				else if (response.status === 429) toast.error("Çok hızlı! Biraz bekle.");
				else toast.error("Bir sorun oldu, tekrar dene.");
			}

			if (body.state) apply(body.state);
			else void load();
		} catch {
			setVotes(before);
			toast.error("Bir sorun oldu, tekrar dene.");
			void load();
		} finally {
			setVoting(false);
		}
	}

	const round = state?.status === "open" ? state.round : null;
	// Only trust a remembered vote for a song that is actually in this round.
	const remembered = round ? votes[round.id] : undefined;
	const myVote = round?.songs.some((song) => song.id === remembered) ? remembered : undefined;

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
	} else if (round) {
		content = (
			<>
				<div className="mb-3 flex items-center justify-between gap-4">
					<p className="text-sm text-zinc-400">
						{myVote ? "Sonuçlar 21:00'e kadar değişebilir." : "Oy verince sonuçları görürsün."}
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
				<ul className="space-y-3">
					{round.songs.map((song) => (
						<SongCard
							key={song.id}
							song={song}
							count={round.counts[song.id] ?? 0}
							total={round.total}
							showResults={Boolean(myVote)}
							mine={myVote === song.id}
							disabled={voting}
							previewOpen={preview === song.id}
							onVote={() => void vote(song.id)}
							onTogglePreview={() => setPreview((open) => (open === song.id ? null : song.id))}
						/>
					))}
				</ul>
			</>
		);
	} else if (state.status === "closed") {
		content = <Message title="Bugünkü oylama bitti.">Yarın 00:00'da yeniden açılıyor.</Message>;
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
