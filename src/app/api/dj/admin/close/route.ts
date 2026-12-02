import { type NextRequest, NextResponse } from "next/server";
import { djConfig } from "@/lib/dj/config";
import { getDj, safeEqual } from "@/lib/dj/server";

export const dynamic = "force-dynamic";

// Owner tool: /api/dj/admin/close?token=<DJ_ADMIN_TOKEN> shows the open round and a button that
// ends it now, as if it were 21:00. The close itself is a POST, so a browser prefetching the
// link can't trigger it.

const escapeHtml = (value: string) =>
	value.replace(
		/[&<>"']/g,
		(char) =>
			({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char,
	);

function page(body: string, status = 200) {
	return new NextResponse(
		`<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Şarkını Seç · Yönetim</title><body style="font-family:system-ui,sans-serif;padding:1.5rem;max-width:34rem;line-height:1.5">${body}</body></html>`,
		{
			status,
			headers: {
				"Content-Type": "text/html; charset=utf-8",
				"Cache-Control": "no-store",
				"Referrer-Policy": "no-referrer",
			},
		},
	);
}

function authorized(token: unknown): token is string {
	const { adminToken } = djConfig();
	return typeof token === "string" && Boolean(adminToken) && safeEqual(token, adminToken ?? "");
}

const notFound = () => new NextResponse("Not found", { status: 404 });

export async function GET(request: NextRequest) {
	const token = request.nextUrl.searchParams.get("token");
	if (!authorized(token)) return notFound();

	const dj = getDj();
	if (!dj) return page("<p>Oylama henüz kurulmadı: ayarlar eksik.</p>", 503);

	const state = await dj.getState();
	const round = state.round;
	if (!round) {
		return page(
			`<p>Şu an açık tur yok (durum: ${state.status}). Spotify bağlı değilse önce giriş bağlantısını açın.</p>`,
		);
	}

	const rows = round.songs
		.map(
			(song) =>
				`<li>${escapeHtml(song.title)} · ${escapeHtml(song.artist)}: <b>${round.counts[song.id] ?? 0}</b> oy</li>`,
		)
		.join("");

	return page(
		`<h1 style="font-size:1.25rem">Tur #${round.number} · ${round.total} oy</h1><ul>${rows}</ul>` +
			`<form method="post"><input type="hidden" name="token" value="${escapeHtml(token)}">` +
			`<button type="submit" style="font-size:1rem;padding:.6rem 1rem;cursor:pointer">Turu şimdi kapat</button></form>` +
			`<p style="color:#555">Kapatınca en çok oy alan şarkı hedef çalma listesine eklenir ve yeni tur açılır.</p>`,
	);
}

export async function POST(request: NextRequest) {
	const form = await request.formData().catch(() => null);
	const token = form?.get("token");
	if (!authorized(token)) return notFound();

	const dj = getDj();
	if (!dj) return page("<p>Oylama henüz kurulmadı: ayarlar eksik.</p>", 503);

	const result = await dj.closeNow();
	if (result.closed === null) return page("<p>Açık tur yoktu; hiçbir şey değişmedi.</p>");

	const { winner } = result;
	const spotifyLine = !winner
		? "Hiç oy yoktu; listeye şarkı eklenmedi."
		: !winner.spotifyId
			? "Demo şarkısı: Spotify'a eklenmez."
			: result.added
				? "Spotify çalma listesine eklendi ✓"
				: `Spotify'a eklenemedi; sırada bekliyor ve sonraki istekte yeniden denenecek.${
						result.spotifyError ? ` <small>(${escapeHtml(result.spotifyError)})</small>` : ""
					}`;
	const next = result.state.round ? `#${result.state.round.number}` : "yok";

	return page(
		`<h1 style="font-size:1.25rem">Tur #${result.closed} kapandı</h1>` +
			(winner
				? `<p>Kazanan: <b>${escapeHtml(winner.title)}</b> · ${escapeHtml(winner.artist)}</p>`
				: "") +
			`<p>${spotifyLine}</p><p>Yeni tur: ${next}</p><p><a href="/dj">Şarkını Seç sayfasına dön</a></p>`,
	);
}
