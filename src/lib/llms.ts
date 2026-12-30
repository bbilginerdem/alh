import type { SerializableBlogMetadata } from "@/lib/schemas";
import { absoluteUrl, blogPostUrl, SITE_URL, SOCIAL_PROFILES } from "@/lib/site";

const PAGES = [
	{
		name: "Ana Sayfa",
		path: "",
		about: "Topluluk hakkında genel bilgi, haftalık buluşma ve iletişim.",
	},
	{
		name: "Etkinlikler",
		path: "/etkinlikler",
		about: "Haftalık pratik ve sosyal dans, partiler ve geçmiş etkinlikler.",
	},
	{
		name: "Blog",
		path: "/blog",
		about: "Lindy Hop ve swing dans tarihi, müzisyen biyografileri ve dans kültürü yazıları.",
	},
	{ name: "İletişim", path: "/iletisim", about: "İletişim formu ile bize ulaşın." },
	{
		name: "Gönüllü Ol",
		path: "/gonullu-ol",
		about: "Topluluğa gönüllü olarak katkıda bulunun.",
	},
	{
		name: "Topluluk İlkeleri",
		path: "/topluluk-ilkeleri",
		about: "Topluluk kuralları ve davranış ilkeleri.",
	},
	{
		name: "Gizlilik Politikası",
		path: "/gizlilik-politikasi",
		about: "Kişisel verilerin korunması ve gizlilik politikası.",
	},
];

/**
 * /llms.txt: a plain-text guide to the site for AI assistants (llmstxt.org). The post list is
 * built from the blog data, so a new post appears here with its link without anyone editing it.
 */
export function generateLlmsTxt(posts: SerializableBlogMetadata[]): string {
	const newestFirst = posts.toSorted(
		(a, b) => new Date(b.publishDate).getTime() - new Date(a.publishDate).getTime(),
	);

	return `# Ankara Lindy Hop

> Ankara'nın en aktif Lindy Hop ve swing dans topluluğu.

## Hakkımızda

Ankara Lindy Hop, Ankara'da Lindy Hop ve swing dansını sevdirmek, yaymak ve dans kültürünü canlı tutmak amacıyla kurulmuş gönüllü bir topluluktur. Topluluğumuz tamamen gönüllü üyeler tarafından yürütülmektedir ve hiçbir üye maddi kazanç amacı gütmemektedir.

Her çarşamba 20:00-00:00 arasında Ankara'da Rasa Brasserie'de (Selanik Caddesi, Çankaya) ücretsiz pratik ve sosyal dans için buluşuyoruz.

## Sayfalar

${PAGES.map((page) => `- [${page.name}](${SITE_URL}${page.path}): ${page.about}`).join("\n")}

## Blog Yazıları

${newestFirst.map((post) => `- [${post.title}](${blogPostUrl(post.slug)}): ${post.excerpt}`).join("\n")}

## Beslemeler

- [RSS](${absoluteUrl("/feed.xml")}): Blog yazıları.
- [Site haritası](${absoluteUrl("/sitemap.xml")}): Tüm sayfalar.

## İletişim

- Web: ${SITE_URL}
- E-posta: ankaralindyhop2018@gmail.com
- Instagram: ${SOCIAL_PROFILES.instagram}
- Facebook: ${SOCIAL_PROFILES.facebook}
- YouTube: ${SOCIAL_PROFILES.youtube}
`;
}
