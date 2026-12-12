import { expect, type Page, test } from "@playwright/test";

// The owner page and the real vote endpoint, against the e2e server's demo mode
// (playwright.config.ts: DJ_DEMO and a made-up DJ_ADMIN_TOKEN). One flow, in order: the tests
// share the server's one round.
test.describe.configure({ mode: "serial" });

const OWNER_KEY = "playwright-owner-key-0123456789abcdef";
const ADMIN = "/api/dj/admin";

async function signIn(page: Page) {
	await page.goto(ADMIN);
	await page.getByLabel("Yönetim anahtarı").fill(OWNER_KEY);
	await page.getByRole("button", { name: "Giriş yap" }).click();
	await expect(page.getByRole("button", { name: "Çıkış yap" })).toBeVisible();
}

test("the owner key in the address no longer signs in, and doesn't stay in the address", async ({
	page,
}) => {
	const response = await page.goto(`${ADMIN}?token=${OWNER_KEY}`);
	expect(new URL(page.url()).search).toBe("");
	await expect(page.getByLabel("Yönetim anahtarı")).toBeVisible();
	await expect(page.getByRole("button", { name: /Oylamayı/ })).toHaveCount(0);

	// The page lets nothing in from elsewhere and can't be framed or cached.
	const headers = response?.headers() ?? {};
	expect(headers["content-security-policy"]).toMatch(/default-src 'none'.*frame-ancestors 'none'/);
	expect(headers["cache-control"]).toBe("no-store");
	expect(headers["referrer-policy"]).toBe("same-origin");
	expect(headers["x-frame-options"]).toBe("DENY");
});

test("a wrong key is refused; nothing works without signing in", async ({ page }) => {
	await page.goto(ADMIN);
	await page.getByLabel("Yönetim anahtarı").fill("not-the-key");
	await page.getByRole("button", { name: "Giriş yap" }).click();
	await expect(page.getByText("Anahtar hatalı.")).toBeVisible();

	const start = await page.request.post(ADMIN, { form: { action: "start" } });
	expect(start.status()).toBe(401);
	// The old way, with the key in the form, is gone too.
	const withKey = await page.request.post(ADMIN, { form: { action: "start", token: OWNER_KEY } });
	expect(withKey.status()).toBe(401);
	expect((await page.request.get("/api/dj/spotify/login")).status()).toBe(404);
	expect((await (await page.request.get("/api/dj/round")).json()).round).toBeNull();
});

test("the owner signs in with a form, gets a locked-down cookie, and runs a round", async ({
	page,
	context,
}) => {
	await signIn(page);

	const cookie = (await context.cookies()).find((c) => c.name === "dj_admin");
	expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Strict", path: "/api/dj" });
	expect(cookie?.value).not.toContain(OWNER_KEY);
	expect(await page.content()).not.toContain(OWNER_KEY);

	// Another site can't press the owner's buttons, even though the browser holds the cookie.
	const forged = await page.request.post(ADMIN, {
		form: { action: "start" },
		headers: { Origin: "https://evil.example", "Sec-Fetch-Site": "cross-site" },
	});
	expect(forged.status()).toBe(403);
	expect((await (await page.request.get("/api/dj/round")).json()).round).toBeNull();

	await page.getByRole("button", { name: "Oylamayı başlat" }).click();
	await expect(page.getByText("Oylama başladı ✓")).toBeVisible();
	await expect(page.getByRole("button", { name: "Oylamayı bitir" })).toBeVisible();
});

test("suggestions: clean song names only, within limits, and only the owner sees them", async ({
	page,
	request,
}) => {
	await signIn(page);
	page.on("dialog", (dialog) => void dialog.accept());
	// Left over from an earlier run against this server: emptying the box also starts the limits over.
	if (await page.getByRole("button", { name: "Önerileri sıfırla" }).count()) {
		await page.getByRole("button", { name: "Önerileri sıfırla" }).click();
		await expect(page.getByText("Öneriler sıfırlandı ✓")).toBeVisible();
	}

	const json = { "Content-Type": "application/json" };
	const suggest = (data: unknown, headers: Record<string, string> = json) =>
		request.post("/api/dj/suggest", { data, headers });
	const stomp = { title: "Playwright Stomp", artist: "Test Orchestra" };

	// Turned away before anything is stored.
	expect((await suggest(stomp, { ...json, Origin: "https://evil.example" })).status()).toBe(403);
	expect((await request.post("/api/dj/suggest", { form: stomp })).status()).toBe(415);
	expect((await suggest({ ...stomp, padding: "x".repeat(2000) })).status()).toBe(413);
	expect((await suggest({ ...stomp, note: "one more field" })).status()).toBe(400);
	for (const title of [
		"https://evil.example/x",
		"www.evil.example",
		"<img src=x onerror=alert(1)>",
		"Stomp 🎷🎷🎷",
		"a",
		"aaaaaaaaaa",
	]) {
		const refused = await suggest({ ...stomp, title });
		expect(refused.status()).toBe(400);
		expect(await refused.json()).toMatchObject({ ok: false, reason: "invalid", field: "title" });
	}

	// A real one: stored once, with no cookie; the same network repeating it changes nothing.
	const first = await suggest(stomp);
	expect(first.status()).toBe(200);
	expect(await first.json()).toEqual({ ok: true, duplicate: false, count: 1 });
	expect(first.headers()["set-cookie"]).toBeUndefined();
	const again = await suggest({ title: " playwright  STOMP! ", artist: "test orchestra" });
	expect(await again.json()).toEqual({ ok: true, duplicate: true, count: null });

	// The owner can turn the box off: the page hides it and nothing is taken.
	expect((await (await request.get("/api/dj/round")).json()).suggestOpen).toBe(true);
	await page.getByRole("button", { name: "Önerileri kapat" }).click();
	await expect(page.getByText("Öneri kutusu kapatıldı ✓")).toBeVisible();
	expect((await (await request.get("/api/dj/round")).json()).suggestOpen).toBe(false);
	const whileOff = await suggest({ title: "Closed Door Blues", artist: "Test Orchestra" });
	expect(whileOff.status()).toBe(410);
	await page.getByRole("button", { name: "Önerileri aç" }).click();
	await expect(page.getByText("Öneri kutusu açıldı ✓")).toBeVisible();

	// One network gets 10 a day (2 are used): the rest are refused.
	const statuses: number[] = [];
	for (const letter of "abcdefghij") {
		statuses.push((await suggest({ title: `Tune ${letter}x`, artist: "Test Band" })).status());
	}
	expect(statuses).toEqual([200, 200, 200, 200, 200, 200, 200, 200, 429, 429]);

	// Visitors are never shown what others suggested.
	expect(await (await request.get("/api/dj/round")).text()).not.toContain("Playwright Stomp");

	// The owner page lists them, with a search link it builds itself and nothing clickable from visitors.
	await page.goto(ADMIN);
	const box = page.locator("#oneriler");
	await expect(box.getByText("9 şarkı önerildi")).toBeVisible();
	const row = box.getByRole("listitem").filter({ hasText: "Playwright Stomp" });
	await expect(row).toContainText("Test Orchestra");
	await expect(row.getByRole("link", { name: /Spotify'da ara/ })).toHaveAttribute(
		"href",
		"https://open.spotify.com/search/Playwright%20Stomp%20Test%20Orchestra",
	);

	await row.getByRole("button", { name: "Sil" }).click();
	await expect(page.getByText("Öneri silindi ✓")).toBeVisible();
	await expect(page.locator("#oneriler").getByText("Playwright Stomp")).toHaveCount(0);
	await expect(page.locator("#oneriler").getByText("8 şarkı önerildi")).toBeVisible();

	// Emptying the box deletes everything and starts the limits over.
	await page.getByRole("button", { name: "Önerileri sıfırla" }).click();
	await expect(page.getByText("Öneriler sıfırlandı ✓")).toBeVisible();
	await expect(page.locator("#oneriler").getByText("Henüz öneri yok.")).toBeVisible();
	expect((await suggest(stomp)).status()).toBe(200);
	await page.goto(ADMIN);
	await page.getByRole("button", { name: "Önerileri sıfırla" }).click();
	await expect(page.getByText("Öneriler sıfırlandı ✓")).toBeVisible();
});

test("the vote endpoint turns away forged, oversized and repeated picks", async ({ request }) => {
	const state = await (await request.get("/api/dj/round")).json();
	const roundId: string = state.round.id;
	const songs: string[] = state.round.groups[0].songs.map((song: { id: string }) => song.id);
	const pick = { roundId, group: 0, songId: songs[0] };
	const json = { "Content-Type": "application/json" };

	const crossSite = await request.post("/api/dj/vote", {
		data: pick,
		headers: { ...json, Origin: "https://evil.example" },
	});
	expect(crossSite.status()).toBe(403);
	expect((await request.post("/api/dj/vote", { form: { roundId } })).status()).toBe(415);
	const huge = await request.post("/api/dj/vote", {
		data: { ...pick, padding: "x".repeat(2000) },
		headers: json,
	});
	expect(huge.status()).toBe(413);
	const wrongSong = await request.post("/api/dj/vote", {
		data: { ...pick, songId: "not-in-this-group" },
		headers: json,
	});
	expect(wrongSong.status()).toBe(400);

	// A real pick: counted once per device, with a cookie only this site's pages send.
	const first = await request.post("/api/dj/vote", { data: pick, headers: json });
	expect(first.status()).toBe(200);
	const cookie = (await request.storageState()).cookies.find((c) => c.name === "dj_voter");
	expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Strict", path: "/api/dj" });
	expect(cookie?.value).toMatch(/^[0-9a-f-]{36}$/);
	const again = await request.post("/api/dj/vote", {
		data: { ...pick, songId: songs[1] },
		headers: json,
	});
	expect(again.status()).toBe(409);
	expect((await again.json()).myVote).toBe(songs[0]);
});

test("one network can't stuff a group by posing as new devices", async ({
	playwright,
	baseURL,
}) => {
	const fresh = await playwright.request.newContext({ baseURL });
	const state = await (await fresh.get("/api/dj/round")).json();
	const pick = {
		roundId: state.round.id,
		group: 1,
		songId: state.round.groups[1].songs[0].id,
	};

	// No cookie is kept between these, so each one looks like a new device.
	const statuses: number[] = [];
	for (let n = 0; n < 10; n++) {
		const device = await playwright.request.newContext({ baseURL });
		const response = await device.post("/api/dj/vote", {
			data: pick,
			headers: { "Content-Type": "application/json" },
		});
		statuses.push(response.status());
		await device.dispose();
	}
	expect(statuses).toEqual([200, 200, 200, 200, 200, 200, 200, 200, 429, 429]);

	const after = await (await fresh.get("/api/dj/round")).json();
	// The CDN-style cache may lag a few seconds; the count never passes the cap.
	expect(after.round.groups[1].counts[pick.songId]).toBeLessThanOrEqual(8);
	await fresh.dispose();
});

test("the owner ends the round and signs out", async ({ page }) => {
	await signIn(page);
	page.on("dialog", (dialog) => void dialog.accept());
	await page.getByRole("button", { name: "Oylamayı bitir" }).click();
	await expect(page.getByRole("heading", { name: "Oylama bitti" })).toBeVisible();

	// The round had picks, so its winners are listed under "Son eklenenler"; the owner empties it.
	const before = (await (await page.request.get("/api/dj/round")).json()) as { recent: unknown[] };
	expect(before.recent.length).toBeGreaterThan(0);
	await page.getByRole("button", { name: "Son eklenenleri sıfırla" }).click();
	await expect(page.getByText("“Son eklenenler” sıfırlandı ✓")).toBeVisible();
	await expect(page.getByRole("button", { name: "Son eklenenleri sıfırla" })).toHaveCount(0);
	const after = (await (await page.request.get("/api/dj/round")).json()) as { recent: unknown[] };
	expect(after.recent).toEqual([]);

	await page.getByRole("button", { name: "Çıkış yap" }).click();
	await expect(page.getByLabel("Yönetim anahtarı")).toBeVisible();
	expect((await page.request.post(ADMIN, { form: { action: "start" } })).status()).toBe(401);
});
