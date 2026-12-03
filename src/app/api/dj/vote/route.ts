import { createHash, randomUUID } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { djConfig } from "@/lib/dj/config";
import { getDj, notReadyState, VOTER_COOKIE } from "@/lib/dj/server";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
	roundId: z.string().min(1).max(32),
	group: z.number().int().min(0).max(99),
	songId: z.string().min(1).max(64),
});

const STATUS = { "already-voted": 409, closed: 410, invalid: 400 } as const;
const NO_STORE = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let voteRatelimit: Ratelimit | null = null;

function getRatelimit(): Ratelimit | null {
	const config = djConfig();
	if (config.demo || !config.upstash) return null;
	voteRatelimit ??= new Ratelimit({
		redis: new Redis(config.upstash),
		// Per IP, not per round: one visitor makes up to 20 picks, and many people can share one
		// Wi-Fi address (a home, an office, a campus).
		limiter: Ratelimit.slidingWindow(100, "10 m"),
		prefix: "alh:dj-vote",
	});
	return voteRatelimit;
}

function clientKey(request: NextRequest): string {
	const ip =
		request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
		request.headers.get("x-real-ip")?.trim() ||
		"unknown";
	return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

export async function POST(request: NextRequest) {
	const dj = getDj();
	if (!dj) {
		return NextResponse.json(
			{ ok: false, reason: "not-ready", state: notReadyState() },
			{ status: 503, headers: NO_STORE },
		);
	}

	const parsed = bodySchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) {
		return NextResponse.json({ ok: false, reason: "invalid" }, { status: 400, headers: NO_STORE });
	}

	try {
		const limiter = getRatelimit();
		if (limiter && !(await limiter.limit(clientKey(request))).success) {
			return NextResponse.json(
				{ ok: false, reason: "rate-limited" },
				{ status: 429, headers: NO_STORE },
			);
		}

		const existing = request.cookies.get(VOTER_COOKIE)?.value;
		const voterId = existing && UUID.test(existing) ? existing : randomUUID();
		const { roundId, group, songId } = parsed.data;
		const result = await dj.vote(voterId, roundId, group, songId);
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
		return NextResponse.json({ ok: false, reason: "error" }, { status: 503, headers: NO_STORE });
	}
}
