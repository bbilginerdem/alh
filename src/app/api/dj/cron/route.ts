import { type NextRequest, NextResponse } from "next/server";
import { djConfig } from "@/lib/dj/config";
import { getDj, safeEqual } from "@/lib/dj/server";

export const dynamic = "force-dynamic";

/**
 * Daily backstop (vercel.json, 17:00 UTC = 20:00 Ankara): closes the round even if nobody has
 * the page open, and retries Spotify adds that failed earlier.
 */
export async function GET(request: NextRequest) {
	const { cronSecret } = djConfig();
	const auth = request.headers.get("authorization") ?? "";
	if (!cronSecret || !safeEqual(auth, `Bearer ${cronSecret}`)) {
		return NextResponse.json({ ok: false }, { status: 401 });
	}

	const dj = getDj();
	if (!dj) return NextResponse.json({ ok: true, status: "not-ready" });

	const state = await dj.getState();
	return NextResponse.json(
		{ ok: true, status: state.status, round: state.round?.number ?? null },
		{ headers: { "Cache-Control": "no-store" } },
	);
}
