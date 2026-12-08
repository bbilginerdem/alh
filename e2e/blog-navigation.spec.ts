import { expect, test } from "@playwright/test";

test("blog index opens an article and returns", async ({ page }) => {
	await page.goto("/blog");

	await expect(page.getByRole("heading", { level: 1, name: "Blog Yazıları" })).toBeVisible();
	const firstArticle = page.locator('main li a[href^="/blog/"]').first();
	await expect(firstArticle).toBeVisible();
	await firstArticle.click();

	await expect(page).toHaveURL(/\/blog\/[^/]+$/);
	await expect(page.locator("h1")).toHaveCount(1);
	await expect(page.locator("h1")).toBeVisible();

	await page.goBack();
	await expect(page).toHaveURL(/\/blog$/);
});

test("sort dropdown reorders the blog list", async ({ page }) => {
	await page.goto("/blog");
	await page.context().addCookies([{ name: "cookie_consent", value: "declined", url: page.url() }]);
	await page.reload();

	const sort = page.getByLabel("Sıralama");
	const firstTitle = page.locator("main li a[href^='/blog/'] h2").first();
	// While the page hydrates, the prerendered filter bar (the Suspense fallback) and the
	// client one can both be in the page for a moment, so read every sort control at once.
	const sortValues = () =>
		sort.evaluateAll((selects) => selects.map((select) => (select as HTMLSelectElement).value));

	await expect.poll(sortValues).toEqual(["newest"]);
	const newestFirst = (await firstTitle.textContent()) ?? "";

	// A pick made before hydration is lost, so pick again until the list reorders.
	await expect(async () => {
		await sort.selectOption("oldest", { timeout: 1000 });
		await expect(firstTitle).not.toHaveText(newestFirst, { timeout: 1000 });
	}).toPass();
	await expect(page).toHaveURL(/\/blog$/);

	await page.goto("/blog?sort=oldest");
	await expect.poll(sortValues).toEqual(["oldest"]);
});
