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
		// A page's own metadata must not drop the feed link the root layout declares.
		expect(html, url).toMatch(
			/<link rel="alternate" type="application\/rss\+xml"[^>]*\/feed\.xml"/,
		);
		expect(html, url).toContain('"@type":"Organization"');
		if (url !== SITE_URL) expect(html, url).toContain('"@type":"BreadcrumbList"');
	}
});

test("old addresses redirect permanently to pages that exist", async ({ request }) => {
	const moved = [
		["/blog/duke-ellington-blanton-webster", "/blog/duke-ellington-never-no-lament"],
		["/images/blogs/1.webp", "/images/blogs/frankie-manning.webp"],
		["/images/about.webp", "/images/ankara-lindy-hop-toplulugu.webp"],
		["/rss.xml", "/feed.xml"],
		["/feed", "/feed.xml"],
		["/dj", "/calma-listesi-olustur"],
	] as const;

	for (const [from, to] of moved) {
		const response = await request.get(from, { maxRedirects: 0 });
		expect(response.status(), from).toBe(308);
		expect(response.headers().location, from).toBe(to);
		expect((await request.get(to)).status(), to).toBe(200);
	}
});

test("the resized copy of a renamed image still loads from its old address", async ({
	request,
}) => {
	// What pages linked to before the rename, and what image search may still hold.
	const old = await request.get("/_next/image?url=%2Fimages%2Fblogs%2F1.webp&w=640&q=85");
	const renamed = await request.get(
		"/_next/image?url=%2Fimages%2Fblogs%2Ffrankie-manning.webp&w=640&q=85",
	);

	expect(old.status()).toBe(200);
	expect(old.headers()["content-type"]).toMatch(/^image\//);
	expect((await old.body()).equals(await renamed.body())).toBe(true);
});

test("llms.txt links every blog post in the sitemap", async ({ request }) => {
	const response = await request.get("/llms.txt");
	expect(response.ok()).toBe(true);
	expect(response.headers()["content-type"]).toContain("text/plain");
	const text = await response.text();

	const sitemap = await (await request.get("/sitemap.xml")).text();
	const postUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
		.map((m) => m[1] ?? "")
		.filter((url) => url.includes("/blog/"));

	expect(postUrls.length).toBeGreaterThan(5);
	for (const url of postUrls) {
		expect(text, url).toContain(`(${url})`);
	}
});

test("the song voting page is not indexed and names itself, not the homepage", async ({
	request,
}) => {
	const html = await (await request.get("/calma-listesi-olustur")).text();

	expect(html).toMatch(/<meta name="robots" content="noindex/);
	expect(html.match(/<link rel="canonical" href="([^"]+)"/)?.[1]).toBe(
		`${SITE_URL}/calma-listesi-olustur`,
	);
	expect(html).toContain(`<meta property="og:url" content="${SITE_URL}/calma-listesi-olustur"`);
});

test("events are published as structured data with Ankara times", async ({ request }) => {
	const html = await (await request.get("/etkinlikler")).text();
	const json = html.match(
		/<script id="events-structured-data" type="application\/ld\+json">(.*?)<\/script>/s,
	)?.[1];
	const events: { "@type": string; startDate: string; url: string }[] = JSON.parse(json ?? "[]");

	expect(events.length).toBeGreaterThan(0);
	for (const event of events) {
		expect(event["@type"]).toBe("DanceEvent");
		expect(event.startDate).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+03:00$/);
		expect(event.url).toMatch(/^https:\/\/www\.ankaralindyhop\.org\//);
	}
});

test("missing pages return 404, are noindex and have no canonical", async ({ request }) => {
	const response = await request.get("/bu-sayfa-yok");
	const html = await response.text();

	expect(response.status()).toBe(404);
	expect(html).toMatch(/<meta name="robots" content="noindex/);
	expect(html).not.toContain('rel="canonical"');
});
