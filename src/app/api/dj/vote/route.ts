import { createHash, randomUUID } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { djConfig } from "@/lib/dj/config";
import { isCrossSite, isJsonRequest } from "@/lib/dj/guard";
import { getDj, notReadyState, sharedState, VOTER_COOKIE } from "@/lib/dj/server";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
	roundId: z.string().min(1).max(32),
	group: z.number().int().min(0).max(99),
	songId: z.string().min(1).max(64),
});

const STATUS = { "already-voted": 409, closed: 410, invalid: 400 } as const;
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

function clientKey(request: NextRequest): string {
	const ip =
		request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
		request.headers.get("x-real-ip")?.trim() ||
		"unknown";
	return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

const refuse = (reason: string, status: number) =>
	NextResponse.json({ ok: false, reason }, { status, headers: NO_STORE });

export async function POST(request: NextRequest) {
	// Cheap checks first: none of these touch Redis.
	if (isCrossSite(request.headers, request.nextUrl.host)) return refuse("forbidden", 403);
	if (!isJsonRequest(request.headers)) return refuse("unsupported", 415);

	const dj = getDj();
	if (!dj) {
		return NextResponse.json(
			{ ok: false, reason: "not-ready", state: notReadyState() },
			{ status: 503, headers: NO_STORE },
		);
	}

	const parsed = bodySchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return refuse("invalid", 400);

	try {
		const limits = getLimiters();
		if (limits) {
			const key = clientKey(request);
			if (!(await limits.burst.limit(key)).success || !(await limits.daily.limit(key)).success) {
				return refuse("rate-limited", 429);
			}
		}

		const existing = request.cookies.get(VOTER_COOKIE)?.value;
		const voterId = existing && UUID.test(existing) ? existing : randomUUID();
		const { roundId, group, songId } = parsed.data;
		const result = await dj.vote(voterId, roundId, group, songId);
		if (result.ok) sharedState.clear();
		const response = NextResponse.json(result, {
			status: result.ok ? 200 : STATUS[result.reason],
			headers: NO_STORE,
		});

		if (voterId !== existing) {
			response.cookies.set(VOTER_COOKIE, voterId, {
				httpOnly: true,
				sameSite: "lax",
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
