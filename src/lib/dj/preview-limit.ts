// Spotify's player gives logged-in Premium users the whole song and everyone else a 30-second
// preview. On /calma-listesi-olustur everyone gets the preview: the page watches the player through Spotify's
// official iFrame API and stops it at 30 seconds. Behaviour checked against the real player:
// `seek(0)` is ignored (any other value works), a seek right before `pause()` is dropped, and
// `playFromStart()` restarts from 0:00.

/** Everyone hears at most this much of a song (milliseconds). */
export const PREVIEW_MS = 30_000;
/** How long to wait for a restart to land before treating the player as past the limit again. */
const RESTART_GRACE_MS = 3_000;

export interface PlaybackUpdate {
	/** Milliseconds. */
	position: number;
	isPaused: boolean;
}

export interface LimitedPlayer {
	pause(): void;
	playFromStart(): void;
}

/**
 * Returns the `playback_update` handler that enforces the limit:
 * - playing past the limit → pause (and report it);
 * - pressing play again while past the limit → start over from 0:00;
 * - dragging back below the limit → just keep playing until the limit.
 */
export function createPreviewLimit(
	player: LimitedPlayer,
	onLimit: (reached: boolean) => void,
	now: () => number = Date.now,
	limitMs = PREVIEW_MS,
) {
	let mode: "playing" | "capped" | "restarting" = "playing";
	let restartedAt = 0;

	return (update: PlaybackUpdate) => {
		if (update.isPaused) return;

		if (mode === "restarting") {
			if (update.position < limitMs) {
				mode = "playing";
				onLimit(false);
				return;
			}
			// The restart hasn't landed yet; after the grace period, stop instead.
			if (now() - restartedAt < RESTART_GRACE_MS) return;
			mode = "playing";
		}

		if (update.position < limitMs) {
			if (mode === "capped") {
				mode = "playing";
				onLimit(false);
			}
			return;
		}

		if (mode === "capped") {
			player.playFromStart();
			mode = "restarting";
			restartedAt = now();
		} else {
			player.pause();
			mode = "capped";
			onLimit(true);
		}
	};
}
