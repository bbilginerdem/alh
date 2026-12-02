import { randomUUID } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { djConfig } from "@/lib/dj/config";
import { OAUTH_STATE_COOKIE, safeEqual } from "@/lib/dj/server";
import { authorizeUrl } from "@/lib/dj/spotify";

export const dynamic = "force-dynamic";

/** One-time owner login: /api/dj/spotify/login?token=<DJ_ADMIN_TOKEN> */
export async function GET(request: NextRequest) {
	const config = djConfig();
	const token = request.nextUrl.searchParams.get("token") ?? "";
	if (!config.spotify || !config.adminToken || !safeEqual(token, config.adminToken)) {
		return new NextResponse("Not found", { status: 404 });
	}

	const state = randomUUID();
	const redirectUri = new URL("/api/dj/spotify/callback", request.nextUrl.origin).toString();
	const response = NextResponse.redirect(authorizeUrl(config.spotify.clientId, redirectUri, state));
	response.cookies.set(OAUTH_STATE_COOKIE, state, {
		httpOnly: true,
		sameSite: "lax",
		secure: config.production,
		path: "/api/dj/spotify",
		maxAge: 600,
	});
	return response;
}
