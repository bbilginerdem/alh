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

test("a post shows where it sits in the site and links its tags with plain addresses", async ({
	page,
}) => {
	await page.goto("/blog/norma-miller-lindy-hop");

	const trail = page.getByRole("navigation", { name: "Sayfa yolu" });
	await expect(trail.getByRole("link", { name: "Ana Sayfa" })).toHaveAttribute("href", "/");
	await expect(trail.getByRole("link", { name: "Blog" })).toHaveAttribute("href", "/blog");

	const tagLinks = page.locator('header a[href^="/blog?tag="]');
	await expect(tagLinks.first()).toBeVisible();
	const hrefs = await tagLinks.evaluateAll((links) => links.map((a) => a.getAttribute("href")));
	expect(hrefs).toContain("/blog?tag=kadin-danscilar");
	for (const href of hrefs) {
		expect(href).toMatch(/^\/blog\?tag=[a-z0-9-]+$/);
	}
});

test("a post suggests other posts, never itself", async ({ page }) => {
	await page.goto("/blog/norma-miller-lindy-hop");

	const related = page
		.locator("section", { has: page.getByRole("heading", { name: "İlgili Yazılar" }) })
		.locator('a[href^="/blog/"]');
	await expect(related).toHaveCount(3);
	const hrefs = await related.evaluateAll((links) => links.map((a) => a.getAttribute("href")));
	// Most shared tags first: the Lindy Hop history post (Lindy Hop, Harlem), then Frankie
	// Manning (Lindy Hop, same category), then Ella Fitzgerald (Harlem). Never the post itself.
	expect(hrefs).toEqual([
		"/blog/lindy-hop-tarihi",
		"/blog/frankie-manning-lindy-hop",
		"/blog/ella-fitzgerald",
	]);
});

test("a tag link filters the blog list", async ({ page }) => {
	const tagValues = () =>
		page
			.getByLabel("Etiket")
			.evaluateAll((selects) => selects.map((select) => (select as HTMLSelectElement).value));

	await page.goto("/blog?tag=harlem");
	await expect.poll(tagValues).toEqual(["Harlem"]);
	await expect(page.getByText(/^3 yazı bulundu/)).toBeVisible();

	// Links made before tags had slugs carried the label itself.
	await page.goto(`/blog?tag=${encodeURIComponent("Kadın Dansçılar")}`);
	await expect.poll(tagValues).toEqual(["Kadın Dansçılar"]);
	await expect(page.getByText(/^1 yazı bulundu/)).toBeVisible();
});
