import type { BlogMetadata } from "@/lib/schemas";
import { absoluteUrl, blogPostPath, blogPostUrl, WEBSITE_ID } from "@/lib/site";
import { breadcrumbStructuredData, organizationReference } from "@/lib/structured-data";

export function formatDate(dateString: string): string {
	const date = new Date(dateString);
	// A fixed time zone, so the server and every visitor's browser print the same day.
	return date.toLocaleDateString("tr-TR", {
		year: "numeric",
		month: "long",
		day: "numeric",
		timeZone: "Europe/Istanbul",
	});
}

export function formatReadingTime(minutes: number): string {
	if (minutes < 1) {
		return "1 dk okuma";
	}
	return `${Math.ceil(minutes)} dk okuma`;
}

export function calculateReadingTime(text: string): number {
	const wordsPerMinute = 200;
	const words = text.trim().split(/\s+/).length;
	return Math.ceil(words / wordsPerMinute);
}

const timeOf = (post: BlogMetadata) => new Date(post.publishDate).getTime() || 0;

export function generateBlogStructuredData(metadata: BlogMetadata) {
	const url = blogPostUrl(metadata.slug);

	return {
		"@type": "BlogPosting",
		"@id": `${url}#article`,
		url,
		headline: metadata.title,
		description: metadata.seo.metaDescription,
		image: metadata.image ? [absoluteUrl(metadata.image)] : [],
		datePublished: metadata.publishDate,
		dateModified: metadata.lastModified || metadata.publishDate,
		inLanguage: "tr-TR",
		author: {
			"@type": "Person",
			name: metadata.author,
		},
		publisher: organizationReference,
		isPartOf: { "@id": WEBSITE_ID },
		mainEntityOfPage: {
			"@type": "WebPage",
			"@id": url,
		},
		keywords: metadata.seo.keywords.join(", "),
		articleSection: metadata.category,
		wordCount: metadata.readingTime * 200,
		timeRequired: `PT${metadata.readingTime}M`,
	};
}

export function generateBlogIndexStructuredData(allPosts: BlogMetadata[]) {
	const ordered = allPosts.toSorted(
		(a, b) => new Date(b.publishDate).getTime() - new Date(a.publishDate).getTime(),
	);
	const url = absoluteUrl("/blog");
	const breadcrumb = breadcrumbStructuredData([{ name: "Blog", path: "/blog" }]);

	return {
		"@context": "https://schema.org",
		"@graph": [
			{
				"@type": "CollectionPage",
				"@id": url,
				url,
				name: "Blog Yazıları | Ankara Lindy Hop",
				inLanguage: "tr-TR",
				isPartOf: { "@id": WEBSITE_ID },
				breadcrumb: { "@id": breadcrumb["@id"] },
				mainEntity: { "@id": `${url}#posts` },
			},
			{
				"@type": "ItemList",
				"@id": `${url}#posts`,
				itemListElement: ordered.map((post, index) => ({
					"@type": "ListItem",
					position: index + 1,
					name: post.title,
					url: blogPostUrl(post.slug),
				})),
			},
			breadcrumb,
		],
	};
}

export function generateBreadcrumbStructuredData(metadata: BlogMetadata) {
	return breadcrumbStructuredData([
		{ name: "Blog", path: "/blog" },
		{ name: metadata.title, path: blogPostPath(metadata.slug) },
	]);
}

/**
 * The posts to suggest under a post: the ones that share the most tags with it, then the
 * ones in its category, then the newest. Without this every post would link to the same few.
 */
export function getRelatedPosts<T extends BlogMetadata>(
	posts: readonly T[],
	current: BlogMetadata,
	limit = 3,
): T[] {
	const currentTags = new Set(current.tags);
	const score = (post: BlogMetadata) =>
		post.tags.filter((tag) => currentTags.has(tag)).length * 2 +
		(post.category === current.category ? 1 : 0);

	return posts
		.filter((post) => post.id !== current.id)
		.toSorted((a, b) => score(b) - score(a) || timeOf(b) - timeOf(a))
		.slice(0, limit);
}

export function isNewContent(dateString: string | Date): boolean {
	try {
		const date = new Date(dateString);

		if (Number.isNaN(date.getTime())) {
			return false;
		}

		const now = new Date();
		const sevenDaysInMs = 7 * 24 * 60 * 60 * 1000;
		const timeDiff = now.getTime() - date.getTime();

		return timeDiff >= 0 && timeDiff <= sevenDaysInMs;
	} catch {
		return false;
	}
}

export type BlogSortOption = "newest" | "oldest" | "title" | "reading-time";

export const DEFAULT_BLOG_SORT: BlogSortOption = "newest";

/** Returns a sorted copy; unknown options keep the original order. */
export function sortPosts<T extends BlogMetadata>(posts: readonly T[], sortBy: string): T[] {
	const sorted = [...posts];
	switch (sortBy) {
		case "newest":
			return sorted.sort((a, b) => timeOf(b) - timeOf(a));
		case "oldest":
			return sorted.sort((a, b) => timeOf(a) - timeOf(b));
		case "title":
			return sorted.sort((a, b) => a.title.localeCompare(b.title, "tr"));
		case "reading-time":
			return sorted.sort((a, b) => (a.readingTime || 0) - (b.readingTime || 0));
		default:
			return sorted;
	}
}
