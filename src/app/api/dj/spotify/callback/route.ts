import { type NextRequest, NextResponse } from "next/server";
import { safeEqual } from "@/lib/dj/auth";
import { djConfig } from "@/lib/dj/config";
import { getDjStore, OAUTH_STATE_COOKIE, POOL_KEY } from "@/lib/dj/server";
import { connectSpotify } from "@/lib/dj/spotify";

export const dynamic = "force-dynamic";

function page(message: string, status: number) {
	return new NextResponse(
		`<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>DJ · Spotify</title><body style="font-family:system-ui,sans-serif;padding:2rem"><p>${message}</p></body></html>`,
		{
			status,
			headers: {
				"Content-Type": "text/html; charset=utf-8",
				"Cache-Control": "no-store",
				"Referrer-Policy": "same-origin",
				"Content-Security-Policy":
					"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
			},
		},
	);
}

export async function GET(request: NextRequest) {
	const config = djConfig();
	const store = getDjStore();
	if (!config.spotify || !store) return page("Spotify ayarları eksik.", 404);

	const params = request.nextUrl.searchParams;
	if (params.get("error")) return page("Spotify izni verilmedi.", 400);

	const code = params.get("code");
	const state = params.get("state");
	const expected = request.cookies.get(OAUTH_STATE_COOKIE)?.value;
	if (!code || !state || !expected || !safeEqual(state, expected)) {
		return page("Geçersiz istek. Girişi baştan dene.", 400);
	}

	try {
		const redirectUri = new URL("/api/dj/spotify/callback", request.nextUrl.origin).toString();
		await connectSpotify(config.spotify, store, code, redirectUri);
		await store.del(POOL_KEY);
	} catch (error) {
		// biome-ignore lint/suspicious/noConsole: server-side log
		console.error("[dj] spotify callback", error);
		return page("Spotify bağlantısı kurulamadı. Tekrar dene.", 502);
	}

	const response = page('Spotify bağlandı. <a href="/api/dj/admin">Yönetim sayfasına dön</a>', 200);
	response.cookies.delete({ name: OAUTH_STATE_COOKIE, path: "/api/dj/spotify" });
	return response;
}
