import { createHmac, timingSafeEqual } from "node:crypto";

// Secrets for /calma-listesi-olustur: comparing them and the owner's sign-in cookie.

export const ADMIN_COOKIE = "dj_admin";
export const ADMIN_SESSION_SECONDS = 12 * 60 * 60;
/** In production a shorter owner key is refused: it could be guessed. */
export const MIN_ADMIN_TOKEN_LENGTH = 24;

/** Compares two secrets without leaking, through timing, how much of a guess was right. */
export function safeEqual(a: string, b: string): boolean {
	const left = Buffer.from(a);
	const right = Buffer.from(b);
	return left.length === right.length && timingSafeEqual(left, right);
}

const sign = (secret: string, purpose: string, value: string) =>
	createHmac("sha256", secret).update(`${purpose}:${value}`).digest("hex");

/**
 * The owner cookie's value: when it expires, signed with the owner key. Nothing is stored on
 * the server, and changing DJ_ADMIN_TOKEN signs everyone out.
 */
export function createAdminSession(adminToken: string, now: number = Date.now()): string {
	const expires = String(now + ADMIN_SESSION_SECONDS * 1000);
	return `${expires}.${sign(adminToken, "dj-admin-session", expires)}`;
}

export function isAdminSession(
	value: string | undefined,
	adminToken: string | null,
	now: number = Date.now(),
): boolean {
	if (!value || !adminToken) return false;
	const [expires, signature, ...rest] = value.split(".");
	if (!expires || !signature || rest.length > 0 || !/^\d{1,16}$/.test(expires)) return false;
	if (Number(expires) <= now) return false;
	return safeEqual(signature, sign(adminToken, "dj-admin-session", expires));
}
