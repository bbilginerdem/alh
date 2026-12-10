import { useEffect, useState } from "react";

/** How long the vote counts take to climb from 0 after a pick. */
export const REVEAL_MS = 1500;

export const prefersReducedMotion = () =>
	typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Slow start, slow finish. */
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** 0 → 1 over REVEAL_MS once `active`; 0 while it isn't. Straight to 1 with reduced motion. */
export function useReveal(active: boolean): number {
	const [progress, setProgress] = useState(0);

	useEffect(() => {
		if (!active) return;
		if (prefersReducedMotion()) {
			setProgress(1);
			return () => setProgress(0);
		}
		const start = performance.now();
		let frame = requestAnimationFrame(function step(now) {
			const t = Math.min(1, Math.max(0, (now - start) / REVEAL_MS));
			setProgress(ease(t));
			if (t < 1) frame = requestAnimationFrame(step);
		});
		return () => {
			cancelAnimationFrame(frame);
			setProgress(0);
		};
	}, [active]);

	return active ? progress : 0;
}
