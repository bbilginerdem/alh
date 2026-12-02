import { describe, expect, it } from "vitest";
import { deadlineFor, isVotingOpen, nextOpening } from "./time";

const utc = (iso: string) => new Date(iso);

describe("Ankara voting hours", () => {
	it("closes at 20:00 Ankara, which is 17:00 UTC", () => {
		expect(deadlineFor(utc("2026-12-02T09:00:00Z")).toISOString()).toBe("2026-12-02T17:00:00.000Z");
	});

	it("uses the Ankara calendar day after UTC midnight's Ankara rollover", () => {
		// 22:30 UTC on Dec 2 is 01:30 on Dec 3 in Ankara.
		expect(deadlineFor(utc("2026-12-02T22:30:00Z")).toISOString()).toBe("2026-12-03T17:00:00.000Z");
	});

	it("is open from 00:00 to 20:00 Ankara time", () => {
		expect(isVotingOpen(utc("2026-12-02T16:59:59Z"))).toBe(true);
		expect(isVotingOpen(utc("2026-12-02T17:00:00Z"))).toBe(false);
		expect(isVotingOpen(utc("2026-12-02T20:59:59Z"))).toBe(false);
		expect(isVotingOpen(utc("2026-12-02T21:00:00Z"))).toBe(true);
	});

	it("reopens at the next Ankara midnight, across month and year ends", () => {
		expect(nextOpening(utc("2026-12-02T18:00:00Z")).toISOString()).toBe("2026-12-02T21:00:00.000Z");
		expect(nextOpening(utc("2026-12-31T18:00:00Z")).toISOString()).toBe("2026-12-31T21:00:00.000Z");
	});
});
