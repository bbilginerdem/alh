import { expect, type Page, test } from "@playwright/test";

const song = (group: number, n: number, bpm: number | null = 188) => ({
	id: `g${group}s${n}`,
	title: `Tune ${group}-${n}`,
	artist:
		n === 3 ? "Ella Fitzgerald and Her Savoy Eight, Chick Webb and His Orchestra" : "Count Basie",
	duration: 190,
	bpm,
	coverUrl: null,
	spotifyId: `4uLU6hMCjMI75M1A2tKUQ${group}${n}`,
});

const GROUPS = [0, 1, 2].map((g) => [1, 2, 3, 4].map((n) => song(g, n, n === 4 ? null : 188)));

function openState(counts: Record<string, number> = {}) {
	const groups = GROUPS.map((songs) => {
		const groupCounts = Object.fromEntries(songs.map((s) => [s.id, counts[s.id] ?? 0]));
		const total = Object.values(groupCounts).reduce((sum, n) => sum + n, 0);
		return { songs, counts: groupCounts, total };
	});
	return {
		status: "open",
		round: {
			id: "12-abc",
			number: 12,
			groups,
			total: groups.reduce((sum, g) => sum + g.total, 0),
			openedAt: "2026-12-03T09:00:00.000Z",
		},
		recent: [{ round: 11, title: "Capitol Idea", artist: "Tommy Dorsey" }],
		playlistUrl: "https://open.spotify.com/playlist/test",
		serverTime: new Date().toISOString(),
	};
}

async function mockRound(page: Page, state: unknown) {
	await page.route("**/api/dj/round", (route) => route.fulfill({ json: state }));
}

const pickButtons = (page: Page) => page.getByRole("button", { name: /^Seç:/ });

test.beforeEach(async ({ context, baseURL }) => {
	await context.addCookies([{ name: "cookie_consent", value: "declined", url: baseURL }]);
});

test("shows one group of 4 with progress, the explanation and recent winners; not indexed", async ({
	page,
}) => {
	await mockRound(page, openState({ g0s2: 6, g1s1: 8 }));
	await page.goto("/calma-listesi-olustur");

	await expect(page.getByRole("heading", { name: "Şarkını Seç" })).toBeVisible();
	await expect(pickButtons(page)).toHaveCount(4);
	await expect(page.getByText("/ 3", { exact: false })).toBeVisible();
	await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
	await expect(page.getByText("Oylama açık · 14 oy")).toBeVisible();
	// The round's number and start date aren't shown.
	await expect(page.getByText(/Tur #|başlangıç|3 Aralık/)).toHaveCount(0);
	await expect(page.getByText("188 BPM")).toHaveCount(3);
	await expect(page.getByRole("heading", { name: "Nasıl çalışır?" })).toBeVisible();
	await expect(page.getByText("Capitol Idea").last()).toBeVisible();
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("credits Spotify: logo by the songs and a link back to each track", async ({ page }) => {
	await mockRound(page, openState());
	await page.goto("/calma-listesi-olustur");

	const logo = page.getByRole("img", { name: "Spotify" });
	await expect(logo).toBeVisible();
	expect((await logo.boundingBox())?.width).toBeGreaterThanOrEqual(70);

	const links = page.getByRole("link", { name: "Spotify'da dinle" });
	await expect(links).toHaveCount(4);
	await expect(links.first()).toHaveAttribute("href", /^https:\/\/open\.spotify\.com\/track\//);
});

// Stands in for Spotify's iFrame API script: makes the player iframe and lets the test play it.
const FAKE_IFRAME_API = `
window.__spotify = { plays: 0, paused: 0, restarts: 0, emit: () => {} };
window.onSpotifyIframeApiReady({
	createController(element, options, callback) {
		const iframe = document.createElement("iframe");
		iframe.src = "https://open.spotify.com/embed/track/" + options.uri.split(":").pop();
		element.replaceWith(iframe);
		const listeners = {};
		const controller = {
			addListener(name, fn) { (listeners[name] ||= []).push(fn); },
			play() { window.__spotify.plays++; window.__spotify.emit(0, false); },
			pause() { window.__spotify.paused++; },
			playFromStart() { window.__spotify.restarts++; },
			destroy() { iframe.remove(); },
		};
		window.__spotify.emit = (position, isPaused) =>
			(listeners.playback_update || []).forEach((fn) =>
				fn({ data: { position, isPaused, duration: 190000, isBuffering: false } }));
		callback(controller);
		(listeners.ready || []).forEach((fn) => fn());
	},
});`;

test("one tap on ▶ loads Spotify's player and starts it; everyone is stopped at 30 seconds", async ({
	page,
}) => {
	await mockRound(page, openState());
	let scriptLoads = 0;
	await page.route("**/embed/iframe-api/v1", (route) => {
		scriptLoads++;
		return route.fulfill({ body: FAKE_IFRAME_API, contentType: "application/javascript" });
	});
	await page.route("**/embed/track/**", (route) =>
		route.fulfill({ body: "<html></html>", contentType: "text/html" }),
	);
	await page.goto("/calma-listesi-olustur");

	await expect(pickButtons(page)).toHaveCount(4);
	await expect(page.locator("iframe")).toHaveCount(0);
	expect(scriptLoads).toBe(0);

	await page
		.getByRole("button", { name: /dinle$/ })
		.first()
		.click();
	await expect(page.locator("iframe")).toHaveAttribute("src", /open\.spotify\.com\/embed\/track\//);
	expect(scriptLoads).toBe(1);

	// No second tap inside the player: the page starts it as soon as it's ready.
	await expect(page.locator('[data-preview-status="playing"]')).toHaveCount(1);
	expect(
		await page.evaluate(
			() => (window as unknown as { __spotify: { plays: number } }).__spotify.plays,
		),
	).toBe(1);

	// A Premium listener's player keeps going past 0:30: the page pauses it.
	await page.evaluate(() => {
		const spotify = (
			window as unknown as { __spotify: { emit: (p: number, paused: boolean) => void } }
		).__spotify;
		spotify.emit(15_000, false);
		spotify.emit(30_400, false);
	});
	await expect(page.getByText("30 saniyelik önizleme bitti.")).toBeVisible();
	expect(
		await page.evaluate(
			() => (window as unknown as { __spotify: { paused: number } }).__spotify.paused,
		),
	).toBe(1);

	// Pressing play again starts over from 0:00 instead of carrying on.
	await page.evaluate(() =>
		(
			window as unknown as { __spotify: { emit: (p: number, paused: boolean) => void } }
		).__spotify.emit(30_500, false),
	);
	expect(
		await page.evaluate(
			() => (window as unknown as { __spotify: { restarts: number } }).__spotify.restarts,
		),
	).toBe(1);

	await page.getByRole("button", { name: "Önizlemeyi kapat" }).click();
	await expect(page.locator("iframe")).toHaveCount(0);
});

// Stands in for Privacy Badger, which blocks spotify.com by default: while Spotify is blocked it
// swaps Spotify embeds for an "allow" box; allowing puts the embed back, which reloads it.
const FAKE_PRIVACY_BADGER = `
window.__badger = { blocked: true, swapped: [] };
new MutationObserver((records) => {
	if (!window.__badger.blocked) return;
	for (const record of records) {
		for (const node of record.addedNodes) {
			if (node instanceof HTMLIFrameElement && node.src.startsWith("https://open.spotify.com/embed")) {
				const box = document.createElement("div");
				box.textContent = "Privacy Badger has replaced this Spotify Player widget";
				node.replaceWith(box);
				window.__badger.swapped.push([box, node]);
			}
		}
	}
}).observe(document, { childList: true, subtree: true });
window.__badger.allow = () => {
	window.__badger.blocked = false;
	for (const [box, frame] of window.__badger.swapped) box.replaceWith(frame);
	window.__badger.swapped = [];
};`;

test("when a blocker stops Spotify, its allow box shows, and allowing opens the 30-second player", async ({
	page,
}) => {
	await mockRound(page, openState());
	let spotifyAllowed = false;
	await page.route("**/embed/iframe-api/v1", (route) =>
		spotifyAllowed
			? route.fulfill({ body: FAKE_IFRAME_API, contentType: "application/javascript" })
			: route.abort("blockedbyclient"),
	);
	await page.route("**/embed/track/**", (route) =>
		route.fulfill({ body: "<html></html>", contentType: "text/html" }),
	);
	await page.addInitScript(FAKE_PRIVACY_BADGER);
	await page.goto("/calma-listesi-olustur");

	await page
		.getByRole("button", { name: /dinle$/ })
		.first()
		.click();
	await expect(
		page.getByText("Privacy Badger has replaced this Spotify Player widget"),
	).toBeVisible();
	await expect(page.getByText(/Spotify'a izin verirsen önizleme açılır/)).toBeVisible();
	await expect(page.locator("iframe")).toHaveCount(0);

	spotifyAllowed = true;
	await page.evaluate(() =>
		(window as unknown as { __badger: { allow: () => void } }).__badger.allow(),
	);

	await expect(page.locator('[data-preview-status="playing"]')).toHaveCount(1);
	await expect(page.locator("iframe")).toHaveCount(1);
	expect(await page.locator("iframe").getAttribute("inert")).toBeNull();
	await expect(page.getByText(/Spotify'a izin verirsen/)).toHaveCount(0);

	// It's the capped player.
	await page.evaluate(() =>
		(
			window as unknown as { __spotify: { emit: (p: number, paused: boolean) => void } }
		).__spotify.emit(30_400, false),
	);
	await expect(page.getByText("30 saniyelik önizleme bitti.")).toBeVisible();
});

test("'Müzik çalmıyor mu?' brings a missed allow box back, and says when music is ready", async ({
	page,
}) => {
	await mockRound(page, openState());
	let spotifyAllowed = false;
	await page.route("**/embed/iframe-api/v1", (route) =>
		spotifyAllowed
			? route.fulfill({ body: FAKE_IFRAME_API, contentType: "application/javascript" })
			: route.abort("blockedbyclient"),
	);
	await page.route("**/embed/track/**", (route) =>
		route.fulfill({ body: "<html></html>", contentType: "text/html" }),
	);
	await page.addInitScript(FAKE_PRIVACY_BADGER);
	await page.goto("/calma-listesi-olustur");

	const help = page.getByRole("button", { name: "Müzik çalmıyor mu?" });
	const box = page.getByText("Privacy Badger has replaced this Spotify Player widget");
	await help.click();
	await expect(box).toBeVisible();

	// Closed without allowing, it can be asked for again.
	await help.click();
	await expect(box).toHaveCount(0);
	await help.click();
	await expect(box).toBeVisible();

	spotifyAllowed = true;
	await page.evaluate(() =>
		(window as unknown as { __badger: { allow: () => void } }).__badger.allow(),
	);
	await expect(page.getByText(/^Müzik hazır/)).toBeVisible();
	await expect(page.locator("#dj-music-help")).toBeHidden();
	await expect(page.locator("iframe")).toHaveCount(0);
});

test("when Spotify stays blocked with no allow box, it says so and shows no player", async ({
	page,
}) => {
	await mockRound(page, openState());
	await page.route("**/embed/iframe-api/v1", (route) => route.abort("blockedbyclient"));
	await page.route("**/embed/track/**", (route) =>
		route.fulfill({ body: "<html></html>", contentType: "text/html" }),
	);
	await page.goto("/calma-listesi-olustur");

	await page
		.getByRole("button", { name: /dinle$/ })
		.first()
		.click();
	await expect(page.getByText(/^Önizleme açılamadı\./)).toBeVisible();
	await expect(page.locator("iframe")).toHaveCount(0);
});

test("picking walks through every group once, saving each pick, then shows a summary", async ({
	page,
}) => {
	await mockRound(page, openState());
	const sent: { roundId: string; group: number; songId: string }[] = [];
	await page.route("**/api/dj/vote", async (route) => {
		const body = route.request().postDataJSON();
		sent.push(body);
		await route.fulfill({ json: { ok: true, state: openState({ [body.songId]: 1 }) } });
	});
	await page.goto("/calma-listesi-olustur");

	// One tap per group: the next group comes in by itself, with nothing else to press.
	for (let step = 1; step <= 3; step++) {
		await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", String(step - 1));
		await expect(page.getByText(`${4 - step} grup kaldı`)).toBeVisible();
		await pickButtons(page).first().click();
	}

	await expect(page.getByText("Bitti! 3 seçimin kaydedildi.")).toBeVisible();
	await expect(page.getByRole("button", { name: "Arkadaşlarınla paylaş" })).toBeVisible();
	await expect(page.getByRole("link", { name: "Çalma listesini aç" })).toHaveAttribute(
		"href",
		"https://open.spotify.com/playlist/test",
	);
	expect(sent).toHaveLength(3);
	expect(sent.map((pick) => pick.group).sort()).toEqual([0, 1, 2]);
	expect(sent.every((pick) => pick.roundId === "12-abc")).toBe(true);
	expect(sent.every((pick) => pick.songId.startsWith(`g${pick.group}s`))).toBe(true);

	// Picks are remembered: a reload goes straight back to the summary.
	await page.reload();
	await expect(page.getByText("Bitti! 3 seçimin kaydedildi.")).toBeVisible();
});

test("after a pick every song's votes climb from 0, then the next group comes in", async ({
	page,
}) => {
	// Every song in a group has the same votes, so the order the visitor sees doesn't matter.
	const before = Object.fromEntries(GROUPS.flat().map((s) => [s.id, 20]));
	await mockRound(page, openState(before));
	await page.route("**/api/dj/vote", (route) => {
		const { songId } = route.request().postDataJSON();
		return route.fulfill({ json: { ok: true, state: openState({ ...before, [songId]: 21 }) } });
	});
	await page.goto("/calma-listesi-olustur");

	// No votes before picking: they would sway the choice.
	await expect(pickButtons(page)).toHaveCount(4);
	const votes = page.locator("[data-votes]");
	await expect(votes).toHaveCount(0);

	// Records every number each counter shows.
	await page.evaluate(() => {
		const seen: number[][] = [];
		(window as unknown as { __seen: number[][] }).__seen = seen;
		const read = () => {
			document.querySelectorAll("[data-votes]").forEach((el, index) => {
				seen[index] ??= [];
				seen[index].push(Number(el.textContent));
			});
			requestAnimationFrame(read);
		};
		read();
	});
	const group = await pickButtons(page).first().getAttribute("aria-label");
	await pickButtons(page).first().click();

	await expect(votes).toHaveText(["21", "20", "20", "20"]);
	await expect(page.getByText("✓ Seçtin · 21 oy")).toBeVisible();
	const widths = await page
		.locator("[data-vote-bar]")
		.evaluateAll((bars) => bars.map((bar) => Number.parseFloat((bar as HTMLElement).style.width)));
	expect(Math.round(widths.reduce((sum, width) => sum + width, 0))).toBe(100);
	expect(widths[0]).toBeGreaterThan(widths[1] ?? 100);

	// The numbers went up through values in between, and never down.
	const seen = await page.evaluate(() => (window as unknown as { __seen: number[][] }).__seen);
	for (const values of seen) {
		expect(values[0]).toBe(0);
		expect(new Set(values).size).toBeGreaterThan(5);
		expect(values).toEqual([...values].sort((a, b) => a - b));
	}

	// Nothing to press: the votes go and another group is in.
	await expect(votes).toHaveCount(0);
	await expect(pickButtons(page)).toHaveCount(4);
	expect(await pickButtons(page).first().getAttribute("aria-label")).not.toBe(group);
});

test("the old /dj address leads to the page", async ({ page }) => {
	await mockRound(page, openState());
	await page.goto("/dj");
	await expect(page).toHaveURL(/\/calma-listesi-olustur$/);
	await expect(pickButtons(page)).toHaveCount(4);
});

test("a pick that can't be saved brings its group back and says so", async ({ page }) => {
	await mockRound(page, openState());
	let fail = true;
	await page.route("**/api/dj/vote", async (route) => {
		if (fail) return route.fulfill({ status: 503, json: { ok: false, reason: "error" } });
		const body = route.request().postDataJSON();
		return route.fulfill({ json: { ok: true, state: openState({ [body.songId]: 1 }) } });
	});
	await page.goto("/calma-listesi-olustur");

	await pickButtons(page).first().click();
	await expect(page.getByText("Seçimin kaydedilemedi, tekrar dene.")).toBeVisible();
	await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
	await expect(page.getByText(/✓ Seçtin/)).toHaveCount(0);
	await expect(page.locator("[data-votes]")).toHaveCount(0);

	// Nothing was remembered for the failed pick, and picking again works.
	fail = false;
	await pickButtons(page).first().click();
	await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
});

test("a pick refused by the per-network cap moves on and says it wasn't counted", async ({
	page,
}) => {
	await mockRound(page, openState());
	await page.route("**/api/dj/vote", (route) =>
		route.fulfill({
			status: 429,
			json: { ok: false, reason: "network-limit", state: openState() },
		}),
	);
	await page.goto("/calma-listesi-olustur");

	await pickButtons(page).first().click();
	await expect(page.getByText(/bu seçimin sayılmadı/)).toBeVisible();
	await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
});

test("states its terms on the page: experiment, fair voting, data, Spotify", async ({ page }) => {
	await mockRound(page, openState());
	await page.goto("/calma-listesi-olustur");

	const terms = page.locator("#dj-kosullar");
	await expect(terms.getByRole("heading", { name: "Koşullar ve gizlilik" })).toBeVisible();
	await expect(terms).toContainText("Ödül, çekiliş ya da herhangi bir kazanç yoktur");
	await expect(terms).toContainText("Otomatik araçlarla ya da tekrar tekrar oy vererek");
	await expect(terms).toContainText("dj_voter");
	await expect(terms).toContainText("Öneriler sayfada yayımlanmaz");
	await expect(terms).toContainText("Spotify tarafından desteklenmemekte ve onaylanmamaktadır");
	await expect(
		terms.getByRole("link", { name: "Gizlilik Politikası", exact: true }),
	).toHaveAttribute("href", "/gizlilik-politikasi");
	await expect(terms.getByRole("link", { name: "Spotify Gizlilik Politikası" })).toHaveAttribute(
		"href",
		/^https:\/\/www\.spotify\.com\//,
	);

	// The pick area points at them.
	await expect(page.getByText("Seçim yaparak koşulları kabul etmiş olursun.")).toBeVisible();
	await expect(page.getByRole("link", { name: "koşulları" })).toHaveAttribute(
		"href",
		"#dj-kosullar",
	);
});

test("with no round running it says there is no voting right now", async ({ page }) => {
	await mockRound(page, { ...openState(), status: "closed", round: null });
	await page.goto("/calma-listesi-olustur");
	await expect(page.getByText("Şu an açık oylama yok.")).toBeVisible();
	await expect(page.getByRole("link", { name: "Çalma listesini aç" })).toHaveAttribute(
		"href",
		"https://open.spotify.com/playlist/test",
	);
	// The suggestion box only shows when the server says it is open.
	await expect(page.locator("#dj-oner")).toHaveCount(0);
	await expect(page.getByRole("link", { name: "Bu arada bir şarkı öner" })).toHaveCount(0);
});

const closedWithSuggestions = () => ({
	...openState(),
	status: "closed",
	round: null,
	suggestOpen: true,
});

test("suggesting a song plays the record, stamps the sleeve and files it in the visitor's own list", async ({
	page,
}) => {
	await mockRound(page, closedWithSuggestions());
	const sent: unknown[] = [];
	await page.route("**/api/dj/suggest", async (route) => {
		sent.push(route.request().postDataJSON());
		await route.fulfill({ json: { ok: true, duplicate: false, count: 3 } });
	});
	await page.goto("/calma-listesi-olustur");

	// With nothing to vote on, the page points at the box.
	await expect(page.getByRole("link", { name: "Bu arada bir şarkı öner" })).toHaveAttribute(
		"href",
		"#dj-oner",
	);
	const box = page.locator("#dj-oner");
	await expect(box.getByRole("heading", { name: "Şarkı öner" })).toBeVisible();
	const stage = box.locator("[data-phase]");
	await expect(stage).toHaveAttribute("data-phase", "idle");

	// Checked in the browser first: a link never leaves it.
	await box.getByLabel("Şarkı adı").fill("https://evil.example/x");
	await box.getByLabel("Sanatçı ya da orkestra").fill("Count Basie");
	await box.getByRole("button", { name: "Öner" }).click();
	await expect(box.getByRole("alert")).toHaveText(/Bağlantı ya da e-posta yazılamaz/);
	expect(sent).toHaveLength(0);

	// What is typed shows on the record sleeve.
	await box.getByLabel("Şarkı adı").fill("  Shiny   Stockings ");
	await expect(stage).toContainText("Shiny Stockings");
	await box.getByRole("button", { name: "Öner" }).click();
	await expect(stage).toHaveAttribute("data-phase", "pressing");
	await expect(
		box.getByText("Önerin alındı, teşekkürler! Bu şarkıyı 2 kişi daha önermiş."),
	).toBeVisible();
	await expect(stage.getByText("ÖNERİLDİ")).toBeVisible();
	// Cleaned text, and nothing but the two names.
	expect(sent).toEqual([{ title: "Shiny Stockings", artist: "Count Basie" }]);

	// The sleeve drops into the visitor's own list and the form is empty again.
	await expect(box.getByRole("listitem")).toContainText(["Shiny Stockings"]);
	await expect(stage).toHaveAttribute("data-phase", "idle");
	await expect(box.getByLabel("Şarkı adı")).toHaveValue("");
	await expect(box.getByLabel("Sanatçı ya da orkestra")).toHaveValue("");

	// It is remembered on this device.
	await page.reload();
	await expect(page.locator("#dj-oner").getByRole("listitem")).toContainText(["Count Basie"]);
});

test("a suggestion that isn't saved says why; at the day's limit the form is put away", async ({
	page,
}) => {
	await mockRound(page, closedWithSuggestions());
	let answer: { status: number; json: unknown } = {
		status: 503,
		json: { ok: false, reason: "error" },
	};
	await page.route("**/api/dj/suggest", (route) => route.fulfill(answer));
	await page.goto("/calma-listesi-olustur");

	const box = page.locator("#dj-oner");
	await box.getByLabel("Şarkı adı").fill("Splanky");
	await box.getByLabel("Sanatçı ya da orkestra").fill("Count Basie");
	await box.getByRole("button", { name: "Öner" }).click();
	await expect(box.getByText("Önerin kaydedilemedi, tekrar dene.")).toBeVisible();
	// Nothing was lost or listed: it can be sent again.
	await expect(box.getByLabel("Şarkı adı")).toHaveValue("Splanky");
	await expect(box.getByRole("listitem")).toHaveCount(0);

	// The server's own check wins over the browser's.
	answer = {
		status: 400,
		json: { ok: false, reason: "invalid", field: "artist", problem: "characters" },
	};
	await box.getByRole("button", { name: "Öner" }).click();
	await expect(box.getByRole("alert")).toHaveText(/Yalnızca harf, rakam/);

	answer = { status: 429, json: { ok: false, reason: "rate-limited" } };
	await box.getByRole("button", { name: "Öner" }).click();
	await expect(box.getByText("Bugünlük öneri hakkın doldu. Yarın yine bekleriz.")).toBeVisible();
	await expect(box.getByRole("button", { name: "Öner" })).toHaveCount(0);
});

test("the suggestion box fits a phone screen, after the songs and the recent winners", async ({
	page,
}) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await mockRound(page, { ...openState(), suggestOpen: true });
	await page.goto("/calma-listesi-olustur");

	const box = page.locator("#dj-oner");
	await expect(box).toBeVisible();
	const [songs, recent, suggest] = await Promise.all([
		pickButtons(page).first().boundingBox(),
		page.getByRole("heading", { name: "Son eklenenler" }).boundingBox(),
		box.boundingBox(),
	]);
	expect(recent?.y).toBeGreaterThan(songs?.y ?? Number.POSITIVE_INFINITY);
	expect(suggest?.y).toBeGreaterThan(recent?.y ?? Number.POSITIVE_INFINITY);
	expect(suggest?.x).toBeGreaterThanOrEqual(15);
	expect((suggest?.x ?? 0) + (suggest?.width ?? 0)).toBeLessThanOrEqual(375 - 15);
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBeLessThanOrEqual(0);
});

test("fits a phone screen with the short explanation on top", async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await mockRound(page, openState());
	await page.goto("/calma-listesi-olustur");

	await expect(pickButtons(page)).toHaveCount(4);
	await expect(
		page.getByText("Şarkılardan birini seç, oyları gör.", { exact: false }),
	).toBeVisible();
	await expect(page.getByRole("heading", { name: "Nasıl çalışır?" })).toBeHidden();

	await page.getByRole("button", { name: "Nasıl çalışır?" }).click();
	await expect(
		page
			.locator("#dj-how-it-works")
			.getByText("Her şarkının kaç oy aldığını görürsün", { exact: false }),
	).toBeVisible();

	// Let the cards' entrance animation finish, then check long names truncate instead of
	// widening the column (the layout clips overflow, so scrollWidth alone wouldn't catch it).
	const cards = page.getByRole("listitem").filter({ has: pickButtons(page) });
	await cards.evaluateAll(async (elements) => {
		const running = elements.flatMap((element) => element.getAnimations());
		// A cancelled animation isn't moving the card either.
		await Promise.all(running.map((animation) => animation.finished.catch(() => undefined)));
	});
	for (const item of await cards.all()) {
		const box = await item.boundingBox();
		expect(box?.x).toBeGreaterThanOrEqual(15);
		expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(375 - 15);
	}
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBeLessThanOrEqual(0);
});
