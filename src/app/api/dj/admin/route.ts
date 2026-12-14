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
import type { CloseNowResult, Dj, StartResult } from "@/lib/dj/rounds";
import {
	getDj,
	getSpotifyStatus,
	getSuggestions,
	ownerKey,
	sharedState,
	suggestionsOpen,
	suggestLimits,
} from "@/lib/dj/server";
import { SpotifyNotConnectedError, SpotifyPlaylistUnreadableError } from "@/lib/dj/spotify";
import { type DjSuggestion, MAX_SUGGESTIONS, type Suggestions } from "@/lib/dj/suggestions";
import type { DjState } from "@/lib/dj/types";

export const dynamic = "force-dynamic";

// Owner page: /api/dj/admin. The owner signs in with DJ_ADMIN_TOKEN in a form (never in the
// address, where it would stay in the browser's history and the server's logs) and gets a signed,
// HttpOnly, SameSite=Strict cookie for 12 hours. Voting only runs when the owner starts a round
// here, and it stays open (days or weeks) until the owner presses "Oylamayı bitir".
// Every action is a POST from this page itself: other sites can't trigger one.
// It also lists the songs visitors suggested ("Şarkı öner"), which nobody else can see.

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
// "end" button appears where "start" was). Ending, emptying and deleting ask for confirmation.
const SUBMIT_ONCE = `for (const form of document.querySelectorAll("form[data-once]")) {
	form.addEventListener("submit", (event) => {
		const question = form.dataset.confirm;
		if (question && !confirm(question)) { event.preventDefault(); return; }
		const button = form.querySelector("button");
		button.disabled = true;
		button.textContent = "…";
	});
}`;

// Plain and still: no animation, light or dark with the device, big enough to press on a phone.
const STYLE = `
:root{color-scheme:light dark;--bg:#f5f4f1;--card:#fff;--soft:#f1eee8;--text:#1c1917;--muted:#69645d;--line:#e2ded7;--accent:#c2410c;--accent-ink:#fff;--ok:#15803d;--warn:#b45309;--bad:#b91c1c}
@media (prefers-color-scheme:dark){:root{--bg:#0c0c0e;--card:#17171a;--soft:#202024;--text:#f4f4f5;--muted:#a1a1aa;--line:#2c2c31;--accent:#fdba74;--accent-ink:#18181b;--ok:#4ade80;--warn:#fbbf24;--bad:#f87171}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
.wrap{max-width:54rem;margin:0 auto;padding:1rem 1rem 3rem}
.top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.5rem 1rem;padding:.5rem 0}
h1{font-size:1.3rem;margin:0}
h2{font-size:1.05rem;margin:0}
h3{font-size:.75rem;margin:0 0 .3rem;color:var(--muted);font-weight:600;text-transform:uppercase;letter-spacing:.04em}
p{margin:.5rem 0}
ul,ol{margin:.5rem 0;padding-left:1.25rem}
a{color:var(--accent)}
small,.muted{color:var(--muted);font-size:.875rem}
code{font-size:.9em}
.card{background:var(--card);border:1px solid var(--line);border-radius:.75rem;padding:1rem;margin-top:1rem}
.head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.5rem;margin-bottom:.75rem}
.badge{display:inline-block;border:1px solid currentColor;border-radius:999px;padding:.1rem .65rem;font-size:.8rem;font-weight:600;white-space:nowrap}
.badge.on{color:var(--ok)}.badge.off{color:var(--muted)}.badge.warn{color:var(--warn)}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(7.5rem,1fr));gap:.5rem;margin-bottom:.75rem}
.stat{background:var(--soft);border-radius:.5rem;padding:.5rem .75rem}
.stat b{display:block;font-size:1.3rem;line-height:1.3;font-variant-numeric:tabular-nums}
.stat span{font-size:.8rem;color:var(--muted)}
.actions{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem}
form{margin:0}
button{font:inherit;font-weight:600;min-height:2.75rem;padding:.5rem 1rem;border-radius:.5rem;border:1px solid var(--line);background:var(--card);color:var(--text);cursor:pointer}
button:hover{border-color:var(--accent)}
button:disabled{opacity:.6;cursor:default}
button.primary{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
button.danger{color:var(--bad);border-color:var(--bad)}
button.small{min-height:2.5rem;padding:.25rem .7rem;font-size:.85rem}
button:focus-visible,a:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.note{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--ok);border-radius:.6rem;padding:.75rem 1rem;margin-top:1rem}
.note.warn{border-left-color:var(--warn)}.note.bad{border-left-color:var(--bad)}
.note ol{margin-bottom:0}
summary{cursor:pointer;font-weight:600;padding:.4rem 0}
.groups{display:grid;grid-template-columns:repeat(auto-fill,minmax(15rem,1fr));gap:.5rem;margin-top:.5rem}
.group{background:var(--soft);border-radius:.5rem;padding:.55rem .7rem;min-width:0}
.song{display:flex;justify-content:space-between;gap:.75rem;font-size:.9rem}
.song span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.song b{font-weight:400;color:var(--muted);font-variant-numeric:tabular-nums}
.song.lead span{font-weight:700}.song.lead b{font-weight:700;color:var(--accent)}
.rows{list-style:none;margin:0;padding:0}
.rows li{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem .75rem;padding:.6rem 0;border-top:1px solid var(--line)}
.rows .what{flex:1 1 12rem;min-width:0;overflow-wrap:anywhere}
.rows .what b{display:block}
.count{background:var(--soft);border-radius:999px;padding:.1rem .6rem;font-size:.85rem;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.login{max-width:26rem;margin:3rem auto 0}
label{font-weight:600}
input[type=password]{display:block;font:inherit;width:100%;padding:.6rem .75rem;margin:.3rem 0 .9rem;border:1px solid var(--line);border-radius:.5rem;background:var(--bg);color:var(--text)}
`;

/**
 * The page allows nothing from anywhere else: no outside scripts, images or frames, only its own
 * forms and the one script above (by nonce). Even if a song title carried markup, it couldn't run.
 */
function page(body: string, status = 200) {
	const nonce = randomBytes(16).toString("base64");
	return new NextResponse(
		`<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Şarkını Seç · Yönetim</title><style>${STYLE}</style><body><div class="wrap">${body}</div><script nonce="${nonce}">${SUBMIT_ONCE}</script></body></html>`,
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

const TITLE = "<h1>Şarkını Seç · Yönetim</h1>";

type OwnerAction =
	| "start"
	| "close"
	| "clear-recent"
	| "clear-suggestions"
	| "delete-suggestion"
	| "suggestions-off"
	| "suggestions-on"
	| "logout";

function button(
	action: OwnerAction,
	label: string,
	options: { confirm?: string; look?: string; fields?: Record<string, string> } = {},
) {
	const fields = Object.entries({ action, ...options.fields })
		.map(([name, value]) => `<input type="hidden" name="${name}" value="${escapeHtml(value)}">`)
		.join("");
	const confirmAttr = options.confirm ? ` data-confirm="${escapeHtml(options.confirm)}"` : "";
	const classAttr = options.look ? ` class="${options.look}"` : "";
	return (
		`<form method="post" data-once${confirmAttr}>` +
		`${fields}<button type="submit"${classAttr}>${label}</button></form>`
	);
}

/** The bar every signed-in page starts with. */
const topBar = () =>
	`<div class="top">${TITLE}<div class="actions">` +
	`<a href="/calma-listesi-olustur" target="_blank" rel="noopener">Sayfayı aç ↗</a>` +
	`${button("logout", "Çıkış yap", { look: "small" })}</div></div>`;

type NoteKind = "ok" | "warn" | "bad";
function note(html: string, kind: NoteKind = "ok") {
	const className = kind === "ok" ? "note" : `note ${kind}`;
	return `<div class="${className}" role="status">${html}</div>`;
}

const istanbulTime = (at: number | string) =>
	new Date(at).toLocaleString("tr-TR", {
		timeZone: "Europe/Istanbul",
		dateStyle: "short",
		timeStyle: "short",
	});

function loginPage(message = "", status = 200) {
	if (ownerKey().tooShort) {
		return page(
			`<div class="card login">${TITLE}<p>Yönetim kapalı: <code>DJ_ADMIN_TOKEN</code> en az ${MIN_ADMIN_TOKEN_LENGTH} karakter olmalı.</p></div>`,
			503,
		);
	}
	return page(
		`<div class="card login">${TITLE}` +
			(message ? note(`<b>${escapeHtml(message)}</b>`, "bad") : "") +
			`<form method="post" data-once style="margin-top:1rem">` +
			`<input type="hidden" name="action" value="login">` +
			// Lets a password manager save the key under a name.
			`<input type="text" name="username" value="dj-yonetim" autocomplete="username" hidden>` +
			`<label>Yönetim anahtarı<input type="password" name="token" autocomplete="current-password" required autofocus></label>` +
			`<button type="submit" class="primary">Giriş yap</button></form>` +
			`<p class="muted">Anahtar adres çubuğuna yazılmaz: orada tarayıcı geçmişinde ve sunucu kayıtlarında kalırdı. Oturum 12 saat açık kalır.</p></div>`,
		status,
	);
}

/** Which Spotify account is connected, and whether it owns both playlists. */
async function spotifySection(): Promise<string> {
	const card = (badge: string, body: string) =>
		`<section class="card"><div class="head"><h2>Spotify</h2>${badge}</div>${body}</section>`;
	let status: Awaited<ReturnType<typeof getSpotifyStatus>>;
	try {
		status = await getSpotifyStatus();
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		return card(
			`<span class="badge warn">Ulaşılamadı</span>`,
			`<p>⚠ Spotify'a ulaşılamadı: <small>${escapeHtml(message)}</small></p>`,
		);
	}
	if (!status) return "";
	if (!status.account) {
		return card(
			`<span class="badge warn">Bağlı değil</span>`,
			`<p>⚠ Spotify bağlı değil. <a href="/api/dj/spotify/login">Spotify hesabını bağla</a></p>`,
		);
	}
	const { account } = status;
	let allOwned = true;
	const line = (label: string, info: typeof status.source, needs: string) => {
		if ("error" in info) {
			allOwned = false;
			return `<li>${label}: ⚠ okunamadı <small>(${escapeHtml(info.error)})</small></li>`;
		}
		const owned = info.ownerId === account.id;
		if (!owned) allOwned = false;
		const count = info.total === null ? "" : ` · ${info.total} şarkı`;
		const mark = owned ? "✓" : `⚠ bağlı hesaba ait değil; ${needs}`;
		return `<li>${label}: <b>${escapeHtml(info.name)}</b>${count} · sahibi ${escapeHtml(info.ownerName)} ${mark}</li>`;
	};
	const lines =
		`<li>Bağlı hesap: <b>${escapeHtml(account.name)}</b> <small>(${escapeHtml(account.id)})</small></li>` +
		line(
			"Kaynak liste",
			status.source,
			"Spotify bu listenin şarkılarını yalnızca sahibine ya da ortak düzenleyenlere veriyor",
		) +
		line("Hedef liste", status.target, "şarkı eklenemez");
	return card(
		allOwned ? `<span class="badge on">Bağlı</span>` : `<span class="badge warn">Kontrol et</span>`,
		`<ul>${lines}</ul><p><small><a href="/api/dj/spotify/login">Spotify hesabını yeniden bağla</a></small></p>`,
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

/** The state of voting, with the button that fits it. */
function votingSection(state: DjState) {
	const round = state.round;
	if (!round) {
		return (
			`<section class="card"><div class="head"><h2>Oylama</h2><span class="badge off">Kapalı</span></div>` +
			"<p>Şu an açık oylama yok; sayfa ziyaretçilere de bunu söylüyor.</p>" +
			`<div class="actions">${button("start", "Oylamayı başlat", { look: "primary" })}</div>` +
			`<p class="muted">80 yeni şarkı çekilir ve 20 dörtlü gruba ayrılır. Oylama siz bitirene kadar açık kalır; bitirince her grubun kazananı listeye eklenir.</p>` +
			"</section>"
		);
	}
	// One box per group; the current leader is bold.
	const groups = round.groups
		.map((group, index) => {
			const top = Math.max(0, ...Object.values(group.counts));
			const songs = group.songs
				.map((song) => {
					const count = group.counts[song.id] ?? 0;
					const lead = top > 0 && count === top;
					return `<div class="song${lead ? " lead" : ""}"><span>${escapeHtml(song.title)}</span><b>${count}</b></div>`;
				})
				.join("");
			return `<div class="group"><h3>Grup ${index + 1}</h3>${songs}</div>`;
		})
		.join("");
	const voted = round.groups.filter((group) => group.total > 0).length;
	const votedGroups = `${voted} / ${round.groups.length}`;
	const stat = (value: string | number, label: string) =>
		`<div class="stat"><b>${value}</b><span>${label}</span></div>`;
	return (
		`<section class="card"><div class="head"><h2>Oylama</h2><span class="badge on">Açık</span></div>` +
		`<div class="stats">${stat(round.total, "oy")}${stat(votedGroups, "oy alan grup")}` +
		`${round.openedAt ? stat(escapeHtml(istanbulTime(round.openedAt)), "başladı") : ""}</div>` +
		`<div class="actions">${button("close", "Oylamayı bitir", {
			look: "danger",
			confirm: "Oylama şimdi bitsin mi? Her grupta en çok oy alan şarkı listeye eklenir.",
		})}</div>` +
		`<p class="muted">Bitirince her grubun kazananı, grup sırasıyla hedef çalma listesine eklenir. Oy almayan gruplar atlanır. Yeni oylama, siz başlatana kadar açılmaz.</p>` +
		`<details open><summary>Gruplar (${round.groups.length})</summary><div class="groups">${groups}</div></details>` +
		"</section>"
	);
}

/** What the public page lists under "Son eklenenler", with a button to empty it. */
function recentSection(state: DjState) {
	const head = `<section class="card"><div class="head"><h2>Son eklenenler</h2><span class="count">${state.recent.length}</span></div>`;
	if (state.recent.length === 0) {
		return `${head}<p class="muted">Liste boş; sayfada “Henüz şarkı eklenmedi.” yazıyor.</p></section>`;
	}
	const rows = state.recent
		.map(
			(winner) =>
				`<li><span class="what"><b>${escapeHtml(winner.title)}</b><small>${escapeHtml(winner.artist)}</small></span></li>`,
		)
		.join("");
	return (
		head +
		`<p>Sayfada ${state.recent.length} şarkı görünüyor.</p>` +
		`<ul class="rows">${rows}</ul>` +
		`<div class="actions">${button("clear-recent", "Son eklenenleri sıfırla", {
			look: "danger",
			confirm: "“Son eklenenler” listesi boşaltılsın mı? Şarkılar Spotify çalma listesinde kalır.",
		})}</div>` +
		`<p class="muted">Yalnızca sayfadaki “Son eklenenler” kutusu boşalır. Şarkılar Spotify çalma listesinde kalır ve kazanmış şarkılar yine tekrar çekilmez. Sonraki oylamanın kazananları listede yeniden görünür.</p>` +
		"</section>"
	);
}

interface SuggestionBox {
	open: boolean;
	list: DjSuggestion[];
}

function suggestionRow(suggestion: DjSuggestion) {
	const query = encodeURIComponent(`${suggestion.title} ${suggestion.artist}`);
	const search = `https://open.spotify.com/search/${query}`;
	const when = suggestion.at ? ` · ${escapeHtml(istanbulTime(suggestion.at))}` : "";
	return (
		`<li><span class="what"><b>${escapeHtml(suggestion.title)}</b>` +
		`<small>${escapeHtml(suggestion.artist)}${when}</small></span>` +
		`<span class="count" title="Öneren ağ sayısı">${suggestion.count} kez</span>` +
		`<a href="${escapeHtml(search)}" target="_blank" rel="noopener noreferrer">Spotify'da ara ↗</a>` +
		button("delete-suggestion", "Sil", {
			look: "small danger",
			fields: { key: suggestion.key },
			confirm: `“${suggestion.title}” önerisi silinsin mi?`,
		}) +
		"</li>"
	);
}

/** The suggestions, most suggested first, or a line saying there are none. */
function suggestionList(list: DjSuggestion[]) {
	if (list.length === 0) return `<p class="muted">Henüz öneri yok.</p>`;
	const full =
		list.length >= MAX_SUGGESTIONS ? " · <b>kutu dolu</b>: yeni şarkılar kabul edilmiyor" : "";
	const rows = list.map(suggestionRow).join("");
	return `<p>${list.length} şarkı önerildi${full}. En çok önerilen en üstte.</p><ul class="rows">${rows}</ul>`;
}

/** Songs visitors asked for under "Şarkı öner". Only this page shows them. */
function suggestionsSection(box: SuggestionBox | null) {
	if (!box) return "";
	const { open, list } = box;
	return (
		`<section class="card" id="oneriler"><div class="head"><h2>Şarkı önerileri</h2>` +
		`<span class="badge ${open ? "on" : "off"}">${open ? "Açık" : "Kapalı"}</span></div>` +
		suggestionList(list) +
		`<div class="actions" style="margin-top:.75rem">` +
		(list.length > 0
			? button("clear-suggestions", "Önerileri sıfırla", {
					look: "danger",
					confirm: `${list.length} önerinin hepsi silinsin mi? Geri alınamaz.`,
				})
			: "") +
		(open
			? button("suggestions-off", "Önerileri kapat", {
					confirm: "Öneri kutusu kapatılsın mı? Sayfadan kalkar; mevcut öneriler silinmez.",
				})
			: button("suggestions-on", "Önerileri aç", { look: "primary" })) +
		"</div>" +
		`<p class="muted">Öneriler yalnızca burada görünür; sayfada yayımlanmaz. Bir ağ günde en çok 10 öneri gönderebilir ve aynı şarkıyı bir kez sayar; kutu en çok ${MAX_SUGGESTIONS} şarkı alır. “Sıfırla” hepsini siler ve sınırları baştan başlatır. “Kapat” kutuyu sayfadan kaldırır (diğer sunucularda bir dakika sürebilir).</p>` +
		"</section>"
	);
}

async function loadSuggestionBox(): Promise<SuggestionBox | null> {
	const suggestions = getSuggestions();
	if (!suggestions) return null;
	const [open, list] = await Promise.all([suggestions.isOpen(), suggestions.list()]);
	return { open, list };
}

/** The whole signed-in page: what just happened (if anything), then every section. */
async function dashboard(state: DjState, message = "", status = 200) {
	const [spotify, box] = await Promise.all([spotifySection(), loadSuggestionBox()]);
	return page(
		topBar() +
			message +
			votingSection(state) +
			suggestionsSection(box) +
			recentSection(state) +
			spotify,
		status,
	);
}

const notSetUp = () =>
	page(`${topBar()}${note("Oylama henüz kurulmadı: ayarlar eksik.", "warn")}`, 503);

export async function GET(request: NextRequest) {
	if (!djConfig().adminToken) return notFound();
	// Old links carried the key in the address (?token=…). It is no longer read, and it shouldn't
	// stay on screen either.
	if (request.nextUrl.search) return backToPage();
	if (!signedIn(request)) return loginPage();

	const dj = getDj();
	if (!dj) return notSetUp();
	return dashboard(await dj.getState());
}

function logAction(name: string, details: unknown) {
	// biome-ignore lint/suspicious/noConsole: owner actions are logged for troubleshooting
	console.info(`[dj] ${name}`, JSON.stringify(details));
}

function logIn(form: FormData | null, secure: boolean) {
	const { key } = ownerKey();
	const given = form?.get("token");
	if (!key || typeof given !== "string" || !safeEqual(given.trim(), key)) {
		return loginPage("Anahtar hatalı.", 401);
	}
	const response = backToPage();
	response.cookies.set(ADMIN_COOKIE, createAdminSession(key), {
		httpOnly: true,
		sameSite: "strict",
		secure,
		path: "/api/dj",
		maxAge: ADMIN_SESSION_SECONDS,
	});
	return response;
}

function logOut() {
	const response = backToPage();
	response.cookies.delete({ name: ADMIN_COOKIE, path: "/api/dj" });
	return response;
}

function startMessage(result: StartResult): string {
	if (result.started) {
		return `Oylama başladı ✓ <small>(kaynak listeden ${result.poolSize} şarkı okundu; ${result.groups} grup)</small>`;
	}
	if (result.reason === "no-songs") {
		return `Oylama başlatılamadı: kaynak listeden ${result.poolSize} şarkı okundu, ama yeni grup kurmaya yetecek şarkı kalmadı (kazanmış ve bir önceki oylamada çıkmış şarkılar tekrar çekilmez).`;
	}
	if (result.reason === "already-open") return "Zaten açık bir oylama var.";
	return "Başka bir istek şu an oylama açıyor; birkaç saniye sonra yenileyin.";
}

async function startVoting(dj: Dj) {
	let result: Awaited<ReturnType<typeof dj.startRound>>;
	try {
		result = await dj.startRound();
	} catch (error) {
		// biome-ignore lint/suspicious/noConsole: owner actions are logged for troubleshooting
		console.error("[dj] start failed", error);
		return dashboard(
			await dj.getState(),
			note(`<b>Oylama başlatılamadı.</b><p>${startError(error)}</p>`, "bad"),
			502,
		);
	}
	logAction("start", { ...result, state: undefined });
	return dashboard(
		result.state,
		note(`<b>${startMessage(result)}</b>`, result.started ? "ok" : "warn"),
	);
}

type ClosedRound = Extract<CloseNowResult, { closed: number }>;

/** What happened on Spotify when the round ended. */
function closeSpotifyLine(result: ClosedRound, onSpotify: number): string {
	if (result.winners.length === 0) return "Hiç oy yoktu; listeye şarkı eklenmedi.";
	if (onSpotify === 0) return "Demo şarkıları: Spotify'a eklenmez.";
	if (result.added) return `${onSpotify} şarkı Spotify çalma listesine eklendi ✓`;
	const reason = result.spotifyError ? ` <small>(${escapeHtml(result.spotifyError)})</small>` : "";
	return `Spotify'a eklenemedi; sırada bekliyor ve sonraki istekte yeniden denenecek.${reason}`;
}

async function closeVoting(dj: Dj) {
	const result = await dj.closeNow();
	logAction("close", {
		closed: result.closed,
		winners: result.closed === null ? null : result.winners.length,
		added: result.closed === null ? null : result.added,
		spotifyError: result.closed === null ? null : result.spotifyError,
	});
	if (result.closed === null) {
		return dashboard(result.state, note("Açık oylama yoktu; hiçbir şey değişmedi.", "warn"));
	}
	const { winners } = result;
	const onSpotify = winners.filter((song) => song.spotifyId).length;
	const waiting = winners.length > 0 && onSpotify > 0 && !result.added;
	const list = winners
		.map((song) => `<li>${escapeHtml(song.title)} · ${escapeHtml(song.artist)}</li>`)
		.join("");
	return dashboard(
		result.state,
		note(
			`<h2>Oylama bitti</h2><p>${closeSpotifyLine(result, onSpotify)}</p>` +
				(list ? `<p>Grup kazananları:</p><ol>${list}</ol>` : ""),
			waiting ? "warn" : "ok",
		),
	);
}

async function clearRecent(dj: Dj) {
	const result = await dj.clearRecent();
	logAction("clear-recent", { cleared: result.cleared });
	const text =
		result.cleared > 0
			? `“Son eklenenler” sıfırlandı ✓ <small>(sayfadan ${result.cleared} şarkı kalktı; Spotify çalma listesi değişmedi)</small>`
			: "“Son eklenenler” zaten boştu.";
	return dashboard(result.state, note(`<b>${text}</b>`));
}

async function clearSuggestions(dj: Dj, suggestions: Suggestions) {
	const cleared = await suggestions.clear();
	suggestLimits.reset();
	logAction("clear-suggestions", { cleared });
	const text =
		cleared > 0
			? `Öneriler sıfırlandı ✓ <small>(${cleared} öneri silindi; gönderim sınırları baştan başladı)</small>`
			: "Öneri kutusu zaten boştu; gönderim sınırları baştan başladı.";
	return dashboard(await dj.getState(), note(`<b>${text}</b>`));
}

async function deleteSuggestion(dj: Dj, suggestions: Suggestions, form: FormData | null) {
	const key = form?.get("key");
	const removed = typeof key === "string" && key.length <= 200 && (await suggestions.remove(key));
	return dashboard(
		await dj.getState(),
		removed
			? note("<b>Öneri silindi ✓</b>")
			: note("Öneri bulunamadı; zaten silinmiş olabilir.", "warn"),
	);
}

async function switchSuggestions(dj: Dj, suggestions: Suggestions, open: boolean) {
	if (open) await suggestions.open();
	else await suggestions.close();
	suggestionsOpen.clear();
	logAction("suggestions", { open });
	return dashboard(
		await dj.getState(),
		note(
			open
				? "<b>Öneri kutusu açıldı ✓</b>"
				: "<b>Öneri kutusu kapatıldı ✓</b> <small>(mevcut öneriler duruyor)</small>",
		),
	);
}

/** The suggestion box's own buttons. Null when the action isn't one of them, or there's no box. */
function suggestionAction(
	action: FormDataEntryValue | null | undefined,
	dj: Dj,
	form: FormData | null,
) {
	const suggestions = getSuggestions();
	if (!suggestions) return null;
	if (action === "clear-suggestions") return clearSuggestions(dj, suggestions);
	if (action === "delete-suggestion") return deleteSuggestion(dj, suggestions, form);
	if (action === "suggestions-off" || action === "suggestions-on") {
		return switchSuggestions(dj, suggestions, action === "suggestions-on");
	}
	return null;
}

/** The buttons that change voting or the suggestion box. Null for an unknown action. */
function ownerAction(action: FormDataEntryValue | null | undefined, dj: Dj, form: FormData | null) {
	if (action === "start") return startVoting(dj);
	if (action === "close") return closeVoting(dj);
	if (action === "clear-recent") return clearRecent(dj);
	return suggestionAction(action, dj, form);
}

export async function POST(request: NextRequest) {
	const config = djConfig();
	if (!config.adminToken) return notFound();
	// Only this page's own forms: a form on another site can't sign in or press a button here.
	if (isCrossSite(request.headers, request.nextUrl.host)) {
		return page(`<div class="card login">${TITLE}<p>Geçersiz istek.</p></div>`, 403);
	}

	const form = await request.formData().catch(() => null);
	const action = form?.get("action");

	if (action === "login") return logIn(form, config.production);
	if (!signedIn(request)) {
		return loginPage("Oturum kapalı ya da süresi doldu; yeniden giriş yapın.", 401);
	}
	if (action === "logout") return logOut();

	const dj = getDj();
	if (!dj) return notSetUp();
	// Starting or ending a round, emptying "Son eklenenler" or switching the suggestion box
	// changes what every visitor sees.
	sharedState.clear();

	const handled = ownerAction(action, dj, form);
	if (handled) return handled;
	return dashboard(await dj.getState(), note("Bilinmeyen işlem.", "bad"), 400);
}
