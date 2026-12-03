import { describe, expect, it, vi } from "vitest";
import { createSharedCache, isCrossSite, isJsonRequest } from "./guard";

describe("createSharedCache", () => {
	it("loads once for any number of callers within the TTL, then refreshes", async () => {
		let now = 0;
		const load = vi.fn(async () => now);
		const cache = createSharedCache(load, 5_000, () => now);

		const first = await Promise.all(Array.from({ length: 50 }, () => cache.get()));
		expect(load).toHaveBeenCalledTimes(1);
		expect(new Set(first)).toEqual(new Set([0]));

		now = 4_999;
		await cache.get();
		expect(load).toHaveBeenCalledTimes(1);

		now = 5_000;
		expect(await cache.get()).toBe(5_000);
		expect(load).toHaveBeenCalledTimes(2);
	});

	it("retries after a failed load and can be cleared", async () => {
		const load = vi.fn().mockRejectedValueOnce(new Error("Redis down")).mockResolvedValue("ok");
		const cache = createSharedCache(load, 5_000, () => 0);

		await expect(cache.get()).rejects.toThrow("Redis down");
		expect(await cache.get()).toBe("ok");
		cache.clear();
		await cache.get();
		expect(load).toHaveBeenCalledTimes(3);
	});
});

describe("isCrossSite", () => {
	const host = "www.ankaralindyhop.org";
	const headers = (values: Record<string, string>) => new Headers(values);

	it("accepts the site's own page and header-less clients", () => {
		expect(isCrossSite(headers({ "sec-fetch-site": "same-origin" }), host)).toBe(false);
		expect(isCrossSite(headers({ origin: "https://www.ankaralindyhop.org" }), host)).toBe(false);
		expect(isCrossSite(headers({}), host)).toBe(false);
	});

	it("turns away requests another website made the browser send", () => {
		expect(isCrossSite(headers({ "sec-fetch-site": "cross-site" }), host)).toBe(true);
		expect(isCrossSite(headers({ "sec-fetch-site": "same-site" }), host)).toBe(true);
		expect(isCrossSite(headers({ origin: "https://evil.example" }), host)).toBe(true);
		expect(isCrossSite(headers({ origin: "null" }), host)).toBe(true);
	});
});

describe("isJsonRequest", () => {
	it("accepts JSON and refuses plain-text simple requests", () => {
		expect(isJsonRequest(new Headers({ "content-type": "application/json" }))).toBe(true);
		expect(isJsonRequest(new Headers({ "content-type": "text/plain;charset=UTF-8" }))).toBe(false);
		expect(isJsonRequest(new Headers())).toBe(false);
	});
});
