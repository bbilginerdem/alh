import { describe, expect, it } from "vitest";
import { SOCIAL_PROFILES } from "./site";
import {
	breadcrumbStructuredData,
	pageStructuredData,
	siteStructuredData,
} from "./structured-data";

const SITE = "https://www.ankaralindyhop.org";

describe("breadcrumbStructuredData", () => {
	it("starts at the homepage and numbers the trail", () => {
		const breadcrumb = breadcrumbStructuredData([
			{ name: "Blog", path: "/blog" },
			{ name: "Count Basie", path: "/blog/count-basie" },
		]);

		expect(breadcrumb["@id"]).toBe(`${SITE}/blog/count-basie#breadcrumb`);
		expect(breadcrumb.itemListElement).toEqual([
			{ "@type": "ListItem", position: 1, name: "Ana Sayfa", item: SITE },
			{ "@type": "ListItem", position: 2, name: "Blog", item: `${SITE}/blog` },
			{ "@type": "ListItem", position: 3, name: "Count Basie", item: `${SITE}/blog/count-basie` },
		]);
	});
});

describe("pageStructuredData", () => {
	it("joins the page to the site, the organization and its breadcrumb", () => {
		const data = pageStructuredData({
			path: "/iletisim",
			name: "İletişim",
			description: "Bize ulaşın.",
			type: "ContactPage",
		});

		expect(data["@graph"]).toEqual([
			expect.objectContaining({
				"@type": "ContactPage",
				"@id": `${SITE}/iletisim#webpage`,
				url: `${SITE}/iletisim`,
				isPartOf: { "@id": `${SITE}/#website` },
				about: { "@id": `${SITE}/#organization` },
				breadcrumb: { "@id": `${SITE}/iletisim#breadcrumb` },
			}),
			expect.objectContaining({
				"@type": "BreadcrumbList",
				"@id": `${SITE}/iletisim#breadcrumb`,
			}),
		]);
	});

	it("is a plain web page unless told otherwise", () => {
		const data = pageStructuredData({ path: "/gonullu-ol", name: "Gönüllü Ol", description: "." });

		expect(data["@graph"]).toContainEqual(expect.objectContaining({ "@type": "WebPage" }));
	});
});

describe("siteStructuredData", () => {
	it("names every social profile as the organization's", () => {
		expect(siteStructuredData["@graph"]).toContainEqual(
			expect.objectContaining({
				"@type": "Organization",
				"@id": `${SITE}/#organization`,
				sameAs: Object.values(SOCIAL_PROFILES),
			}),
		);
	});
});
