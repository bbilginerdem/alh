import { posts } from "@/lib/data";
import { generateLlmsTxt } from "@/lib/llms";

// Built once at deploy time, like the sitemap: it changes only when the code does.
export const dynamic = "force-static";

export function GET() {
	return new Response(generateLlmsTxt(posts), {
		headers: { "Content-Type": "text/plain; charset=utf-8" },
	});
}
