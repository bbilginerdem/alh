import { randomBytes } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import {
	ADMIN_COOKIE,
	ADMIN_SESSION_SECONDS,
	createAdminSession,
	isAdminSession,
	MIN_ADMIN_TOKEN_LENGTH,
	safeEqual,
} from "@/lib/dj/auth";
import { djConfig } from "@/lib/dj/config";
import { isCrossSite } from "@/lib/dj/guard";
import { getDj, getSpotifyStatus, ownerKey, sharedState } from "@/lib/dj/server";
import { SpotifyNotConnectedError, SpotifyPlaylistUnreadableError } from "@/lib/dj/spotify";
import type { DjState } from "@/lib/dj/types";

export const dynamic = "force-dynamic";

// Owner page: /api/dj/admin. The owner signs in with DJ_ADMIN_TOKEN in a form (never in the
// address, where it would stay in the browser's history and the server's logs) and gets a signed,
// HttpOnly, SameSite=Strict cookie for 12 hours. Voting only runs when the owner starts a round
// here, and it stays open (days or weeks) until the owner presses "Oylamayı bitir".
// Every action is a POST from this page itself: other sites can't trigger one.

const escapeHtml = (value: string) =>
	value.replace(
		/[&<>"']/g,
		(char) =>
			({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char,
	);

const PRIVATE_HEADERS = {
	"Cache-Control": "no-store",
	"Referrer-Policy": "same-origin",
	"X-Robots-Tag": "noindex, nofollow",
};

// Each button disables itself on submit, so a double click can't send a second action (the
// "end" button appears where "start" was). Ending a round also asks for confirmation.
const SUBMIT_ONCE = `for (const form of document.querySelectorAll("form[data-once]")) {
	form.addEventListener("submit", (event) => {
		const question = form.dataset.confirm;
		if (question && !confirm(question)) { event.preventDefault(); return; }
		const button = form.querySelector("button");
		button.disabled = true;
		button.textContent = "…";
	});
}`;

/**
 * The page allows nothing from anywhere else: no outside scripts, images or frames, only its own
 * forms and the one script above (by nonce). Even if a song title carried markup, it couldn't run.
 */
function page(body: string, status = 200) {
	const nonce = randomBytes(16).toString("base64");
	return new NextResponse(
		`<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Şarkını Seç · Yönetim</title><body style="font-family:system-ui,sans-serif;padding:1.5rem;max-width:34rem;line-height:1.5">${body}<script nonce="${nonce}">${SUBMIT_ONCE}</script></body></html>`,
		{
			status,
			headers: {
				...PRIVATE_HEADERS,
				"Content-Type": "text/html; charset=utf-8",
				"Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
				"X-Frame-Options": "DENY",
			},
		},
	);
}

const notFound = () => new NextResponse("Not found", { status: 404, headers: PRIVATE_HEADERS });

// A relative address: the browser resolves it against the address it used, whatever name the
// server knows itself by.
const backToPage = () =>
	new NextResponse(null, {
		status: 303,
		headers: { ...PRIVATE_HEADERS, Location: "/api/dj/admin" },
	});

const signedIn = (request: NextRequest) =>
	isAdminSession(request.cookies.get(ADMIN_COOKIE)?.value, ownerKey().key);

const HEADING = `<h1 style="font-size:1.25rem">Şarkını Seç · Yönetim</h1>`;
const BUTTON_STYLE = "font-size:1rem;padding:.6rem 1rem;cursor:pointer";

function button(
	action: "start" | "close" | "clear-recent" | "logout",
	label: string,
	confirmText?: string,
) {
	return (
		`<form method="post" data-once${confirmText ? ` data-confirm="${escapeHtml(confirmText)}"` : ""} style="display:inline-block;margin:.25rem .5rem .25rem 0">` +
		`<input type="hidden" name="action" value="${action}">` +
		`<button type="submit" style="${BUTTON_STYLE}">${label}</button></form>`
	);
}

const signOut = () =>
	`<hr style="margin:1.5rem 0;border:0;border-top:1px solid #ddd">${button("logout", "Çıkış yap")}`;

function loginPage(message = "", status = 200) {
	if (ownerKey().tooShort) {
		return page(
			`${HEADING}<p>Yönetim kapalı: <code>DJ_ADMIN_TOKEN</code> en az ${MIN_ADMIN_TOKEN_LENGTH} karakter olmalı.</p>`,
			503,
		);
	}
	return page(
		HEADING +
			(message ? `<p><b>${escapeHtml(message)}</b></p>` : "") +
			`<form method="post" data-once>` +
			`<input type="hidden" name="action" value="login">` +
			// Lets a password manager save the key under a name.
			`<input type="text" name="username" value="dj-yonetim" autocomplete="username" hidden>` +
			`<label>Yönetim anahtarı<br><input type="password" name="token" autocomplete="current-password" required autofocus style="font-size:1rem;padding:.5rem;width:100%;max-width:24rem;box-sizing:border-box;margin:.25rem 0 .75rem"></label><br>` +
			`<button type="submit" style="${BUTTON_STYLE}">Giriş yap</button></form>` +
			`<p style="color:#555">Anahtar adres çubuğuna yazılmaz: orada tarayıcı geçmişinde ve sunucu kayıtlarında kalırdı. Oturum 12 saat açık kalır.</p>`,
		status,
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
		return `<p>⚠ Spotify bağlı değil. <a href="/api/dj/spotify/login">Spotify hesabını bağla</a></p>`;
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
		`</ul><p><small><a href="/api/dj/spotify/login">Spotify hesabını yeniden bağla</a></small></p>`
	);
}

function startError(error: unknown): string {
	if (error instanceof SpotifyPlaylistUnreadableError) {
		return error.reason === "not-owner"
			? "Spotify kaynak listenin şarkılarını vermedi: Spotify, Şubat 2026'dan beri liste şarkılarını yalnızca sahibine ya da ortak düzenleyenlere veriyor. Kaynak listeyi bağlı hesabınızla oluşturun (örneğin şarkıları kopyalayıp kendi listenize ekleyin) ya da bu hesabı listeye ortak düzenleyici yapın."
			: "Kaynak listede çalınabilir şarkı yok.";
	}
	if (error instanceof SpotifyNotConnectedError) {
		return "Spotify bağlı değil: önce aşağıdaki bağlantıyla Spotify hesabını bağlayın.";
	}
	const message = error instanceof Error ? error.message : String(error);
	return `Spotify çalma listesi okunamadı. <small>(${escapeHtml(message)})</small>`;
}

/** What the public page lists under "Son eklenenler", with a button to empty it. */
function recentSection(state: DjState) {
	const heading = `<h2 style="font-size:1.1rem">Son eklenenler</h2>`;
	if (state.recent.length === 0) {
		return `${heading}<p style="color:#555">Liste boş; sayfada “Henüz şarkı eklenmedi.” yazıyor.</p>`;
	}
	return (
		heading +
		`<p>Sayfada ${state.recent.length} şarkı görünüyor.</p>` +
		button(
			"clear-recent",
			"Son eklenenleri sıfırla",
			"“Son eklenenler” listesi boşaltılsın mı? Şarkılar Spotify çalma listesinde kalır.",
		) +
		`<p style="color:#555">Yalnızca sayfadaki “Son eklenenler” kutusu boşalır. Şarkılar Spotify çalma listesinde kalır ve kazanmış şarkılar yine tekrar çekilmez. Sonraki oylamanın kazananları listede yeniden görünür.</p>`
	);
}

/** The state of voting, with the button that fits it. */
function overview(state: DjState) {
	const round = state.round;
	if (!round) {
		return (
			"<p>Şu an açık oylama yok; sayfa ziyaretçilere de bunu söylüyor.</p>" +
			button("start", "Oylamayı başlat") +
			`<p style="color:#555">80 yeni şarkı çekilir ve 20 dörtlü gruba ayrılır. Oylama siz bitirene kadar açık kalır; bitirince her grubun kazananı listeye eklenir.</p>` +
			recentSection(state)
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
		`<h2 style="font-size:1.1rem">Oylama açık · ${round.groups.length} grup · ${round.total} oy${started}</h2>` +
		`<ol style="padding-left:1.5rem;font-size:.9rem">${rows}</ol>` +
		button(
			"close",
			"Oylamayı bitir",
			"Oylama şimdi bitsin mi? Her grupta en çok oy alan şarkı listeye eklenir.",
		) +
		`<p style="color:#555">Bitirince her grubun kazananı, grup sırasıyla hedef çalma listesine eklenir. Oy almayan gruplar atlanır. Yeni oylama, siz başlatana kadar açılmaz.</p>` +
		recentSection(state)
	);
}

const notSetUp = () =>
	page(`${HEADING}<p>Oylama henüz kurulmadı: ayarlar eksik.</p>${signOut()}`, 503);

export async function GET(request: NextRequest) {
	if (!djConfig().adminToken) return notFound();
	// Old links carried the key in the address (?token=…). It is no longer read, and it shouldn't
	// stay on screen either.
	if (request.nextUrl.search) return backToPage();
	if (!signedIn(request)) return loginPage();

	const dj = getDj();
	if (!dj) return notSetUp();

	const [state, spotify] = await Promise.all([dj.getState(), spotifySection()]);
	return page(`${HEADING}${spotify}${overview(state)}${signOut()}`);
}

export async function POST(request: NextRequest) {
	const config = djConfig();
	if (!config.adminToken) return notFound();
	// Only this page's own forms: a form on another site can't sign in or press a button here.
	if (isCrossSite(request.headers, request.nextUrl.host)) {
		return page(`${HEADING}<p>Geçersiz istek.</p>`, 403);
	}

	const form = await request.formData().catch(() => null);
	const action = form?.get("action");

	if (action === "login") {
		const { key } = ownerKey();
		const given = form?.get("token");
		if (!key || typeof given !== "string" || !safeEqual(given.trim(), key)) {
			return loginPage("Anahtar hatalı.", 401);
		}
		const response = backToPage();
		response.cookies.set(ADMIN_COOKIE, createAdminSession(key), {
			httpOnly: true,
			sameSite: "strict",
			secure: config.production,
			path: "/api/dj",
			maxAge: ADMIN_SESSION_SECONDS,
		});
		return response;
	}

	if (!signedIn(request)) {
		return loginPage("Oturum kapalı ya da süresi doldu; yeniden giriş yapın.", 401);
	}

	if (action === "logout") {
		const response = backToPage();
		response.cookies.delete({ name: ADMIN_COOKIE, path: "/api/dj" });
		return response;
	}

	const dj = getDj();
	if (!dj) return notSetUp();
	// Starting or ending a round, or emptying "Son eklenenler", changes what every visitor sees.
	sharedState.clear();

	if (action === "start") {
		let result: Awaited<ReturnType<typeof dj.startRound>>;
		try {
			result = await dj.startRound();
		} catch (error) {
			// biome-ignore lint/suspicious/noConsole: owner actions are logged for troubleshooting
			console.error("[dj] start failed", error);
			return page(
				`${HEADING}<p><b>Oylama başlatılamadı.</b></p><p>${startError(error)}</p>${await spotifySection()}${signOut()}`,
				502,
			);
		}
		// biome-ignore lint/suspicious/noConsole: owner actions are logged for troubleshooting
		console.info("[dj] start", JSON.stringify({ ...result, state: undefined }));
		const note = result.started
			? `Oylama başladı ✓ <small>(kaynak listeden ${result.poolSize} şarkı okundu; ${result.groups} grup)</small>`
			: result.reason === "no-songs"
				? `Oylama başlatılamadı: kaynak listeden ${result.poolSize} şarkı okundu, ama yeni grup kurmaya yetecek şarkı kalmadı (kazanmış ve bir önceki oylamada çıkmış şarkılar tekrar çekilmez).`
				: result.reason === "already-open"
					? "Zaten açık bir oylama var."
					: "Başka bir istek şu an oylama açıyor; birkaç saniye sonra yenileyin.";
		return page(`${HEADING}<p><b>${note}</b></p>${overview(result.state)}${signOut()}`);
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
			return page(
				`${HEADING}<p>Açık oylama yoktu; hiçbir şey değişmedi.</p>${overview(result.state)}${signOut()}`,
			);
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
			`<h1 style="font-size:1.25rem">Oylama bitti</h1>` +
				`<p>${spotifyLine}</p>` +
				(list ? `<p>Grup kazananları:</p><ol>${list}</ol>` : "") +
				overview(result.state) +
				signOut(),
		);
	}

	if (action === "clear-recent") {
		const result = await dj.clearRecent();
		// biome-ignore lint/suspicious/noConsole: owner actions are logged for troubleshooting
		console.info("[dj] clear-recent", JSON.stringify({ cleared: result.cleared }));
		const note =
			result.cleared > 0
				? `“Son eklenenler” sıfırlandı ✓ <small>(sayfadan ${result.cleared} şarkı kalktı; Spotify çalma listesi değişmedi)</small>`
				: "“Son eklenenler” zaten boştu.";
		return page(`${HEADING}<p><b>${note}</b></p>${overview(result.state)}${signOut()}`);
	}

	return page(`${HEADING}<p>Bilinmeyen işlem.</p>${signOut()}`, 400);
}
