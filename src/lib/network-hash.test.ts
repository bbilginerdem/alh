import { beforeEach, describe, expect, it } from "vitest";
import { createMemoryStore } from "./dj/store";
import { clientIp, NETWORK_SALT_PREFIX, networkHash, resetNetworkSaltCache } from "./network-hash";

const SECRET = "0123456789abcdef0123456789abcdef";
const NOON = Date.parse("2026-12-12T12:00:00Z");
const NEXT_NOON = Date.parse("2026-12-13T12:00:00Z");

function setup() {
	let at = NOON;
	const store = createMemoryStore(() => at);
	const hash = (ip: string, options: { secret?: string | null; purpose?: string } = {}) =>
		networkHash({
			store,
			secret: options.secret === undefined ? SECRET : options.secret,
			purpose: options.purpose ?? "test",
			ip,
			now: at,
		});
	return {
		store,
		hash,
		setTime(next: number) {
			at = next;
		},
	};
}

describe("networkHash", () => {
	beforeEach(() => resetNetworkSaltCache());

	it("is the same for one address all day and differs between addresses", async () => {
		const { hash } = setup();
		const first = await hash("203.0.113.7");
		expect(await hash("203.0.113.7")).toBe(first);
		expect(await hash("203.0.113.8")).not.toBe(first);
		expect(first).toMatch(/^[0-9a-f]{32}$/);
	});

	it("depends on the secret and the purpose", async () => {
		const { hash } = setup();
		const first = await hash("203.0.113.7");
		expect(await hash("203.0.113.7", { secret: "another-secret" })).not.toBe(first);
		expect(await hash("203.0.113.7", { secret: null })).not.toBe(first);
		expect(await hash("203.0.113.7", { purpose: "other" })).not.toBe(first);
	});

	it("changes the next day, and the old salt is gone from the store", async () => {
		const { hash, store, setTime } = setup();
		const today = await hash("203.0.113.7");
		expect(await store.get(`${NETWORK_SALT_PREFIX}2026-12-12`)).toMatch(/^[0-9a-f]{64}$/);

		setTime(NEXT_NOON);
		expect(await hash("203.0.113.7")).not.toBe(today);
		expect(await store.get(`${NETWORK_SALT_PREFIX}2026-12-12`)).toBeNull();
	});

	it("shares one salt between server instances", async () => {
		const { hash, store } = setup();
		const first = await hash("203.0.113.7");
		// Another instance: same store, nothing remembered.
		resetNetworkSaltCache();
		expect(
			await networkHash({ store, secret: SECRET, purpose: "test", ip: "203.0.113.7", now: NOON }),
		).toBe(first);
	});
});

describe("clientIp", () => {
	it("prefers x-real-ip, then the first x-forwarded-for address", () => {
		expect(clientIp(new Headers({ "x-real-ip": "1.1.1.1", "x-forwarded-for": "2.2.2.2" }))).toBe(
			"1.1.1.1",
		);
		expect(clientIp(new Headers({ "x-forwarded-for": " 2.2.2.2 , 3.3.3.3" }))).toBe("2.2.2.2");
		expect(clientIp(new Headers())).toBe("unknown");
	});
});
