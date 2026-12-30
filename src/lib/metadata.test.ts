import { describe, expect, it } from "vitest";
import { DEFAULT_OG_IMAGE, pageAlternates, socialMetadata } from "./metadata";

describe("pageAlternates", () => {
	it("keeps the feed link next to the page's canonical URL", () => {
		expect(pageAlternates("/blog")).toEqual({
			canonical: "/blog",
			types: {
				"application/rss+xml": [{ url: "/feed.xml", title: "Ankara Lindy Hop Blog" }],
			},
		});
	});
});

describe("socialMetadata", () => {
	const page = { title: "Blog", description: "Yazılar", url: "/blog" };

	it("falls back to the site's share image", () => {
		const { openGraph, twitter } = socialMetadata(page);

		expect(openGraph).toMatchObject({
			...page,
			type: "website",
			siteName: "Ankara Lindy Hop",
			locale: "tr_TR",
			images: [DEFAULT_OG_IMAGE],
		});
		expect(twitter).toMatchObject({ card: "summary_large_image", images: ["/opengraph-image"] });
	});

	it("uses a page's own image for both Open Graph and Twitter", () => {
		const images = [{ url: "/images/blogs/count-basie.webp", alt: "Count Basie" }];
		const { openGraph, twitter } = socialMetadata({ ...page, type: "article", images });

		expect(openGraph).toMatchObject({ type: "article", images });
		expect(twitter).toMatchObject({ images: ["/images/blogs/count-basie.webp"] });
	});
});
