"use client";

import { Suspense, useState } from "react";
import { BlogList } from "@/components/BlogList";
import { BlogFilters, BlogFiltersFallback } from "@/components/blog/BlogFilters";
import { posts } from "@/lib/data";
import type { BlogMetadata } from "@/lib/schemas";

export function BlogPageClient() {
	const [filteredPosts, setFilteredPosts] = useState<BlogMetadata[]>(posts);

	return (
		<>
			{/* Only the URL-driven filters suspend, so the post list is prerendered. */}
			<Suspense fallback={<BlogFiltersFallback posts={posts} onFilteredPosts={setFilteredPosts} />}>
				<BlogFilters posts={posts} onFilteredPosts={setFilteredPosts} />
			</Suspense>
			<BlogList posts={filteredPosts} />
		</>
	);
}
