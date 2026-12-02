import { drawSongs, pickWinner } from "./draw";
import type { DjStore } from "./store";
import { deadlineFor, isVotingOpen, nextOpening } from "./time";
import type { ClosedBy, DjSong, DjState, DjWinner } from "./types";

/** A round closes as soon as this many votes are in. */
export const VOTES_TO_CLOSE = 20;
const HISTORY_SIZE = 50;
/** Votes and voter ids of a closed round are deleted after this. */
const CLOSED_ROUND_TTL_SECONDS = 7 * 24 * 60 * 60;
const RECENT_SIZE = 10;

export const DJ_KEYS = {
	current: "dj:round:current",
	seq: "dj:round:seq",
	openLock: "dj:round:open-lock",
	round: (id: string) => `dj:round:${id}`,
	tickets: (id: string) => `dj:round:${id}:tickets`,
	votes: (id: string) => `dj:round:${id}:votes`,
	reached: (id: string) => `dj:round:${id}:reached`,
	voters: (id: string) => `dj:round:${id}:voters`,
	closing: (id: string) => `dj:round:${id}:closing`,
	played: "dj:played",
	pending: "dj:pending",
	pendingLock: "dj:pending:lock",
	history: "dj:history",
} as const;

interface Round {
	id: string;
	number: number;
	songs: DjSong[];
	status: "open" | "closed";
	deadline: number;
}

export interface DjDeps {
	store: DjStore;
	/** The songs rounds are drawn from. */
	loadPool: () => Promise<DjSong[]>;
	/** Appends winners to the Spotify playlist. Omitted in demo mode. */
	addTracks?: (spotifyIds: string[]) => Promise<void>;
	playlistUrl?: string | null;
	now?: () => Date;
	random?: () => number;
	onError?: (error: unknown) => void;
}

export type VoteResult =
	| { ok: true; state: DjState }
	| {
			ok: false;
			reason: "already-voted" | "closed" | "invalid";
			myVote?: string;
			state: DjState;
	  };

export function createDj(deps: DjDeps) {
	const { store } = deps;
	const now = () => deps.now?.() ?? new Date();
	const reportError =
		deps.onError ??
		// biome-ignore lint/suspicious/noConsole: server-side log for failed Spotify calls
		((error: unknown) => console.error("[dj]", error));

	async function loadRound(id: string): Promise<Round | null> {
		const hash = await store.hgetall(DJ_KEYS.round(id));
		if (!hash.number) return null;
		return {
			id,
			number: Number(hash.number),
			songs: JSON.parse(hash.songs ?? "[]") as DjSong[],
			status: hash.status === "closed" ? "closed" : "open",
			deadline: Number(hash.deadline),
		};
	}

	async function currentRound(): Promise<Round | null> {
		const id = await store.get(DJ_KEYS.current);
		return id ? loadRound(id) : null;
	}

	async function closeRound(round: Round, closedBy: ClosedBy): Promise<void> {
		// Exactly one caller closes a round, even when the 20th vote and the deadline collide.
		if (!(await store.set(DJ_KEYS.closing(round.id), "1", { nx: true }))) return;

		const [votes, reached] = await Promise.all([
			store.hgetall(DJ_KEYS.votes(round.id)),
			store.hgetall(DJ_KEYS.reached(round.id)),
		]);
		const winnerId = pickWinner(
			round.songs.map((song) => song.id),
			votes,
			reached,
		);
		const winner = round.songs.find((song) => song.id === winnerId);

		await store.hset(DJ_KEYS.round(round.id), {
			status: "closed",
			closedAt: String(now().getTime()),
			closedBy,
			winnerId: winnerId ?? "",
		});
		await Promise.all(
			[
				DJ_KEYS.round,
				DJ_KEYS.tickets,
				DJ_KEYS.votes,
				DJ_KEYS.reached,
				DJ_KEYS.voters,
				DJ_KEYS.closing,
			].map((key) => store.expire(key(round.id), CLOSED_ROUND_TTL_SECONDS)),
		);

		if (winner) {
			await store.sadd(DJ_KEYS.played, winner.id);
			if (winner.spotifyId) await store.rpush(DJ_KEYS.pending, winner.spotifyId);
			const entry: DjWinner = {
				round: round.number,
				title: winner.title,
				artist: winner.artist,
				closedBy,
			};
			await store.lpush(DJ_KEYS.history, JSON.stringify(entry));
			await store.ltrim(DJ_KEYS.history, 0, HISTORY_SIZE - 1);
		}

		if ((await store.get(DJ_KEYS.current)) === round.id) await store.del(DJ_KEYS.current);
	}

	async function openRound(): Promise<void> {
		const at = now();
		if (!isVotingOpen(at)) return;
		if (!(await store.set(DJ_KEYS.openLock, "1", { nx: true, ex: 15 }))) return;

		try {
			if (await store.get(DJ_KEYS.current)) return;
			const lastId = await store.get(DJ_KEYS.seq);
			const previous = lastId ? await loadRound(lastId) : null;
			const exclude = new Set([
				...(await store.smembers(DJ_KEYS.played)),
				...(previous?.songs.map((song) => song.id) ?? []),
			]);
			const songs = drawSongs(await deps.loadPool(), exclude, deps.random);
			if (songs.length < 2) return;

			const id = String(await store.incr(DJ_KEYS.seq));
			await store.hset(DJ_KEYS.round(id), {
				number: id,
				songs: JSON.stringify(songs),
				status: "open",
				openedAt: String(at.getTime()),
				deadline: String(deadlineFor(at).getTime()),
			});
			await store.set(DJ_KEYS.current, id);
		} finally {
			await store.del(DJ_KEYS.openLock);
		}
	}

	/** Sends waiting winners to Spotify, oldest first. Failures stay queued for the next try. */
	async function flushPending(): Promise<void> {
		if (!deps.addTracks) return;
		if ((await store.llen(DJ_KEYS.pending)) === 0) return;
		if (!(await store.set(DJ_KEYS.pendingLock, "1", { nx: true, ex: 30 }))) return;

		try {
			const ids = await store.lrange(DJ_KEYS.pending, 0, -1);
			if (ids.length === 0) return;
			await deps.addTracks(ids);
			await store.ltrim(DJ_KEYS.pending, ids.length, -1);
		} finally {
			await store.del(DJ_KEYS.pendingLock);
		}
	}

	/** Closes a round past its deadline, opens the next one if voting is open, flushes Spotify adds. */
	async function settle(): Promise<void> {
		let round = await currentRound();
		if (round?.status === "open" && now().getTime() >= round.deadline) {
			await closeRound(round, "deadline");
			round = null;
		} else if (round?.status === "closed") {
			await store.del(DJ_KEYS.current);
			round = null;
		}

		if (!round) {
			try {
				await openRound();
			} catch (error) {
				reportError(error);
			}
		}

		try {
			await flushPending();
		} catch (error) {
			reportError(error);
		}
	}

	async function readState(): Promise<DjState> {
		const at = now();
		const [round, history] = await Promise.all([
			currentRound(),
			store.lrange(DJ_KEYS.history, 0, RECENT_SIZE - 1),
		]);
		const base = {
			recent: history.map((entry) => JSON.parse(entry) as DjWinner),
			playlistUrl: deps.playlistUrl ?? null,
			serverTime: at.toISOString(),
		};

		if (round?.status === "open") {
			const votes = await store.hgetall(DJ_KEYS.votes(round.id));
			const counts = Object.fromEntries(
				round.songs.map((song) => [song.id, Number(votes[song.id] ?? 0)]),
			);
			const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
			return {
				...base,
				status: "open",
				reopensAt: null,
				round: {
					id: round.id,
					number: round.number,
					songs: round.songs,
					counts,
					total: Math.min(total, VOTES_TO_CLOSE),
					target: VOTES_TO_CLOSE,
					deadline: new Date(round.deadline).toISOString(),
				},
			};
		}

		if (!isVotingOpen(at)) {
			return { ...base, status: "closed", round: null, reopensAt: nextOpening(at).toISOString() };
		}
		return { ...base, status: "not-ready", round: null, reopensAt: null };
	}

	return {
		async getState(): Promise<DjState> {
			await settle();
			return readState();
		},

		async vote(voterId: string, roundId: string, songId: string): Promise<VoteResult> {
			const round = await currentRound();
			if (round?.status === "open" && now().getTime() >= round.deadline) {
				await closeRound(round, "deadline");
				await settle();
				return { ok: false, reason: "closed", state: await readState() };
			}
			if (!round || round.id !== roundId || round.status !== "open") {
				return { ok: false, reason: "closed", state: await readState() };
			}
			if (!round.songs.some((song) => song.id === songId)) {
				return { ok: false, reason: "invalid", state: await readState() };
			}

			const voters = DJ_KEYS.voters(round.id);
			if (!(await store.hsetnx(voters, voterId, songId))) {
				const myVote = (await store.hgetall(voters))[voterId];
				return { ok: false, reason: "already-voted", myVote, state: await readState() };
			}

			// Tickets make the 20-vote cap exact: the 21st concurrent vote is turned away.
			const ticket = await store.incr(DJ_KEYS.tickets(round.id));
			if (ticket > VOTES_TO_CLOSE) {
				await store.hdel(voters, voterId);
				return { ok: false, reason: "closed", state: await readState() };
			}

			const count = await store.hincrby(DJ_KEYS.votes(round.id), songId, 1);
			await store.hset(DJ_KEYS.reached(round.id), { [`${songId}:${count}`]: String(ticket) });

			if (ticket === VOTES_TO_CLOSE) {
				await closeRound(round, "votes");
				await settle();
			}
			return { ok: true, state: await readState() };
		},
	};
}

export type Dj = ReturnType<typeof createDj>;
