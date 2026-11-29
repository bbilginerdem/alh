import { expect, test } from "@playwright/test";

test("blog index opens an article and returns", async ({ page }) => {
	await page.goto("/blog");

	await expect(page.getByRole("heading", { level: 1, name: "Blog Yazıları" })).toBeVisible();
	const firstArticle = page.getByRole("link", { name: /^Read article:/ }).first();
	await expect(firstArticle).toBeVisible();
	await firstArticle.click();

	await expect(page).toHaveURL(/\/blog\/[^/]+$/);
	await expect(page.locator("h1")).toHaveCount(1);
	await expect(page.locator("h1")).toBeVisible();

	await page.goBack();
	await expect(page).toHaveURL(/\/blog$/);
});
