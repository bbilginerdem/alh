import { afterEach, describe, expect, it, vi } from "vitest";
import {
	calculateReadingTime,
	formatDate,
	formatReadingTime,
	generateBlogIndexStructuredData,
	generateBlogStructuredData,
	generateBreadcrumbStructuredData,
	getRelatedPosts,
	isNewContent,
	sortPosts,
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
		expect(structuredData["@id"]).toBe("https://www.ankaralindyhop.org/blog/test-yazisi#article");
		expect(structuredData.publisher["@id"]).toBe("https://www.ankaralindyhop.org/#organization");
	});

	it("builds the post's breadcrumb trail", () => {
		const breadcrumb = generateBreadcrumbStructuredData(post);

		expect(breadcrumb.itemListElement.map((item) => item.name)).toEqual([
			"Ana Sayfa",
			"Blog",
			"Test yazısı",
		]);
		expect(breadcrumb.itemListElement.at(-1)?.item).toBe(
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

describe("getRelatedPosts", () => {
	const make = (id: number, overrides: Partial<BlogMetadata>): BlogMetadata => ({
		...post,
		id,
		slug: `post-${id}`,
		...overrides,
	});
	const current = make(1, { tags: ["Caz", "Biyografi"], category: "Müzik" });
	const twoSharedTags = make(2, {
		tags: ["Caz", "Biyografi"],
		category: "Dans",
		publishDate: "2020-01-01T00:00:00Z",
	});
	const oneSharedTag = make(3, {
		tags: ["Caz"],
		category: "Dans",
		publishDate: "2021-01-01T00:00:00Z",
	});
	const sameCategory = make(4, {
		tags: ["Tarih"],
		category: "Müzik",
		publishDate: "2022-01-01T00:00:00Z",
	});
	const unrelatedNew = make(5, {
		tags: ["Tarih"],
		category: "Dans",
		publishDate: "2026-01-01T00:00:00Z",
	});
	const unrelatedOld = make(6, {
		tags: ["Tarih"],
		category: "Dans",
		publishDate: "2019-01-01T00:00:00Z",
	});
	const ids = (list: BlogMetadata[]) => list.map((item) => item.id);

	it("puts the posts with the most in common first, and never the post itself", () => {
		const all = [unrelatedOld, unrelatedNew, sameCategory, oneSharedTag, twoSharedTags, current];

		expect(ids(getRelatedPosts(all, current))).toEqual([2, 3, 4]);
	});

	it("fills up with the newest posts when nothing is related", () => {
		expect(ids(getRelatedPosts([unrelatedOld, unrelatedNew, current], current))).toEqual([5, 6]);
	});

	it("respects the limit", () => {
		expect(ids(getRelatedPosts([twoSharedTags, oneSharedTag, sameCategory], current, 1))).toEqual([
			2,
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

describe("sortPosts", () => {
	const make = (title: string, publishDate: string, readingTime: number): BlogMetadata => ({
		...post,
		title,
		publishDate,
		readingTime,
	});
	const a = make("Çarliston", "2025-03-01T00:00:00Z", 5);
	const b = make("Balboa", "2026-01-01T00:00:00Z", 2);
	const c = make("Swing", "2024-06-01T00:00:00Z", 8);
	const titles = (list: BlogMetadata[]) => list.map((p) => p.title);

	it("sorts by date, title and reading time", () => {
		expect(titles(sortPosts([a, b, c], "newest"))).toEqual(["Balboa", "Çarliston", "Swing"]);
		expect(titles(sortPosts([a, b, c], "oldest"))).toEqual(["Swing", "Çarliston", "Balboa"]);
		expect(titles(sortPosts([c, a, b], "title"))).toEqual(["Balboa", "Çarliston", "Swing"]);
		expect(titles(sortPosts([a, b, c], "reading-time"))).toEqual(["Balboa", "Çarliston", "Swing"]);
	});

	it("keeps the original order for unknown options and does not mutate the input", () => {
		const input = [a, b, c];
		expect(titles(sortPosts(input, "unknown"))).toEqual(["Çarliston", "Balboa", "Swing"]);
		sortPosts(input, "newest");
		expect(titles(input)).toEqual(["Çarliston", "Balboa", "Swing"]);
	});
});
