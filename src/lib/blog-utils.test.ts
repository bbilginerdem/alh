import { afterEach, describe, expect, it, vi } from "vitest";
import {
	calculateReadingTime,
	formatDate,
	formatReadingTime,
	generateBlogIndexStructuredData,
	generateBlogStructuredData,
	isNewContent,
} from "./blog-utils";
import type { BlogMetadata } from "./schemas";

const post: BlogMetadata = {
	id: 1,
	title: "Test yazısı",
	slug: "test-yazisi",
	publishDate: "2025-01-15T10:00:00Z",
	author: "Ankara Lindy Hop",
	excerpt: "Kısa açıklama",
	readingTime: 2,
	tags: ["Lindy Hop"],
	category: "Dans",
	image: "/images/blogs/test.webp",
	seo: {
		metaDescription: "Açıklama",
		keywords: ["lindy hop"],
	},
	Content: () => null,
};

afterEach(() => {
	vi.useRealTimers();
});

describe("blog formatting", () => {
	it("formats dates and reading time", () => {
		expect(formatDate(post.publishDate)).toBe("15 Ocak 2025");
		expect(formatReadingTime(0)).toBe("1 dk okuma");
		expect(formatReadingTime(2.2)).toBe("3 dk okuma");
	});

	it("calculates reading time at 200 words per minute", () => {
		expect(calculateReadingTime(Array.from({ length: 200 }, () => "kelime").join(" "))).toBe(1);
		expect(calculateReadingTime(Array.from({ length: 201 }, () => "kelime").join(" "))).toBe(2);
	});
});

describe("blog structured data", () => {
	it("uses absolute image and canonical URLs", () => {
		const structuredData = generateBlogStructuredData(post);

		expect(structuredData.image).toEqual(["https://www.ankaralindyhop.org/images/blogs/test.webp"]);
		expect(structuredData.mainEntityOfPage["@id"]).toBe(
			"https://www.ankaralindyhop.org/blog/test-yazisi",
		);
	});

	it("sorts the blog index newest first", () => {
		const older = { ...post, id: 2, slug: "older", publishDate: "2024-01-01T10:00:00Z" };
		const structuredData = generateBlogIndexStructuredData([older, post]);
		const itemList = structuredData["@graph"].find((item) => item["@type"] === "ItemList");

		expect(itemList?.itemListElement?.map((item) => item.name)).toEqual([
			"Test yazısı",
			"Test yazısı",
		]);
	});
});

describe("isNewContent", () => {
	it("only marks content from the last seven days as new", () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date("2026-11-29T12:00:00Z"));

		expect(isNewContent("2026-11-25T12:00:00Z")).toBe(true);
		expect(isNewContent("2026-11-01T12:00:00Z")).toBe(false);
		expect(isNewContent("2026-11-30T12:00:00Z")).toBe(false);
		expect(isNewContent("invalid")).toBe(false);
	});
});
