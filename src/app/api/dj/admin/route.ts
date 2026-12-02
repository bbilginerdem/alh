import { type NextRequest, NextResponse } from "next/server";
import { djConfig } from "@/lib/dj/config";
import { getDj, safeEqual } from "@/lib/dj/server";
import type { DjState } from "@/lib/dj/types";

export const dynamic = "force-dynamic";

// Owner page: /api/dj/admin?token=<DJ_ADMIN_TOKEN>. Voting only runs when the owner starts a
// round here; a round ends at the next 21:00 Ankara, or right away with "Turu şimdi bitir".
// Both buttons are POSTs, so a browser prefetching the link can't trigger them.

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

function button(token: string, action: "start" | "close", label: string) {
	return (
		`<form method="post" style="display:inline-block;margin:.25rem .5rem .25rem 0">` +
		`<input type="hidden" name="token" value="${escapeHtml(token)}">` +
		`<input type="hidden" name="action" value="${action}">` +
		`<button type="submit" style="font-size:1rem;padding:.6rem 1rem;cursor:pointer">${label}</button></form>`
	);
}

/** The state of voting, with the button that fits it. */
function overview(state: DjState, token: string) {
	const round = state.round;
	if (!round) {
		return (
			"<p>Şu an açık tur yok; sayfa ziyaretçilere “açık oylama yok” diyor.</p>" +
			button(token, "start", "Turu başlat") +
			`<p style="color:#555">5 yeni şarkı çekilir; tur 21:00'de (Ankara) biter ve en çok oy alan şarkı listeye eklenir.</p>`
		);
	}
	const rows = round.songs
		.map(
			(song) =>
				`<li>${escapeHtml(song.title)} · ${escapeHtml(song.artist)}: <b>${round.counts[song.id] ?? 0}</b> oy</li>`,
		)
		.join("");
	const ends = new Date(round.deadline).toLocaleString("tr-TR", {
		timeZone: "Europe/Istanbul",
		dateStyle: "short",
		timeStyle: "short",
	});
	return (
		`<h2 style="font-size:1.1rem">Tur #${round.number} · ${round.total} oy · bitiş ${ends}</h2><ul>${rows}</ul>` +
		button(token, "close", "Turu şimdi bitir") +
		`<p style="color:#555">Bitirince en çok oy alan şarkı hedef çalma listesine eklenir. Yeni tur, siz başlatana kadar açılmaz.</p>`
	);
}

export async function GET(request: NextRequest) {
	const token = request.nextUrl.searchParams.get("token");
	if (!authorized(token)) return notFound();

	const dj = getDj();
	if (!dj) return page("<p>Oylama henüz kurulmadı: ayarlar eksik.</p>", 503);

	return page(
		`<h1 style="font-size:1.25rem">Şarkını Seç · Yönetim</h1>${overview(await dj.getState(), token)}`,
	);
}

export async function POST(request: NextRequest) {
	const form = await request.formData().catch(() => null);
	const token = form?.get("token");
	if (!authorized(token)) return notFound();

	const dj = getDj();
	if (!dj) return page("<p>Oylama henüz kurulmadı: ayarlar eksik.</p>", 503);
	const action = form?.get("action");

	if (action === "start") {
		let result: Awaited<ReturnType<typeof dj.startRound>>;
		try {
			result = await dj.startRound();
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			return page(
				`<p>Tur başlatılamadı: Spotify çalma listesi okunamadı. Spotify bağlı değilse önce giriş bağlantısını açın.</p><p><small>${escapeHtml(message)}</small></p>`,
				502,
			);
		}
		const note = result.started
			? "Tur başladı ✓"
			: {
					"already-open": "Zaten açık bir tur var.",
					busy: "Başka bir istek şu an tur açıyor; birkaç saniye sonra yenileyin.",
					"no-songs":
						"Çekilecek şarkı kalmadı: kaynak çalma listesindeki şarkıların hepsi kazanmış.",
				}[result.reason];
		return page(`<p><b>${note}</b></p>${overview(result.state, token)}`);
	}

	if (action === "close") {
		const result = await dj.closeNow();
		if (result.closed === null) {
			return page(`<p>Açık tur yoktu; hiçbir şey değişmedi.</p>${overview(result.state, token)}`);
		}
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
		return page(
			`<h1 style="font-size:1.25rem">Tur #${result.closed} bitti</h1>` +
				(winner
					? `<p>Kazanan: <b>${escapeHtml(winner.title)}</b> · ${escapeHtml(winner.artist)}</p>`
					: "") +
				`<p>${spotifyLine}</p>${overview(result.state, token)}`,
		);
	}

	return page("<p>Bilinmeyen işlem.</p>", 400);
}
