import { randomUUID } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { networkKey } from "@/lib/dj/auth";
import { djConfig } from "@/lib/dj/config";
import { isCrossSite, isJsonRequest } from "@/lib/dj/guard";
import { getDj, notReadyState, sharedState, VOTER_COOKIE } from "@/lib/dj/server";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
	roundId: z.string().min(1).max(32),
	group: z.number().int().min(0).max(99),
	songId: z.string().min(1).max(64),
});

const STATUS = { "already-voted": 409, closed: 410, invalid: 400, "network-limit": 429 } as const;
/** A pick is about 80 bytes of JSON; nothing bigger is read. */
const MAX_BODY_BYTES = 512;
const NO_STORE = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let limiters: { burst: Ratelimit; daily: Ratelimit } | null = null;

/**
 * Per IP, not per round: a visitor makes up to 20 picks, and a few people can share one Wi-Fi
 * address. The daily cap keeps a single abuser (who can clear cookies and pick again) from
 * using up Upstash's free 500K commands: at most ~4,000 commands a day per IP.
 */
function getLimiters() {
	const config = djConfig();
	if (config.demo || !config.upstash) return null;
	if (!limiters) {
		const redis = new Redis(config.upstash);
		limiters = {
			burst: new Ratelimit({
				redis,
				limiter: Ratelimit.slidingWindow(60, "10 m"),
				prefix: "alh:dj-vote",
			}),
			daily: new Ratelimit({
				redis,
				limiter: Ratelimit.fixedWindow(400, "1 d"),
				prefix: "alh:dj-vote-day",
			}),
		};
	}
	return limiters;
}

/**
 * The visitor's network as a keyed hash (the address itself is never stored). Vercel sets these
 * headers itself and overwrites anything a client sends, so they can't be faked to dodge limits.
 */
function clientKey(request: NextRequest): string {
	const ip =
		request.headers.get("x-real-ip")?.trim() ||
		request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
		"unknown";
	return networkKey(ip, djConfig().adminToken);
}

const refuse = (reason: string, status: number) =>
	NextResponse.json({ ok: false, reason }, { status, headers: NO_STORE });

export async function POST(request: NextRequest) {
	// Cheap checks first: none of these touch Redis.
	if (isCrossSite(request.headers, request.nextUrl.host)) return refuse("forbidden", 403);
	if (!isJsonRequest(request.headers)) return refuse("unsupported", 415);
	if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
		return refuse("too-large", 413);
	}

	const dj = getDj();
	if (!dj) {
		return NextResponse.json(
			{ ok: false, reason: "not-ready", state: notReadyState() },
			{ status: 503, headers: NO_STORE },
		);
	}

	const raw = await request.text().catch(() => "");
	if (raw.length > MAX_BODY_BYTES) return refuse("too-large", 413);
	let json: unknown = null;
	try {
		json = JSON.parse(raw);
	} catch {
		// Not JSON: refused below.
	}
	const parsed = bodySchema.safeParse(json);
	if (!parsed.success) return refuse("invalid", 400);

	try {
		const key = clientKey(request);
		const limits = getLimiters();
		if (limits) {
			if (!(await limits.burst.limit(key)).success || !(await limits.daily.limit(key)).success) {
				return refuse("rate-limited", 429);
			}
		}

		const existing = request.cookies.get(VOTER_COOKIE)?.value;
		const voterId = existing && UUID.test(existing) ? existing : randomUUID();
		const { roundId, group, songId } = parsed.data;
		const result = await dj.vote(voterId, roundId, group, songId, key);
		if (result.ok) sharedState.clear();
		const response = NextResponse.json(result, {
			status: result.ok ? 200 : STATUS[result.reason],
			headers: NO_STORE,
		});

		if (voterId !== existing) {
			response.cookies.set(VOTER_COOKIE, voterId, {
				httpOnly: true,
				// Only this site's own pages send it.
				sameSite: "strict",
				secure: process.env.NODE_ENV === "production",
				path: "/api/dj",
				maxAge: 60 * 60 * 24 * 365,
			});
		}
		return response;
	} catch (error) {
		// biome-ignore lint/suspicious/noConsole: server-side log
		console.error("[dj] vote", error);
		return refuse("error", 503);
	}
}
