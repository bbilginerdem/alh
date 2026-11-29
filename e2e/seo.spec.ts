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
