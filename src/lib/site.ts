import { slugify } from "@/lib/utils";

export const SITE_URL = "https://www.ankaralindyhop.org";
export const SITE_NAME = "Ankara Lindy Hop";
/** The homepage <title> and the alt text of the share image. */
export const SITE_TITLE = "Ankara Lindy Hop - Lindy Hop ve Swing Dans Topluluğu";

export const FEED_PATH = "/feed.xml";

/** JSON-LD ids, so every page's structured data points at the same organization and site. */
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

export const SOCIAL_PROFILES = {
	instagram: "https://www.instagram.com/ankaralindyhop/",
	facebook: "https://www.facebook.com/ankaralindyhop/",
	youtube: "https://www.youtube.com/@AnkaraLindyHop",
} as const;

/** ISO date of the last change to /gizlilik-politikasi: shown on the page and sent in the sitemap. */
export const PRIVACY_POLICY_UPDATED = "2026-12-15";

export function absoluteUrl(path: string): string {
	return path.startsWith("http") ? path : `${SITE_URL}${path}`;
}

/** A post's only address. Its canonical, sitemap, feed and structured data URLs all come from here. */
export function blogPostPath(slug: string): string {
	return `/blog/${slug}`;
}

export function blogPostUrl(slug: string): string {
	return absoluteUrl(blogPostPath(slug));
}

/** The blog list filtered by a tag: /blog?tag=kadin-danscilar. */
export function blogTagPath(tag: string): string {
	return `/blog?tag=${slugify(tag)}`;
}
