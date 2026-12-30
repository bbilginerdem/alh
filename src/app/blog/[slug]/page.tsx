import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogNavigation } from "@/components/blog/BlogNavigation";
import { BlogWrapper } from "@/components/blog/BlogWrapper";
import { RelatedPosts } from "@/components/blog/RelatedPosts";
import { JsonLd } from "@/components/JsonLd";
import {
	generateBlogStructuredData,
	generateBreadcrumbStructuredData,
	getRelatedPosts,
} from "@/lib/blog-utils";
import { posts } from "@/lib/data";
import { pageAlternates, socialMetadata } from "@/lib/metadata";
import { absoluteUrl, blogPostPath } from "@/lib/site";

export function generateStaticParams() {
	return posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
	params,
}: Readonly<{
	params: Promise<{ slug: string }>;
}>): Promise<Metadata> {
	const { slug } = await params;
	const post = posts.find((post) => post.slug === slug);

	if (!post) {
		return {
			title: "Yazı Bulunamadı",
		};
	}

	const title = post.seo.title || post.title;
	const path = blogPostPath(post.slug);
	const { openGraph, twitter } = socialMetadata({
		title,
		description: post.seo.metaDescription,
		url: path,
		type: "article",
		images: post.image
			? [{ url: absoluteUrl(post.image), alt: post.imageAlt || post.title }]
			: undefined,
	});

	return {
		title,
		description: post.seo.metaDescription,
		keywords: post.seo.keywords,
		authors: [{ name: post.author }],
		alternates: pageAlternates(path),
		openGraph: {
			...openGraph,
			type: "article",
			publishedTime: post.publishDate,
			modifiedTime: post.lastModified || post.publishDate,
			authors: [post.author],
			section: post.category,
			tags: post.tags,
		},
		twitter,
	};
}

export default async function BlogPost({
	params,
}: Readonly<{
	params: Promise<{ slug: string }>;
}>) {
	const { slug } = await params;
	const post = posts.find((post) => post.slug === slug);

	if (!post) {
		notFound();
	}

	const { Content, ...metadata } = post;
	const structuredData = {
		"@context": "https://schema.org",
		"@graph": [generateBlogStructuredData(post), generateBreadcrumbStructuredData(post)],
	};

	return (
		<>
			<JsonLd id="blog-structured-data" data={structuredData} />
			<BlogWrapper metadata={metadata}>
				<Content />
				<BlogNavigation currentPost={post} allPosts={posts} />
				<RelatedPosts posts={getRelatedPosts(posts, post)} />
			</BlogWrapper>
		</>
	);
}
