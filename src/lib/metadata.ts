import type { Metadata } from "next";

export const SITE_NAME = "Ankara Lindy Hop";

/** The generated app/opengraph-image.tsx (1200x630). */
export const DEFAULT_OG_IMAGE = {
	url: "/opengraph-image",
	width: 1200,
	height: 630,
	alt: "Ankara Lindy Hop - Lindy Hop Dans Topluluğu",
};

interface SocialInput {
	title: string;
	description: string;
	url: string;
	type?: "website" | "article";
	images?: { url: string; alt?: string; width?: number; height?: number }[];
}

/**
 * Open Graph + Twitter tags for a page. A page-level `openGraph` replaces the root one
 * entirely in Next.js (no merge), so the site-wide name, locale and image are re-applied here.
 */
export function socialMetadata({
	title,
	description,
	url,
	type = "website",
	images = [DEFAULT_OG_IMAGE],
}: SocialInput): Pick<Metadata, "openGraph" | "twitter"> {
	return {
		openGraph: { title, description, url, type, siteName: SITE_NAME, locale: "tr_TR", images },
		twitter: {
			card: "summary_large_image",
			title,
			description,
			images: images.map((image) => image.url),
		},
	};
}
