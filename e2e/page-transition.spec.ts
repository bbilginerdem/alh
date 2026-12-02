import { expect, test } from "@playwright/test";

test("a nav link slides the curtain over the page change", async ({ page }) => {
	await page.goto("/blog");
	const curtain = page.getByTestId("page-transition");
	await expect(curtain).toBeHidden();

	await page.getByRole("navigation").getByRole("link", { name: "iletişim", exact: true }).click();

	await expect(curtain).toBeVisible();
	await expect(curtain).toContainText("iletişim");
	await expect(page).toHaveURL(/\/iletisim$/);
	await expect(curtain).toBeHidden();
	await expect(page.locator("h1")).toBeVisible();
});

test("reduced motion changes page without the curtain", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/blog");
	const curtain = page.getByTestId("page-transition");

	await page.getByRole("navigation").getByRole("link", { name: "iletişim", exact: true }).click();

	await expect(page).toHaveURL(/\/iletisim$/);
	await expect(curtain).toBeHidden();
	await expect(curtain).toHaveCSS("visibility", "hidden");
});
