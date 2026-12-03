// Each visitor sees the groups, and the songs inside each group, in their own random order:
// otherwise the last groups would get far fewer votes (people stop early) and the first song of
// each group would be picked more often. The seed is kept per round, so a reload keeps the order.

/** mulberry32: a tiny seeded PRNG. */
export function seededRandom(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function shuffled<T>(items: readonly T[], random: () => number): T[] {
	const result = [...items];
	for (let i = result.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		const swap = result[i] as T;
		result[i] = result[j] as T;
		result[j] = swap;
	}
	return result;
}

export interface VisitorOrder {
	/** Group indexes in the order this visitor sees them. */
	groups: number[];
	/** For each group (by index), its song positions in the order this visitor sees them. */
	songs: number[][];
}

export function visitorOrder(groupSizes: readonly number[], seed: number): VisitorOrder {
	const random = seededRandom(seed);
	const indexes = (length: number) => Array.from({ length }, (_, i) => i);
	return {
		groups: shuffled(indexes(groupSizes.length), random),
		songs: groupSizes.map((size) => shuffled(indexes(size), random)),
	};
}
