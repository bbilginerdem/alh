import { expect, test } from "@playwright/test";

const banner = (page: import("@playwright/test").Page) =>
	page.getByRole("region", { name: "Çerez Tercihleri" });

test("declining hides the banner, keeps analytics off and is remembered", async ({ page }) => {
	const analyticsRequests: string[] = [];
	page.on("request", (request) => {
		if (request.url().includes("/_vercel/insights")) analyticsRequests.push(request.url());
	});

	await page.goto("/");
	await expect(banner(page)).toBeVisible();
	await banner(page).getByRole("button", { name: "Tümünü Reddet" }).click();
	await expect(banner(page)).toBeHidden();

	const consentCookie = (await page.context().cookies()).find((c) => c.name === "cookie_consent");
	expect(consentCookie?.value).toBe("declined");

	await page.reload();
	await expect(banner(page)).toBeHidden();

	// Not "networkidle": under `next start` the ISR /etkinlikler prefetch carries
	// stale-while-revalidate, and Chrome's background revalidation never counts as finished.
	// Reopening the panel instead proves the page hydrated and read the remembered choice,
	// which is the same state that decides whether analytics loads. Retried, as a click
	// that lands before hydration does nothing.
	await expect(async () => {
		await page.getByRole("button", { name: "Çerez Tercihleri" }).click();
		await expect(banner(page)).toBeVisible({ timeout: 1000 });
	}).toPass();
	await expect(page.getByRole("switch", { name: "Anonim ziyaret istatistikleri" })).toHaveAttribute(
		"aria-checked",
		"false",
	);
	await expect(page.locator('script[src*="/_vercel/insights"]')).toHaveCount(0);
	expect(analyticsRequests).toEqual([]);
});

test("accepting loads analytics and the footer link reopens preferences", async ({ page }) => {
	await page.goto("/");
	await banner(page).getByRole("button", { name: "Tümünü Kabul Et" }).click();
	await expect(banner(page)).toBeHidden();
	await expect(page.locator('script[src*="/_vercel/insights"]')).toHaveCount(1);

	await page.getByRole("button", { name: "Çerez Tercihleri" }).click();
	await expect(banner(page)).toBeVisible();
	await expect(page.getByRole("switch", { name: "Anonim ziyaret istatistikleri" })).toHaveAttribute(
		"aria-checked",
		"true",
	);
});
