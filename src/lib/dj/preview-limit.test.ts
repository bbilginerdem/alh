import { describe, expect, it, vi } from "vitest";
import { createPreviewLimit, PREVIEW_MS } from "./preview-limit";

function setup() {
	let now = 0;
	const player = { pause: vi.fn(), playFromStart: vi.fn() };
	const onLimit = vi.fn();
	const update = createPreviewLimit(player, onLimit, () => now);
	return {
		player,
		onLimit,
		update,
		tick: (ms: number) => {
			now += ms;
		},
	};
}

describe("createPreviewLimit", () => {
	it("lets the first 30 seconds play", () => {
		const { player, update } = setup();
		for (let ms = 0; ms < PREVIEW_MS; ms += 1000) update({ position: ms, isPaused: false });
		expect(player.pause).not.toHaveBeenCalled();
	});

	it("pauses at 30 seconds, even for a full-length (Premium) track", () => {
		const { player, onLimit, update } = setup();
		update({ position: 29_500, isPaused: false });
		update({ position: 30_400, isPaused: false });
		expect(player.pause).toHaveBeenCalledTimes(1);
		expect(onLimit).toHaveBeenLastCalledWith(true);
		// Paused updates don't count as playing.
		update({ position: 30_410, isPaused: true });
		expect(player.pause).toHaveBeenCalledTimes(1);
	});

	it("starts over from 0:00 when play is pressed again past the limit", () => {
		const { player, onLimit, update, tick } = setup();
		update({ position: 30_400, isPaused: false });
		update({ position: 30_410, isPaused: true });

		update({ position: 30_500, isPaused: false });
		expect(player.playFromStart).toHaveBeenCalledTimes(1);

		// The restart lands a moment later; the stale update in between is ignored.
		tick(500);
		update({ position: 31_000, isPaused: false });
		update({ position: 300, isPaused: false });
		expect(player.pause).toHaveBeenCalledTimes(1);
		expect(onLimit).toHaveBeenLastCalledWith(false);

		// And the new listen stops at 30 seconds again.
		update({ position: 30_200, isPaused: false });
		expect(player.pause).toHaveBeenCalledTimes(2);
	});

	it("pauses again if a restart never lands", () => {
		const { player, update, tick } = setup();
		update({ position: 30_400, isPaused: false });
		update({ position: 30_500, isPaused: false });
		expect(player.playFromStart).toHaveBeenCalledTimes(1);

		tick(3_500);
		update({ position: 34_000, isPaused: false });
		expect(player.pause).toHaveBeenCalledTimes(2);
	});

	it("dragging back below the limit just plays on until the limit", () => {
		const { player, onLimit, update } = setup();
		update({ position: 30_400, isPaused: false });
		update({ position: 12_000, isPaused: false });
		expect(onLimit).toHaveBeenLastCalledWith(false);
		expect(player.playFromStart).not.toHaveBeenCalled();
		update({ position: 30_100, isPaused: false });
		expect(player.pause).toHaveBeenCalledTimes(2);
	});
});
