import { createHash, createHmac, randomBytes } from "node:crypto";

// Visitors' networks (IP addresses) for rate limits, made anonymous. The address is hashed with
// a random salt that changes every UTC day and lives only in Redis, with an expiry at the end of
// that day. Once a day's salt is gone nobody, us included, can tell which address a hash came
// from: the hashes left in Redis are anonymous. A plain hash could be reversed by trying all four
// billion IPv4 addresses; a salt that no longer exists can't be tried.
//
// The server secret on top keeps Redis alone (Upstash) from reversing today's hashes while the
// salt still exists: the salt is stored there, the secret isn't.

/** The two commands the salt needs: a DjStore fits. */
export interface SaltStore {
	get(key: string): Promise<string | null>;
	/** Returns false when `nx` is set and the key already exists. */
	set(key: string, value: string, options: { nx: true; ex: number }): Promise<boolean>;
}

export const NETWORK_SALT_PREFIX = "alh:network-salt:";
/** A little past midnight, so a request that read the clock just before it still finds the salt. */
const GRACE_SECONDS = 60;

const utcDay = (now: number) => new Date(now).toISOString().slice(0, 10);

function secondsToNextUtcMidnight(now: number): number {
	const day = new Date(now);
	const midnight = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() + 1);
	return Math.ceil((midnight - now) / 1000);
}

/** Today's salt, kept in this server instance's memory so it costs Redis one read a day. */
let cached: { day: string; salt: string } | null = null;

async function dailySalt(store: SaltStore, now: number): Promise<string> {
	const day = utcDay(now);
	if (cached?.day === day) return cached.salt;
	const key = `${NETWORK_SALT_PREFIX}${day}`;
	const fresh = randomBytes(32).toString("hex");
	const ex = secondsToNextUtcMidnight(now) + GRACE_SECONDS;
	// Whoever comes first today sets it; every other server instance reads theirs.
	const salt = (await store.set(key, fresh, { nx: true, ex })) ? fresh : await store.get(key);
	// Only missing if it expired between the two commands, a minute after midnight: use ours.
	cached = { day, salt: salt ?? fresh };
	return cached.salt;
}

/** Forgets the remembered salt. For tests. */
export function resetNetworkSaltCache(): void {
	cached = null;
}

/** The visitor's address. Vercel sets these headers itself and overwrites what a client sends. */
export function clientIp(headers: { get(name: string): string | null }): string {
	return (
		headers.get("x-real-ip")?.trim() ||
		headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
		"unknown"
	);
}

/**
 * A visitor's network as an anonymous key, the same for one address all day (UTC) and unrelated
 * to it from the next day on. `purpose` keeps keys for different features apart.
 */
export async function networkHash({
	store,
	secret,
	purpose,
	ip,
	now = Date.now(),
}: {
	store: SaltStore;
	/** A server secret Redis doesn't hold; null hashes with the salt alone. */
	secret: string | null;
	purpose: string;
	ip: string;
	now?: number;
}): Promise<string> {
	const salt = await dailySalt(store, now);
	const hash = secret ? createHmac("sha256", secret) : createHash("sha256");
	return hash.update(`${purpose}:${salt}:${ip}`).digest("hex").slice(0, 32);
}
