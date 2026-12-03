import { type NextRequest, NextResponse } from "next/server";
import { djConfig } from "@/lib/dj/config";
import { getDj, getSpotifyStatus, safeEqual, sharedState } from "@/lib/dj/server";
import { SpotifyNotConnectedError, SpotifyPlaylistUnreadableError } from "@/lib/dj/spotify";
import type { DjState } from "@/lib/dj/types";

export const dynamic = "force-dynamic";

// Owner page: /api/dj/admin?token=<DJ_ADMIN_TOKEN>. Voting only runs when the owner starts a
// round here, and it stays open (days or weeks) until the owner presses "Turu şimdi bitir".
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

// Each button disables itself on submit, so a double click can't send a second action (the
// "end" button appears where "start" was). Ending a round also asks for confirmation.
const SUBMIT_ONCE =
	"this.querySelector('button').disabled=true;this.querySelector('button').textContent='…'";
const ON_SUBMIT = {
	start: SUBMIT_ONCE,
	close: `if(!confirm('Tur şimdi bitsin mi? En çok oy alan şarkı listeye eklenir.'))return false;${SUBMIT_ONCE}`,
};

function button(token: string, action: "start" | "close", label: string) {
	return (
		`<form method="post" onsubmit="${ON_SUBMIT[action]}" style="display:inline-block;margin:.25rem .5rem .25rem 0">` +
		`<input type="hidden" name="token" value="${escapeHtml(token)}">` +
		`<input type="hidden" name="action" value="${action}">` +
		`<button type="submit" style="font-size:1rem;padding:.6rem 1rem;cursor:pointer">${label}</button></form>`
	);
}

/** Which Spotify account is connected, and whether it owns both playlists. */
async function spotifySection(): Promise<string> {
	let status: Awaited<ReturnType<typeof getSpotifyStatus>>;
	try {
		status = await getSpotifyStatus();
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		return `<p>⚠ Spotify'a ulaşılamadı: <small>${escapeHtml(message)}</small></p>`;
	}
	if (!status) return "";
	if (!status.account) {
		return "<p>⚠ Spotify bağlı değil: önce <code>/api/dj/spotify/login?token=…</code> bağlantısını açın.</p>";
	}
	const { account } = status;
	const line = (label: string, info: typeof status.source, needs: string) => {
		if ("error" in info)
			return `<li>${label}: ⚠ okunamadı <small>(${escapeHtml(info.error)})</small></li>`;
		const owned = info.ownerId === account.id;
		const count = info.total === null ? "" : ` · ${info.total} şarkı`;
		return `<li>${label}: <b>${escapeHtml(info.name)}</b>${count} · sahibi ${escapeHtml(info.ownerName)} ${
			owned ? "✓" : `⚠ bağlı hesaba ait değil; ${needs}`
		}</li>`;
	};
	return (
		`<h2 style="font-size:1.1rem">Spotify</h2><ul>` +
		`<li>Bağlı hesap: <b>${escapeHtml(account.name)}</b> <small>(${escapeHtml(account.id)})</small></li>` +
		line(
			"Kaynak liste",
			status.source,
			"Spotify bu listenin şarkılarını yalnızca sahibine ya da ortak düzenleyenlere veriyor",
		) +
		line("Hedef liste", status.target, "şarkı eklenemez") +
		"</ul>"
	);
}

function startError(error: unknown): string {
	if (error instanceof SpotifyPlaylistUnreadableError) {
		return error.reason === "not-owner"
			? "Spotify kaynak listenin şarkılarını vermedi: Spotify, Şubat 2026'dan beri liste şarkılarını yalnızca sahibine ya da ortak düzenleyenlere veriyor. Kaynak listeyi bağlı hesabınızla oluşturun (örneğin şarkıları kopyalayıp kendi listenize ekleyin) ya da bu hesabı listeye ortak düzenleyici yapın."
			: "Kaynak listede çalınabilir şarkı yok.";
	}
	if (error instanceof SpotifyNotConnectedError) {
		return "Spotify bağlı değil: önce giriş bağlantısını açın.";
	}
	const message = error instanceof Error ? error.message : String(error);
	return `Spotify çalma listesi okunamadı. <small>(${escapeHtml(message)})</small>`;
}

/** The state of voting, with the button that fits it. */
function overview(state: DjState, token: string) {
	const round = state.round;
	if (!round) {
		return (
			"<p>Şu an açık tur yok; sayfa ziyaretçilere “açık oylama yok” diyor.</p>" +
			button(token, "start", "Turu başlat") +
			`<p style="color:#555">80 yeni şarkı çekilir ve 20 dörtlü gruba ayrılır. Tur siz bitirene kadar açık kalır; bitirince her grubun kazananı listeye eklenir.</p>`
		);
	}
	// One line per group; the current leader is bold.
	const rows = round.groups
		.map((group) => {
			const top = Math.max(0, ...Object.values(group.counts));
			const songs = group.songs
				.map((song) => {
					const count = group.counts[song.id] ?? 0;
					const label = `${escapeHtml(song.title)} <small>(${count})</small>`;
					return top > 0 && count === top ? `<b>${label}</b>` : label;
				})
				.join(" · ");
			return `<li>${songs}</li>`;
		})
		.join("");
	const started = round.openedAt
		? ` · başladı ${new Date(round.openedAt).toLocaleString("tr-TR", {
				timeZone: "Europe/Istanbul",
				dateStyle: "short",
				timeStyle: "short",
			})}`
		: "";
	return (
		`<h2 style="font-size:1.1rem">Tur #${round.number} · ${round.groups.length} grup · ${round.total} oy${started}</h2>` +
		`<ol style="padding-left:1.5rem;font-size:.9rem">${rows}</ol>` +
		button(token, "close", "Turu şimdi bitir") +
		`<p style="color:#555">Bitirince her grubun kazananı, grup sırasıyla hedef çalma listesine eklenir. Oy almayan gruplar atlanır. Yeni tur, siz başlatana kadar açılmaz.</p>`
	);
}

export async function GET(request: NextRequest) {
	const token = request.nextUrl.searchParams.get("token");
	if (!authorized(token)) return notFound();

	const dj = getDj();
	if (!dj) return page("<p>Oylama henüz kurulmadı: ayarlar eksik.</p>", 503);

	const [state, spotify] = await Promise.all([dj.getState(), spotifySection()]);
	return page(
		`<h1 style="font-size:1.25rem">Şarkını Seç · Yönetim</h1>${spotify}${overview(state, token)}`,
	);
}

export async function POST(request: NextRequest) {
	const form = await request.formData().catch(() => null);
	const token = form?.get("token");
	if (!authorized(token)) return notFound();

	const dj = getDj();
	if (!dj) return page("<p>Oylama henüz kurulmadı: ayarlar eksik.</p>", 503);
	const action = form?.get("action");
	// Starting or ending a round changes what every visitor sees.
	sharedState.clear();

	if (action === "start") {
		let result: Awaited<ReturnType<typeof dj.startRound>>;
		try {
			result = await dj.startRound();
		} catch (error) {
			// biome-ignore lint/suspicious/noConsole: owner actions are logged for troubleshooting
			console.error("[dj] start failed", error);
			return page(
				`<p><b>Tur başlatılamadı.</b></p><p>${startError(error)}</p>${await spotifySection()}`,
				502,
			);
		}
		// biome-ignore lint/suspicious/noConsole: owner actions are logged for troubleshooting
		console.info("[dj] start", JSON.stringify({ ...result, state: undefined }));
		const note = result.started
			? `Tur başladı ✓ <small>(kaynak listeden ${result.poolSize} şarkı okundu; ${result.groups} grup)</small>`
			: result.reason === "no-songs"
				? `Tur başlatılamadı: kaynak listeden ${result.poolSize} şarkı okundu, ama yeni grup kurmaya yetecek şarkı kalmadı (kazanmış ve bir önceki turda çıkmış şarkılar tekrar çekilmez).`
				: result.reason === "already-open"
					? "Zaten açık bir tur var."
					: "Başka bir istek şu an tur açıyor; birkaç saniye sonra yenileyin.";
		return page(`<p><b>${note}</b></p>${overview(result.state, token)}`);
	}

	if (action === "close") {
		const result = await dj.closeNow();
		// biome-ignore lint/suspicious/noConsole: owner actions are logged for troubleshooting
		console.info(
			"[dj] close",
			JSON.stringify({
				closed: result.closed,
				winners: result.closed === null ? null : result.winners.length,
				added: result.closed === null ? null : result.added,
				spotifyError: result.closed === null ? null : result.spotifyError,
			}),
		);
		if (result.closed === null) {
			return page(`<p>Açık tur yoktu; hiçbir şey değişmedi.</p>${overview(result.state, token)}`);
		}
		const { winners } = result;
		const onSpotify = winners.filter((song) => song.spotifyId).length;
		const spotifyLine =
			winners.length === 0
				? "Hiç oy yoktu; listeye şarkı eklenmedi."
				: onSpotify === 0
					? "Demo şarkıları: Spotify'a eklenmez."
					: result.added
						? `${onSpotify} şarkı Spotify çalma listesine eklendi ✓`
						: `Spotify'a eklenemedi; sırada bekliyor ve sonraki istekte yeniden denenecek.${
								result.spotifyError ? ` <small>(${escapeHtml(result.spotifyError)})</small>` : ""
							}`;
		const list = winners
			.map((song) => `<li>${escapeHtml(song.title)} · ${escapeHtml(song.artist)}</li>`)
			.join("");
		return page(
			`<h1 style="font-size:1.25rem">Tur #${result.closed} bitti</h1>` +
				`<p>${spotifyLine}</p>` +
				(list ? `<p>Grup kazananları:</p><ol>${list}</ol>` : "") +
				overview(result.state, token),
		);
	}

	return page("<p>Bilinmeyen işlem.</p>", 400);
}
