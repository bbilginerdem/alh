import { describe, expect, it } from "vitest";
import { generateRssFeed } from "./rss";
import type { SerializableBlogMetadata } from "./schemas";

const post: SerializableBlogMetadata = {
	id: 1,
	title: "Rock & Roll",
	slug: "rock-roll",
	publishDate: "2026-01-01T10:00:00Z",
	author: "Ankara Lindy Hop",
	excerpt: "Müzik < dans",
	readingTime: 2,
	tags: ["Caz", "Rock & Roll"],
	category: "Müzik",
	seo: {
		metaDescription: "Açıklama",
		keywords: ["caz"],
	},
};

describe("generateRssFeed", () => {
	it("creates a valid RSS envelope and escapes content", () => {
		const feed = generateRssFeed([post]);

		expect(feed).toContain('<?xml version="1.0" encoding="UTF-8"?>');
		expect(feed).toContain('<rss version="2.0"');
		expect(feed).toContain("<title>Rock &amp; Roll</title>");
		expect(feed).toContain("<description>Müzik &lt; dans</description>");
		expect(feed).toContain("<category>Rock &amp; Roll</category>");
		expect(feed).toContain("<link>https://www.ankaralindyhop.org/blog/rock-roll</link>");
		expect(feed).toContain("<dc:creator>Ankara Lindy Hop</dc:creator>");
		expect(feed).toContain('xmlns:dc="http://purl.org/dc/elements/1.1/"');
		expect(feed).toContain('<atom:link href="https://www.ankaralindyhop.org/feed.xml" rel="self"');
	});

	it("sorts posts newest first", () => {
		const older = { ...post, id: 2, slug: "older", publishDate: "2025-01-01T10:00:00Z" };
		const feed = generateRssFeed([older, post]);

		expect(feed.indexOf("Rock &amp; Roll")).toBeLessThan(feed.indexOf("/blog/older"));
	});
});
