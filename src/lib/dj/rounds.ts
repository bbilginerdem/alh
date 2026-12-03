import { drawSongs, pickWinner } from "./draw";
import type { DjStore } from "./store";
import { nextDeadline } from "./time";
import type { DjSong, DjState, DjWinner } from "./types";

// Spotify asks apps not to keep its metadata indefinitely: keep only the winners the page shows.
const HISTORY_SIZE = 10;
/** Votes and voter ids of a closed round are deleted after this. */
const CLOSED_ROUND_TTL_SECONDS = 7 * 24 * 60 * 60;
const RECENT_SIZE = 10;

export const DJ_KEYS = {
	current: "dj:round:current",
	seq: "dj:round:seq",
	last: "dj:round:last",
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

	/** Ends a round at its 21:00 deadline and queues the winner for Spotify. */
	async function closeRound(round: Round): Promise<void> {
		// Exactly one caller closes a round, even when several requests notice the deadline at once.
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
			};
			await store.lpush(DJ_KEYS.history, JSON.stringify(entry));
			await store.ltrim(DJ_KEYS.history, 0, HISTORY_SIZE - 1);
		}

		if ((await store.get(DJ_KEYS.current)) === round.id) await store.del(DJ_KEYS.current);
	}

	/** Draws 5 songs and opens a round that ends at the next 21:00. Only the owner starts rounds. */
	async function openRound(): Promise<StartResult> {
		const at = now();
		if (!(await store.set(DJ_KEYS.openLock, "1", { nx: true, ex: 15 }))) {
			return { started: false, reason: "busy" };
		}

		try {
			if (await store.get(DJ_KEYS.current)) return { started: false, reason: "already-open" };
			const lastId = await store.get(DJ_KEYS.last);
			const previous = lastId ? await loadRound(lastId) : null;
			const exclude = new Set([
				...(await store.smembers(DJ_KEYS.played)),
				...(previous?.songs.map((song) => song.id) ?? []),
			]);
			const pool = await deps.loadPool();
			const songs = drawSongs(pool, exclude, deps.random);
			if (songs.length < 2) return { started: false, reason: "no-songs", poolSize: pool.length };

			const number = await store.incr(DJ_KEYS.seq);
			// The number is for display; the id is unique even if the counter is ever reset, so a
			// browser's remembered vote never carries over to a different round.
			const id = `${number}-${at.getTime().toString(36)}`;
			await store.hset(DJ_KEYS.round(id), {
				number: String(number),
				songs: JSON.stringify(songs),
				status: "open",
				openedAt: String(at.getTime()),
				deadline: String(nextDeadline(at).getTime()),
			});
			await store.set(DJ_KEYS.current, id);
			await store.set(DJ_KEYS.last, id);
			return { started: true, poolSize: pool.length };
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

	/** Closes a round past its 21:00 deadline and flushes Spotify adds. Never opens a round. */
	async function settle(): Promise<void> {
		const currentId = await store.get(DJ_KEYS.current);
		const round = currentId ? await loadRound(currentId) : null;
		if (round?.status === "open" && now().getTime() >= round.deadline) {
			await closeRound(round);
		} else if (currentId && round?.status !== "open") {
			// A closed round, or one whose data is gone: never let it block the next start.
			await store.del(DJ_KEYS.current);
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
				round: {
					id: round.id,
					number: round.number,
					songs: round.songs,
					counts,
					total,
					deadline: new Date(round.deadline).toISOString(),
				},
			};
		}

		return { ...base, status: "closed", round: null };
	}

	return {
		async getState(): Promise<DjState> {
			await settle();
			return readState();
		},

		async vote(voterId: string, roundId: string, songId: string): Promise<VoteResult> {
			const round = await currentRound();
			if (round?.status === "open" && now().getTime() >= round.deadline) {
				await closeRound(round);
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

			// Tickets number the votes in order, so a tie goes to the song that got there first.
			const ticket = await store.incr(DJ_KEYS.tickets(round.id));
			const count = await store.hincrby(DJ_KEYS.votes(round.id), songId, 1);
			await store.hset(DJ_KEYS.reached(round.id), { [`${songId}:${count}`]: String(ticket) });
			return { ok: true, state: await readState() };
		},

		/** Owner tool (/api/dj/admin): opens a round with 5 new songs, ending at the next 21:00. */
		async startRound(): Promise<StartResult & { state: DjState }> {
			await settle();
			const result = await openRound();
			return { ...result, state: await readState() };
		},

		/**
		 * Owner tool (/api/dj/admin): ends the open round now, as if it were 21:00, and sends the
		 * winner to Spotify. No new round opens until the owner starts one.
		 */
		async closeNow(): Promise<CloseNowResult> {
			const round = await currentRound();
			if (round?.status !== "open") return { closed: null, state: await readState() };

			await closeRound(round);
			const winnerId = (await store.hgetall(DJ_KEYS.round(round.id))).winnerId;
			const winner = round.songs.find((song) => song.id === winnerId) ?? null;

			let spotifyError: string | null = null;
			try {
				await flushPending();
			} catch (error) {
				spotifyError = error instanceof Error ? error.message : String(error);
			}
			const added =
				Boolean(winner?.spotifyId) &&
				spotifyError === null &&
				(await store.llen(DJ_KEYS.pending)) === 0;

			await settle();
			return { closed: round.number, winner, added, spotifyError, state: await readState() };
		},
	};
}

export type StartResult =
	| { started: true; poolSize: number }
	| { started: false; reason: "already-open" | "busy" }
	| { started: false; reason: "no-songs"; poolSize: number };

export type CloseNowResult =
	| { closed: null; state: DjState }
	| {
			closed: number;
			winner: DjSong | null;
			/** The winner is now on the Spotify playlist. */
			added: boolean;
			spotifyError: string | null;
			state: DjState;
	  };

export type Dj = ReturnType<typeof createDj>;
