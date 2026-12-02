import { expect, test } from "@playwright/test";

test("RSS feed is available", async ({ request }) => {
	const response = await request.get("/feed.xml");

	expect(response.ok()).toBe(true);
	expect(response.headers()["content-type"]).toContain("application/rss+xml");
	expect(await response.text()).toContain("<rss");
});

test("Open Graph image is 1200x630 PNG", async ({ request }) => {
	const response = await request.get("/opengraph-image");

	expect(response.ok()).toBe(true);
	expect(response.headers()["content-type"]).toContain("image/png");
	const body = await response.body();
	expect(body.readUInt32BE(16)).toBe(1200);
	expect(body.readUInt32BE(20)).toBe(630);
});

test("root metadata references the generated image and RSS feed", async ({ request }) => {
	const response = await request.get("/");
	const html = await response.text();

	expect(html).toContain("/opengraph-image");
	expect(html).toContain("application/rss+xml");
});

const SITE_URL = "https://www.ankaralindyhop.org";

test("robots.txt points crawlers to the sitemap", async ({ request }) => {
	const robots = await (await request.get("/robots.txt")).text();

	expect(robots).toContain("Allow: /");
	expect(robots).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
});

test("every sitemap page is indexable with its own canonical and social tags", async ({
	request,
}) => {
	const sitemap = await (await request.get("/sitemap.xml")).text();
	const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1] ?? "");
	expect(urls.length).toBeGreaterThan(10);

	for (const url of urls) {
		const response = await request.get(url.replace(SITE_URL, "") || "/");
		expect(response.status(), url).toBe(200);
		const html = await response.text();

		expect(html.match(/<link rel="canonical" href="([^"]+)"/)?.[1], url).toBe(url);
		expect(html, url).toMatch(/<meta name="description" content="[^"]{50,}"/);
		expect(html, url).toMatch(/<meta property="og:image" content="https?:\/\/[^"]+"/);
		expect(html, url).toContain('<meta property="og:site_name" content="Ankara Lindy Hop"');
		expect(html, url).toContain('<meta name="twitter:card" content="summary_large_image"');
		expect(html.match(/<h1[\s>]/g), url).toHaveLength(1);
		expect(html, url).not.toContain('name="robots" content="noindex');
	}
});

test("missing pages return 404, are noindex and have no canonical", async ({ request }) => {
	const response = await request.get("/bu-sayfa-yok");
	const html = await response.text();

	expect(response.status()).toBe(404);
	expect(html).toMatch(/<meta name="robots" content="noindex/);
	expect(html).not.toContain('rel="canonical"');
});
