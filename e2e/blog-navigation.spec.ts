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

	await expect(sort).toHaveValue("newest");
	const newestFirst = (await firstTitle.textContent()) ?? "";

	await sort.selectOption("oldest");
	await expect(firstTitle).not.toHaveText(newestFirst);
	await expect(page).toHaveURL(/\/blog$/);

	await page.goto("/blog?sort=oldest");
	await expect(sort).toHaveValue("oldest");
});
