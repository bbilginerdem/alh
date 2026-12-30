import type { MetadataRoute } from "next";
import { posts } from "@/lib/data";
import { absoluteUrl, blogPostUrl, PRIVACY_POLICY_UPDATED, SITE_URL } from "@/lib/site";

type Entry = MetadataRoute.Sitemap[number];

const lastChange = (post: (typeof posts)[number]) =>
	new Date(post.lastModified || post.publishDate);

/**
 * Every page search engines should index. Pages marked noindex (the voting page, /offline)
 * are left out on purpose. `lastModified` is set only where the date is really known:
 * search engines stop trusting it otherwise.
 */
export default function sitemap(): MetadataRoute.Sitemap {
	const newestPost = new Date(Math.max(...posts.map((post) => lastChange(post).getTime())));

	const pages: Entry[] = [
		{
			url: SITE_URL,
			changeFrequency: "weekly",
			priority: 1,
			images: [
				absoluteUrl("/images/ankara-lindy-hop-toplulugu.webp"),
				absoluteUrl("/images/ankara-lindy-hop-sosyal-dans.webp"),
				absoluteUrl("/images/ankara-lindy-hop-grup-fotografi.webp"),
				absoluteUrl("/images/ankara-swing-dans-canli-muzik.webp"),
			],
		},
		{
			url: absoluteUrl("/etkinlikler"),
			changeFrequency: "weekly",
			priority: 0.9,
		},
		{
			url: absoluteUrl("/blog"),
			lastModified: newestPost,
			changeFrequency: "weekly",
			priority: 0.8,
		},
		{
			url: absoluteUrl("/iletisim"),
			changeFrequency: "yearly",
			priority: 0.6,
		},
		{
			url: absoluteUrl("/gonullu-ol"),
			changeFrequency: "monthly",
			priority: 0.6,
		},
		{
			url: absoluteUrl("/topluluk-ilkeleri"),
			changeFrequency: "yearly",
			priority: 0.5,
		},
		{
			url: absoluteUrl("/gizlilik-politikasi"),
			lastModified: new Date(PRIVACY_POLICY_UPDATED),
			changeFrequency: "yearly",
			priority: 0.3,
		},
	];

	const blogPosts: Entry[] = posts.map((post) => ({
		url: blogPostUrl(post.slug),
		lastModified: lastChange(post),
		changeFrequency: "monthly",
		priority: 0.7,
		images: post.image ? [absoluteUrl(post.image)] : undefined,
	}));

	return [...pages, ...blogPosts];
}
