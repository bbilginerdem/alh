import type { Metadata } from "next";
import { DjVoting } from "@/components/dj/DjVoting";
import CustomBlackLayout from "@/components/ui/CustomBlackLayout";
import { pageAlternates, socialMetadata } from "@/lib/metadata";
import { SITE_NAME } from "@/lib/site";

const title = "Şarkını Seç";
const description =
	"Ankara Lindy Hop partisinin çalma listesini birlikte oluşturuyoruz: dinlemek istediğin swing şarkısına oy ver.";

// Not indexed: the page only makes sense during a party. It still names itself, so a link
// shared in a chat previews as this page and not as the homepage.
export const metadata: Metadata = {
	title,
	description,
	robots: { index: false, follow: false },
	alternates: pageAlternates("/calma-listesi-olustur"),
	...socialMetadata({
		title: `${title} | ${SITE_NAME}`,
		description,
		url: "/calma-listesi-olustur",
	}),
};

export default function DjPage() {
	return (
		// items-stretch: song names that don't wrap would otherwise widen the centered column past the screen.
		<CustomBlackLayout className="items-stretch">
			<DjVoting />
		</CustomBlackLayout>
	);
}
