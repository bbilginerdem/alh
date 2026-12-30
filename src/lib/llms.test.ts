import { describe, expect, it } from "vitest";
import { generateLlmsTxt } from "./llms";
import type { SerializableBlogMetadata } from "./schemas";

const post: SerializableBlogMetadata = {
	id: 1,
	title: "Count Basie",
	slug: "count-basie",
	publishDate: "2026-01-01T10:00:00Z",
	author: "Ankara Lindy Hop",
	excerpt: "Swing kralı.",
	readingTime: 2,
	tags: ["Caz"],
	category: "Müzik",
	seo: { metaDescription: "Açıklama", keywords: ["caz"] },
};

describe("generateLlmsTxt", () => {
	it("links the pages and every post", () => {
		const text = generateLlmsTxt([post]);

		expect(text.startsWith("# Ankara Lindy Hop\n")).toBe(true);
		expect(text).toContain("- [Blog](https://www.ankaralindyhop.org/blog): ");
		expect(text).toContain(
			"- [Count Basie](https://www.ankaralindyhop.org/blog/count-basie): Swing kralı.",
		);
		expect(text).toContain("https://www.ankaralindyhop.org/feed.xml");
	});

	it("lists the newest post first", () => {
		const older = { ...post, id: 2, slug: "older", publishDate: "2025-01-01T10:00:00Z" };
		const text = generateLlmsTxt([older, post]);

		expect(text.indexOf("/blog/count-basie")).toBeLessThan(text.indexOf("/blog/older"));
	});
});
