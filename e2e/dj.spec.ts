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
			deadline: new Date(Date.now() + 3 * 3_600_000).toISOString(),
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
	await page.goto("/dj");

	await expect(page.getByRole("heading", { name: "Şarkını Seç" })).toBeVisible();
	await expect(pickButtons(page)).toHaveCount(4);
	await expect(page.getByText("/ 3", { exact: false })).toBeVisible();
	await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
	await expect(page.getByText("Tur #12")).toBeVisible();
	await expect(page.getByText("· 14 oy")).toBeVisible();
	await expect(page.getByText("188 BPM")).toHaveCount(3);
	await expect(page.getByRole("heading", { name: "Nasıl çalışır?" })).toBeVisible();
	await expect(page.getByText("Capitol Idea").last()).toBeVisible();
	await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("credits Spotify: logo by the songs and a link back to each track", async ({ page }) => {
	await mockRound(page, openState());
	await page.goto("/dj");

	const logo = page.getByRole("img", { name: "Spotify" });
	await expect(logo).toBeVisible();
	expect((await logo.boundingBox())?.width).toBeGreaterThanOrEqual(70);

	const links = page.getByRole("link", { name: "Spotify'da dinle" });
	await expect(links).toHaveCount(4);
	await expect(links.first()).toHaveAttribute("href", /^https:\/\/open\.spotify\.com\/track\//);
});

test("loads the Spotify player only when ▶ is tapped", async ({ page }) => {
	await mockRound(page, openState());
	await page.goto("/dj");

	await expect(pickButtons(page)).toHaveCount(4);
	await expect(page.locator("iframe")).toHaveCount(0);

	await page
		.getByRole("button", { name: /dinle$/ })
		.first()
		.click();
	await expect(page.locator("iframe")).toHaveAttribute("src", /open\.spotify\.com\/embed\/track\//);

	await page.getByRole("button", { name: "Önizlemeyi kapat" }).click();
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
	await page.goto("/dj");

	for (let step = 1; step <= 3; step++) {
		await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", String(step - 1));
		await pickButtons(page).first().click();
		await expect(page.getByText("Seçimin kaydedildi.", { exact: true })).toBeVisible();
		await expect(page.getByText("✓ Seçtin")).toBeVisible();
		await expect(
			page.getByRole("listitem").filter({ hasText: "✓ Seçtin" }).getByText("1 oy"),
		).toBeVisible();
		await page.getByRole("button", { name: /Sonraki grup|Özeti gör/ }).click();
	}

	await expect(page.getByText("Bitti! 3 seçimin kaydedildi.")).toBeVisible();
	expect(sent.map((pick) => pick.group).sort()).toEqual([0, 1, 2]);
	expect(sent.every((pick) => pick.roundId === "12-abc")).toBe(true);
	expect(sent.every((pick) => pick.songId.startsWith(`g${pick.group}s`))).toBe(true);

	// Picks are remembered: a reload goes straight back to the summary.
	await page.reload();
	await expect(page.getByText("Bitti! 3 seçimin kaydedildi.")).toBeVisible();
});

test("with no round running it says there is no voting right now", async ({ page }) => {
	await mockRound(page, { ...openState(), status: "closed", round: null });
	await page.goto("/dj");
	await expect(page.getByText("Şu an açık oylama yok.")).toBeVisible();
});

test("fits a phone screen with the short explanation on top", async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 812 });
	await mockRound(page, openState());
	await page.goto("/dj");

	await expect(pickButtons(page)).toHaveCount(4);
	await expect(page.getByText("20 grupta 4 şarkıdan birini seç.", { exact: false })).toBeVisible();
	await expect(page.getByRole("heading", { name: "Nasıl çalışır?" })).toBeHidden();

	await page.getByRole("button", { name: "Nasıl çalışır?" }).click();
	await expect(
		page.locator("#dj-how-it-works").getByText("Her turda 20 grup var", { exact: false }),
	).toBeVisible();

	// Let the cards' entrance animation finish, then check long names truncate instead of
	// widening the column (the layout clips overflow, so scrollWidth alone wouldn't catch it).
	await page.waitForTimeout(800);
	for (const item of await page
		.getByRole("listitem")
		.filter({ has: pickButtons(page) })
		.all()) {
		const box = await item.boundingBox();
		expect(box?.x).toBeGreaterThanOrEqual(15);
		expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(375 - 15);
	}
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBeLessThanOrEqual(0);
});
