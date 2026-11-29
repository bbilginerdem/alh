import type { SerializableBlogMetadata } from "@/lib/schemas";
import { SITE_URL } from "@/lib/site";

function escapeXml(value: string): string {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&apos;");
}

function postUrl(post: SerializableBlogMetadata): string {
	return post.seo.canonicalUrl || `${SITE_URL}/blog/${post.slug}`;
}

export function generateRssFeed(posts: SerializableBlogMetadata[]): string {
	const ordered = posts.toSorted(
		(a, b) => new Date(b.publishDate).getTime() - new Date(a.publishDate).getTime(),
	);
	const latestTimestamp = ordered.reduce(
		(latest, post) => Math.max(latest, new Date(post.lastModified || post.publishDate).getTime()),
		0,
	);
	const lastBuildDate = new Date(latestTimestamp).toUTCString();
	const items = ordered
		.map(
			(post) => `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(postUrl(post))}</link>
      <guid isPermaLink="true">${escapeXml(postUrl(post))}</guid>
      <description>${escapeXml(post.excerpt)}</description>
      <pubDate>${new Date(post.publishDate).toUTCString()}</pubDate>
${post.tags.map((tag) => `      <category>${escapeXml(tag)}</category>`).join("\n")}
    </item>`,
		)
		.join("\n");

	return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Ankara Lindy Hop Blog</title>
    <link>${SITE_URL}/blog</link>
    <description>Swing dansı, caz müziği ve dans kültürü hakkında Ankara Lindy Hop yazıları.</description>
    <language>tr-TR</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    <atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;
}
