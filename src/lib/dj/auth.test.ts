import { describe, expect, it } from "vitest";
import { ADMIN_SESSION_SECONDS, createAdminSession, isAdminSession, safeEqual } from "./auth";

const KEY = "0123456789abcdef0123456789abcdef";
const NOW = 1_800_000_000_000;

describe("safeEqual", () => {
	it("matches only the same secret", () => {
		expect(safeEqual(KEY, KEY)).toBe(true);
		expect(safeEqual(KEY, `${KEY}x`)).toBe(false);
		expect(safeEqual(KEY, KEY.replace("0", "1"))).toBe(false);
		expect(safeEqual("", KEY)).toBe(false);
	});
});

describe("owner session", () => {
	it("accepts a session it issued, until it expires", () => {
		const session = createAdminSession(KEY, NOW);
		expect(isAdminSession(session, KEY, NOW + 1000)).toBe(true);
		expect(isAdminSession(session, KEY, NOW + ADMIN_SESSION_SECONDS * 1000 - 1)).toBe(true);
		expect(isAdminSession(session, KEY, NOW + ADMIN_SESSION_SECONDS * 1000)).toBe(false);
	});

	it("never contains the owner key", () => {
		expect(createAdminSession(KEY, NOW)).not.toContain(KEY);
	});

	it("refuses a session signed with another key (e.g. after the key was changed)", () => {
		const session = createAdminSession(KEY, NOW);
		expect(isAdminSession(session, `${KEY}2`, NOW)).toBe(false);
	});

	it("refuses a session whose expiry was pushed back", () => {
		const [expires, signature] = createAdminSession(KEY, NOW).split(".");
		const later = String(Number(expires) + 86_400_000);
		expect(isAdminSession(`${later}.${signature}`, KEY, NOW)).toBe(false);
	});

	it("refuses junk and missing values", () => {
		for (const value of [undefined, "", "abc", "1.2.3", `${NOW + 5000}.`, `.${"a".repeat(64)}`]) {
			expect(isAdminSession(value, KEY, NOW)).toBe(false);
		}
		expect(isAdminSession(createAdminSession(KEY, NOW), null, NOW)).toBe(false);
	});
});
