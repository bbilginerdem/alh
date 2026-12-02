import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogNavigation } from "@/components/blog/BlogNavigation";
import { BlogWrapper } from "@/components/blog/BlogWrapper";
import { RelatedPosts } from "@/components/blog/RelatedPosts";
import { generateBlogStructuredData, generateBreadcrumbStructuredData } from "@/lib/blog-utils";
import { posts } from "@/lib/data";
import { socialMetadata } from "@/lib/metadata";
import { absoluteUrl, SITE_URL } from "@/lib/site";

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
	const { openGraph, twitter } = socialMetadata({
		title,
		description: post.seo.metaDescription,
		url: post.seo.canonicalUrl || `${SITE_URL}/blog/${post.slug}`,
		type: "article",
		images: post.image
			? [{ url: absoluteUrl(post.image), alt: post.imageAlt || post.title }]
			: undefined,
	});

	return {
		title,
		description: post.seo.metaDescription,
		keywords: post.seo.keywords,
		alternates: {
			canonical: post.seo.canonicalUrl || `/blog/${post.slug}`,
		},
		openGraph: {
			...openGraph,
			type: "article",
			publishedTime: post.publishDate,
			modifiedTime: post.lastModified || post.publishDate,
			authors: [post.author],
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
			<script
				id="blog-structured-data"
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
			/>
			<BlogWrapper metadata={metadata}>
				<Content />
				<BlogNavigation currentPost={post} allPosts={posts} />
				<RelatedPosts posts={posts} currentPostId={post.id} />
			</BlogWrapper>
		</>
	);
}
