import { type NextRequest, NextResponse } from "next/server";
import { safeEqual } from "@/lib/dj/auth";
import { djConfig } from "@/lib/dj/config";
import { getDj } from "@/lib/dj/server";

export const dynamic = "force-dynamic";

/**
 * Daily (vercel.json): retries Spotify adds that failed earlier, even if nobody has the page
 * open. Rounds never end on their own: only the owner ends them, on the owner page.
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
