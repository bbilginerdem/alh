// Abuse guards for /calma-listesi-olustur. Everything runs on free tiers (Upstash: 500K commands a month), so the
// cheapest possible checks come before anything that touches Redis.

/**
 * Serves one value to everyone for `ttlMs` and makes concurrent callers share a single load.
 * The round state is identical for all visitors, so a flood of cache-busting requests
 * (`?x=1`, `?x=2`, …, which skip Vercel's CDN cache) is answered from memory instead of Redis.
 */
export function createSharedCache<T>(
	load: () => Promise<T>,
	ttlMs: number,
	now: () => number = Date.now,
) {
	let value: { data: T; expiresAt: number } | null = null;
	let inFlight: Promise<T> | null = null;

	return {
		get(): Promise<T> {
			if (value && value.expiresAt > now()) return Promise.resolve(value.data);
			inFlight ??= load()
				.then((data) => {
					value = { data, expiresAt: now() + ttlMs };
					return data;
				})
				.finally(() => {
					inFlight = null;
				});
			return inFlight;
		},
		/** After a change (a pick, a start), the next read goes to Redis. */
		clear() {
			value = null;
		},
	};
}

/**
 * True when another website's page made the visitor's browser send this request (e.g. to stuff
 * votes from its own visitors). Browsers send Sec-Fetch-Site and Origin on POSTs; requests
 * without them (old browsers, scripts) are left to the rate limits.
 *
 * The site's own address is the request's Host header (which pages can't set); `host` is only
 * the fallback for a request without one.
 */
export function isCrossSite(headers: Headers, host: string): boolean {
	const site = headers.get("sec-fetch-site");
	if (site && site !== "same-origin" && site !== "none") return true;
	const origin = headers.get("origin");
	// A page whose referrer policy hides its address sends "Origin: null" with its own form
	// posts. The browser's Sec-Fetch-Site, which pages can't set, has vouched for those.
	if (!origin || (origin === "null" && site === "same-origin")) return false;
	try {
		return new URL(origin).host !== (headers.get("host") ?? host);
	} catch {
		return true;
	}
}

/** Picks are JSON. A plain-text "simple" request (which skips CORS checks) is turned away. */
export function isJsonRequest(headers: Headers): boolean {
	return (headers.get("content-type") ?? "").toLowerCase().includes("application/json");
}
