import { NextResponse } from "next/server";
import { getDj, notReadyState } from "@/lib/dj/server";

export const dynamic = "force-dynamic";

// The state is the same for every visitor (each browser remembers its own vote), so Vercel's CDN
// answers most of the 10-second polls and Redis sees about one read every 4 seconds. Browsers
// never cache it: a stale copy would undo a vote they just saw counted.
const SHARED_CACHE = {
	"Cache-Control": "no-store",
	"Vercel-CDN-Cache-Control": "max-age=4",
};

export async function GET() {
	const dj = getDj();
	if (!dj) return NextResponse.json(notReadyState(), { headers: SHARED_CACHE });

	try {
		return NextResponse.json(await dj.getState(), { headers: SHARED_CACHE });
	} catch (error) {
		// biome-ignore lint/suspicious/noConsole: server-side log
		console.error("[dj] round", error);
		return NextResponse.json(notReadyState(), {
			status: 503,
			headers: { "Cache-Control": "no-store" },
		});
	}
}
