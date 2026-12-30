import type { NextConfig } from "next";

// Images that were renamed to say what they show. The old addresses keep working, so image
// search results and old social previews don't break. Never reuse a name on the left: the
// redirect wins over a file in public/.
const RENAMED_IMAGES: Record<string, string> = {
	"/images/about.webp": "/images/ankara-lindy-hop-toplulugu.webp",
	"/images/contact.webp": "/images/ankara-lindy-hop-parti-gecesi.webp",
	"/images/features-1.webp": "/images/ankara-lindy-hop-sosyal-dans.webp",
	"/images/features-2.webp": "/images/ankara-lindy-hop-grup-fotografi.webp",
	"/images/features-3.webp": "/images/ankara-swing-dans-canli-muzik.webp",
	"/images/features-4.webp": "/images/ankara-swing-dans-partisi.webp",
	"/images/blogs/1.webp": "/images/blogs/frankie-manning.webp",
	"/images/blogs/2.webp": "/images/blogs/norma-miller.webp",
	"/images/blogs/3.webp": "/images/blogs/lindy-hop-tarihi.webp",
	"/images/blogs/4.webp": "/images/blogs/duke-ellington.webp",
	"/images/blogs/5.webp": "/images/blogs/earl-hines.webp",
	"/images/blogs/6.webp": "/images/blogs/tommy-dorsey.webp",
	"/images/blogs/7.webp": "/images/blogs/count-basie.webp",
	"/images/blogs/8.webp": "/images/blogs/ella-fitzgerald.webp",
	"/images/blogs/9.webp": "/images/blogs/big-joe-turner.webp",
	"/images/blogs/10.webp": "/images/blogs/duke-ellington-never-no-lament.webp",
	"/images/blogs/11-1.webp": "/images/blogs/sammy-davis-jr-genclik.webp",
	"/images/blogs/11-2.webp": "/images/blogs/sammy-davis-jr-rat-pack.webp",
	"/images/blogs/11-3.webp": "/images/blogs/sammy-davis-jr-sahnede.webp",
	"/images/blogs/11-4.webp": "/images/blogs/sammy-davis-jr.webp",
};

// Blog posts whose address changed after they were published.
const RENAMED_POSTS: Record<string, string> = {
	"duke-ellington-blanton-webster": "duke-ellington-never-no-lament",
};

const nextConfig: NextConfig = {
	poweredByHeader: false,

	images: {
		formats: ["image/avif", "image/webp"],
		deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
		imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
		minimumCacheTTL: 31536000,
		qualities: [85, 90, 95],
	},

	compress: true,

	redirects() {
		return [
			// The song voting page's old address.
			{ source: "/dj", destination: "/calma-listesi-olustur", permanent: true },
			// Addresses feed readers try before they find the real one.
			...["/rss", "/rss.xml", "/feed"].map((source) => ({
				source,
				destination: "/feed.xml",
				permanent: true,
			})),
			...Object.entries(RENAMED_POSTS).map(([from, to]) => ({
				source: `/blog/${from}`,
				destination: `/blog/${to}`,
				permanent: true,
			})),
			// The resized copies (/_next/image?url=<old address>) need no rule of their own: the
			// image optimizer follows these redirects and serves the renamed file.
			...Object.entries(RENAMED_IMAGES).map(([source, destination]) => ({
				source,
				destination,
				permanent: true,
			})),
		];
	},

	headers() {
		return [
			{
				source: "/:path*",
				headers: [
					{
						key: "Strict-Transport-Security",
						value: "max-age=31536000; includeSubDomains; preload",
					},
					{ key: "X-Content-Type-Options", value: "nosniff" },
					{ key: "X-Frame-Options", value: "SAMEORIGIN" },
					{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
					{
						key: "Permissions-Policy",
						value: "camera=(), microphone=(), geolocation=()",
					},
				],
			},
			{
				// The owner page and the voting endpoints: never framed, never sent to other sites as
				// a referrer, never indexed. (Later rules win over the site-wide ones above.)
				source: "/api/dj/:path*",
				headers: [
					{ key: "X-Frame-Options", value: "DENY" },
					{ key: "Referrer-Policy", value: "same-origin" },
					{ key: "X-Robots-Tag", value: "noindex, nofollow" },
				],
			},
			{
				source: "/sw.js",
				headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }],
			},
			{
				source: "/videos/:path*",
				headers: [
					{
						key: "Cache-Control",
						value: "public, max-age=31536000, stale-while-revalidate=86400",
					},
				],
			},
		];
	},
};

export default nextConfig;
