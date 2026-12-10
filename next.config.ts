import type { NextConfig } from "next";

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
