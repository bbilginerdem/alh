import { describe, expect, it } from "vitest";
import { deadlineFor, nextDeadline } from "./time";

const utc = (iso: string) => new Date(iso);

describe("Ankara voting hours", () => {
	it("closes at 21:00 Ankara, which is 18:00 UTC", () => {
		expect(deadlineFor(utc("2026-12-02T09:00:00Z")).toISOString()).toBe("2026-12-02T18:00:00.000Z");
	});

	it("uses the Ankara calendar day after UTC midnight's Ankara rollover", () => {
		// 22:30 UTC on Dec 2 is 01:30 on Dec 3 in Ankara.
		expect(deadlineFor(utc("2026-12-02T22:30:00Z")).toISOString()).toBe("2026-12-03T18:00:00.000Z");
	});

	it("a round started before 21:00 ends today, one started after ends tomorrow", () => {
		expect(nextDeadline(utc("2026-12-02T17:59:59Z")).toISOString()).toBe(
			"2026-12-02T18:00:00.000Z",
		);
		expect(nextDeadline(utc("2026-12-02T18:00:00Z")).toISOString()).toBe(
			"2026-12-03T18:00:00.000Z",
		);
		expect(nextDeadline(utc("2026-12-31T19:30:00Z")).toISOString()).toBe(
			"2027-01-01T18:00:00.000Z",
		);
	});
});
