import { posts } from "@/lib/data";
import { generateRssFeed } from "@/lib/rss";

export const revalidate = 3600;

export function GET() {
	return new Response(generateRssFeed(posts), {
		headers: {
			"Content-Type": "application/rss+xml; charset=utf-8",
			"Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
		},
	});
}
