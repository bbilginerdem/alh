import { randomUUID } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, isAdminSession } from "@/lib/dj/auth";
import { djConfig } from "@/lib/dj/config";
import { OAUTH_STATE_COOKIE, ownerKey } from "@/lib/dj/server";
import { authorizeUrl } from "@/lib/dj/spotify";

export const dynamic = "force-dynamic";

/**
 * Connects the owner's Spotify account. Only for the signed-in owner, from the link on the
 * owner page (/api/dj/admin): the sign-in cookie is SameSite=Strict, so a link on another site
 * can't start this.
 */
export async function GET(request: NextRequest) {
	const config = djConfig();
	const signedIn = isAdminSession(request.cookies.get(ADMIN_COOKIE)?.value, ownerKey().key);
	if (!config.spotify || !signedIn) {
		return new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
	}

	const state = randomUUID();
	const redirectUri = new URL("/api/dj/spotify/callback", request.nextUrl.origin).toString();
	const response = NextResponse.redirect(authorizeUrl(config.spotify.clientId, redirectUri, state));
	response.headers.set("Cache-Control", "no-store");
	response.cookies.set(OAUTH_STATE_COOKIE, state, {
		httpOnly: true,
		sameSite: "lax",
		secure: config.production,
		path: "/api/dj/spotify",
		maxAge: 600,
	});
	return response;
}
