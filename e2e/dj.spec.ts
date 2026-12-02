import { expect, type Page, test } from "@playwright/test";

const song = (
	id: string,
	title: string,
	spotifyId: string | null = null,
	artist = "Count Basie",
	bpm: number | null = 188,
) => ({
	id,
	title,
	artist,
	duration: 190,
	bpm,
	coverUrl: null,
	spotifyId,
});

const SONGS = [
	song("s1", "Jumpin' at the Woodside", "4uLU6hMCjMI75M1A2tKUQC"),
	song("s2", "Savoy"),
	song("s3", "Flying Home"),
	song(
		"s4",
		"Whoa Babe",
		null,
		"Ella Fitzgerald and Her Savoy Eight, Chick Webb and His Orchestra",
	),
	song("s5", "Lady Be Good", null, "Count Basie", null),
];

function openState(counts: Record<string, number> = {}) {
	const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
	return {
		status: "open",
		round: {
			id: "12",
			number: 12,
			songs: SONGS,
			counts: Object.fromEntries(SONGS.map((s) => [s.id, counts[s.id] ?? 0])),
			total,
			deadline: new Date(Date.now() + 3 * 3_600_000).toISOString(),
		},
		reopensAt: null,
		recent: [{ round: 11, title: "Capitol Idea", artist: "Tommy Dorsey" }],
		playlistUrl: "https://open.spotify.com/playlist/test",
		serverTime: new Date().toISOString(),
	};
}

async function mockRound(page: Page, state: unknown) {
	await page.route("**/api/dj/round", (route) => route.fulfill({ json: state }));
}

test.beforeEach(async ({ context, baseURL }) => {
	await context.addCookies([{ name: "cookie_consent", value: "declined", url: baseURL }]);
});

test("shows 5 songs, the explanation and recent winners; is not indexed", async ({ page }) => {
	await mockRound(page, openState({ s2: 6, s3: 8 }));
	await page.goto("/dj");

	await expect(page.getByRole("heading", { name: "Şarkını Seç" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Oy ver" })).toHaveCount(5);
	await expect(page.getByText("Tur #12")).toBeVisible();
	await expect(page.getByText("· 14 oy")).toBeVisible();
	await expect(page.getByText("188 BPM")).toHaveCount(4);
	await expect(page.getByRole("heading", { name: "Nasıl çalışır?" })).toBeVisible();
	await expect(page.getByText("Capitol Idea").last()).toBeVisible();
	await expect(page.getByText("Oy verince sonuçları görürsün.")).toBeVisible();
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("credits Spotify: logo by the songs and a link back to each Spotify track", async ({
	page,
}) => {
	await mockRound(page, openState());
	await page.goto("/dj");

	const logo = page.getByRole("img", { name: "Spotify" });
	await expect(logo).toBeVisible();
	expect((await logo.boundingBox())?.width).toBeGreaterThanOrEqual(70);

	// Only s1 has a Spotify id in the mock.
	const links = page.getByRole("link", { name: "Spotify'da dinle" });
	await expect(links).toHaveCount(1);
	await expect(links).toHaveAttribute(
		"href",
		"https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC",
	);
});

test("loads the Spotify player only when ▶ is tapped", async ({ page }) => {
	await mockRound(page, openState());
	await page.goto("/dj");

	await expect(page.getByRole("button", { name: "Oy ver" }).first()).toBeVisible();
	await expect(page.locator("iframe")).toHaveCount(0);
	// Only songs with a Spotify id get a preview button.
	await expect(page.getByRole("button", { name: /dinle$/ })).toHaveCount(1);

	await page.getByRole("button", { name: "Jumpin' at the Woodside dinle" }).click();
	await expect(page.locator("iframe")).toHaveAttribute(
		"src",
		/open\.spotify\.com\/embed\/track\/4uLU6hMCjMI75M1A2tKUQC/,
	);

	await page.getByRole("button", { name: "Önizlemeyi kapat" }).click();
	await expect(page.locator("iframe")).toHaveCount(0);
});

test("voting shows the results and marks your pick", async ({ page }) => {
	await mockRound(page, openState({ s2: 6 }));
	let sent: unknown;
	await page.route("**/api/dj/vote", async (route) => {
		sent = route.request().postDataJSON();
		await route.fulfill({ json: { ok: true, state: openState({ s2: 6, s3: 1 }) } });
	});
	await page.goto("/dj");

	const flyingHome = page.getByRole("listitem").filter({ hasText: "Flying Home" });
	await flyingHome.getByRole("button", { name: "Oy ver" }).click();

	await expect(flyingHome.getByText("Senin oyun")).toBeVisible();
	await expect(page.getByRole("button", { name: "Oy ver" })).toHaveCount(0);
	await expect(
		page.getByRole("listitem").filter({ hasText: "Savoy" }).getByText("6 oy"),
	).toBeVisible();
	expect(sent).toEqual({ roundId: "12", songId: "s3" });
});

test("after 21:00 it says voting is over", async ({ page }) => {
	await mockRound(page, {
		...openState(),
		status: "closed",
		round: null,
		reopensAt: new Date().toISOString(),
	});
	await page.goto("/dj");
	await expect(page.getByText("Bugünkü oylama bitti.")).toBeVisible();
});

test("fits a phone screen with the short explanation on top", async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await mockRound(page, openState());
	await page.goto("/dj");

	await expect(page.getByRole("button", { name: "Oy ver" })).toHaveCount(5);
	await expect(
		page.getByText("Bir şarkı seç. 21:00'de en çok oy alan listeye eklenir."),
	).toBeVisible();
	await expect(page.getByRole("heading", { name: "Nasıl çalışır?" })).toBeHidden();

	await page.getByRole("button", { name: "Nasıl çalışır?" }).click();
	await expect(
		page.locator("#dj-how-it-works").getByText("Bir şarkı seç. Her turda 1 oyun var."),
	).toBeVisible();

	// Long names must truncate, not widen the column past the screen (the layout clips overflow,
	// so scrollWidth alone wouldn't catch it).
	for (const item of await page.getByRole("listitem").filter({ hasText: "oy" }).all()) {
		const box = await item.boundingBox();
		expect(box?.x).toBeGreaterThanOrEqual(16);
		expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(375 - 16);
	}
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBeLessThanOrEqual(0);
});
