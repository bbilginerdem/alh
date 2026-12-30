import {
	absoluteUrl,
	ORGANIZATION_ID,
	SITE_NAME,
	SITE_URL,
	SOCIAL_PROFILES,
	WEBSITE_ID,
} from "@/lib/site";

const LANGUAGE = "tr-TR";

const logo = {
	"@type": "ImageObject",
	url: absoluteUrl("/images/logo.png"),
	width: 1024,
	height: 1024,
};

/**
 * The organization as other nodes name it. The id joins it to the full node in the root
 * layout; the name and logo are repeated for readers that don't join nodes by id.
 */
export const organizationReference = {
	"@type": "Organization",
	"@id": ORGANIZATION_ID,
	name: SITE_NAME,
	url: SITE_URL,
	logo,
};

/** Organization + WebSite, rendered once in the root layout. */
export const siteStructuredData = {
	"@context": "https://schema.org",
	"@graph": [
		{
			"@type": "Organization",
			"@id": ORGANIZATION_ID,
			name: SITE_NAME,
			alternateName: ["ALH", "Ankara Lindy Hop Topluluğu"],
			url: SITE_URL,
			logo,
			image: absoluteUrl("/images/og-image.png"),
			description:
				"Ankara'da Lindy Hop ve swing dansını sevdirmek, yaymak ve dans kültürünü canlı tutmak için 2018'de kurulmuş, kâr amacı gütmeyen gönüllü bir dans topluluğu.",
			foundingDate: "2018",
			areaServed: { "@type": "City", name: "Ankara" },
			address: {
				"@type": "PostalAddress",
				addressLocality: "Ankara",
				addressCountry: "TR",
			},
			sameAs: Object.values(SOCIAL_PROFILES),
			contactPoint: {
				"@type": "ContactPoint",
				email: "iletisim@ankaralindyhop.org",
				contactType: "customer support",
			},
		},
		{
			"@type": "WebSite",
			"@id": WEBSITE_ID,
			url: SITE_URL,
			name: SITE_NAME,
			alternateName: "ALH",
			description:
				"Ankara'nın en aktif Lindy Hop ve swing dans topluluğu. Etkinlikler, partiler, eğitimler ve dans kültürü.",
			inLanguage: LANGUAGE,
			publisher: { "@id": ORGANIZATION_ID },
		},
	],
};

interface Crumb {
	name: string;
	/** Site path ("/blog") or absolute URL. */
	path: string;
}

/**
 * The trail search results show in place of the raw address, e.g. "ankaralindyhop.org ›
 * Blog › Count Basie". "Ana Sayfa" is added in front; pass the rest in order.
 */
export function breadcrumbStructuredData(trail: Crumb[]) {
	const crumbs = [{ name: "Ana Sayfa", path: SITE_URL }, ...trail];
	const last = crumbs.at(-1)?.path ?? SITE_URL;

	return {
		"@type": "BreadcrumbList",
		"@id": `${absoluteUrl(last)}#breadcrumb`,
		itemListElement: crumbs.map((crumb, index) => ({
			"@type": "ListItem",
			position: index + 1,
			name: crumb.name,
			item: absoluteUrl(crumb.path),
		})),
	};
}

interface PageInput {
	path: string;
	name: string;
	description: string;
	type?: "WebPage" | "ContactPage" | "CollectionPage";
}

/** WebPage + breadcrumb for a top-level page such as /etkinlikler. */
export function pageStructuredData({ path, name, description, type = "WebPage" }: PageInput) {
	const url = absoluteUrl(path);
	const breadcrumb = breadcrumbStructuredData([{ name, path }]);

	return {
		"@context": "https://schema.org",
		"@graph": [
			{
				"@type": type,
				"@id": `${url}#webpage`,
				url,
				name,
				description,
				inLanguage: LANGUAGE,
				isPartOf: { "@id": WEBSITE_ID },
				about: { "@id": ORGANIZATION_ID },
				breadcrumb: { "@id": breadcrumb["@id"] },
			},
			breadcrumb,
		],
	};
}
