import { describe, expect, it } from "vitest";
import { seededRandom, visitorOrder } from "./order";

const sorted = (values: number[]) => [...values].sort((a, b) => a - b);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

describe("visitorOrder", () => {
	it("shuffles groups and the songs inside each group", () => {
		const order = visitorOrder([4, 4, 4, 2], 12345);
		expect(sorted(order.groups)).toEqual(range(4));
		expect(order.songs.map((songs) => sorted(songs))).toEqual([
			range(4),
			range(4),
			range(4),
			range(2),
		]);
	});

	it("gives the same order for the same seed, so a reload doesn't reshuffle", () => {
		const sizes = Array.from({ length: 20 }, () => 4);
		expect(visitorOrder(sizes, 42)).toEqual(visitorOrder(sizes, 42));
	});

	it("gives different visitors different orders", () => {
		const sizes = Array.from({ length: 20 }, () => 4);
		const firsts = new Set(range(50).map((seed) => visitorOrder(sizes, seed + 1).groups[0]));
		expect(firsts.size).toBeGreaterThan(5);
	});

	it("produces numbers in [0, 1)", () => {
		const random = seededRandom(7);
		for (let i = 0; i < 1000; i++) {
			const value = random();
			expect(value).toBeGreaterThanOrEqual(0);
			expect(value).toBeLessThan(1);
		}
	});
});
