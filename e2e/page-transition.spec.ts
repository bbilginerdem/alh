import { expect, test } from "@playwright/test";

test("a nav link slides the page out and the next one in", async ({ page }) => {
	await page.goto("/blog");
	const content = page.getByTestId("page-transition");

	await page.getByRole("navigation").getByRole("link", { name: "iletişim", exact: true }).click();

	await expect(page).toHaveURL(/\/iletisim$/);
	await expect(page.locator("h1")).toBeVisible();
	// The enter animation clears its inline styles when it finishes.
	await expect(content).toHaveCSS("transform", "none");
	await expect(content).toHaveCSS("opacity", "1");
});

test("back navigation brings the previous page back in", async ({ page }) => {
	await page.goto("/blog");
	await page.getByRole("navigation").getByRole("link", { name: "iletişim", exact: true }).click();
	await expect(page).toHaveURL(/\/iletisim$/);

	await page.goBack();

	await expect(page).toHaveURL(/\/blog$/);
	await expect(page.getByTestId("page-transition")).toHaveCSS("opacity", "1");
});

test("reduced motion changes page without animating", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/blog");

	await page.getByRole("navigation").getByRole("link", { name: "iletişim", exact: true }).click();

	await expect(page).toHaveURL(/\/iletisim$/);
	await expect(page.getByTestId("page-transition")).toHaveCSS("opacity", "1");
});
