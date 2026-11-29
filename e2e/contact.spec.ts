import { expect, test } from "@playwright/test";

test("contact form validates blank messages without sending email", async ({ page }) => {
	await page.goto("/iletisim");

	await expect(page.getByRole("heading", { level: 1, name: "İletişim" })).toBeVisible();
	await expect(page.locator('input[name="senderEmail"]')).toHaveCount(1);
	await expect(page.locator('textarea[name="message"]')).toHaveCount(1);
	await page.getByRole("button", { name: "Kapat" }).click();
	await page.getByLabel("E-posta adresiniz:").fill("test@example.com");
	await page.getByLabel("Mesajınız:").fill("   ");
	await page.getByRole("button", { name: "Gönder" }).click();

	await expect(page.getByText("Mesaj alanı boş olamaz.")).toBeVisible();
});
