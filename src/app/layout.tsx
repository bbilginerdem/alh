import type { Metadata } from "next";
import { Almendra_SC, Inter } from "next/font/google";
import { Toaster } from "react-hot-toast";
import AnalyticsGate from "@/components/AnalyticsGate";
import CookieConsent from "@/components/CookieConsent";
import { CookieConsentProvider } from "@/components/CookieConsentProvider";
import Footer from "@/components/Footer";
import { JsonLd } from "@/components/JsonLd";
import Navbar from "@/components/Navbar";
import PageTransition from "@/components/PageTransition";
import PWAInstallPrompt from "@/components/PWAInstallPrompt";
import PWARegistration from "@/components/PWARegistration";
import { CONSENT_PENDING_SCRIPT } from "@/lib/consent";
import { pageAlternates } from "@/lib/metadata";
import { SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/site";
import { siteStructuredData } from "@/lib/structured-data";
import "./globals.css";

const inter = Inter({
	subsets: ["latin"],
	variable: "--font-inter",
	display: "swap",
});

const almendraSC = Almendra_SC({
	subsets: ["latin"],
	variable: "--font-almendra-sc",
	weight: "400",
	display: "swap",
});

export const metadata: Metadata = {
	metadataBase: new URL(SITE_URL),
	title: {
		default: SITE_TITLE,
		template: `%s | ${SITE_NAME}`,
	},
	description:
		"Ankara Lindy Hop, Ankara'nın en aktif Lindy Hop ve swing dans topluluğu. Etkinlikler, partiler, eğitimler ve dans kültürünü takip edin.",
	applicationName: SITE_NAME,
	keywords: [
		"Ankara Lindy Hop",
		"Lindy Hop Ankara",
		"swing dans",
		"jazz dans",
		"jazz dansı",
		"caz dans",
		"caz dansı",
		"dans partileri Ankara",
		"dans eğitimi Ankara",
		"swing dans topluluğu",
		"vintage dans Ankara",
	],
	authors: [{ name: "Ankara Lindy Hop Topluluğu" }],
	creator: SITE_NAME,
	publisher: SITE_NAME,
	formatDetection: { email: false, address: false, telephone: false },
	// Lets search results show the full snippet and a large image preview instead of a thumbnail.
	robots: {
		index: true,
		follow: true,
		"max-image-preview": "large",
		"max-snippet": -1,
		"max-video-preview": -1,
	},
	openGraph: {
		title: SITE_TITLE,
		description:
			"Ankara'nın en aktif lindy hop ve swing dans topluluğu. Etkinlikler, partiler ve dans kültürünü keşfedin.",
		url: "/",
		siteName: SITE_NAME,
		locale: "tr_TR",
		type: "website",
	},
	icons: {
		icon: [
			{ url: "/favicon/favicon.ico" },
			{ url: "/favicon/favicon-16x16.png", sizes: "16x16", type: "image/png" },
			{ url: "/favicon/favicon-32x32.png", sizes: "32x32", type: "image/png" },
			{
				url: "/favicon/android-chrome-192x192.png",
				sizes: "192x192",
				type: "image/png",
			},
			{
				url: "/favicon/android-chrome-512x512.png",
				sizes: "512x512",
				type: "image/png",
			},
		],
		apple: [
			{
				url: "/favicon/apple-touch-icon.png",
				sizes: "180x180",
				type: "image/png",
			},
		],
	},
	manifest: "/manifest.json",
	alternates: pageAlternates("/"),
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		// suppressHydrationWarning: the consent script below may add data-consent-pending.
		<html lang="tr" data-scroll-behavior="smooth" suppressHydrationWarning>
			<body className={`${inter.variable} ${almendraSC.variable} antialiased`}>
				<script
					id="cookie-consent-check"
					dangerouslySetInnerHTML={{ __html: CONSENT_PENDING_SCRIPT }}
				/>
				<JsonLd id="organization-ld-json" data={siteStructuredData} />
				<main className="min-h-screen w-full overflow-x-hidden">
					<CookieConsentProvider>
						<Navbar />
						<PageTransition>
							{children}
							<Footer />
						</PageTransition>
						<AnalyticsGate />
						<Toaster
							position="top-center"
							toastOptions={{
								style: { background: "#fdba74", color: "#18181b" },
								success: {
									style: { background: "#fdba74", color: "#18181b" },
									iconTheme: { primary: "#18181b", secondary: "#fdba74" },
								},
								error: {
									style: { background: "#f87171", color: "#18181b" },
								},
							}}
						/>
						<CookieConsent />
					</CookieConsentProvider>
					<PWARegistration />
					<PWAInstallPrompt />
				</main>
			</body>
		</html>
	);
}
