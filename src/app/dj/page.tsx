import type { Metadata } from "next";
import { DjVoting } from "@/components/dj/DjVoting";
import CustomBlackLayout from "@/components/ui/CustomBlackLayout";

export const metadata: Metadata = {
	title: "DJ Oylaması",
	robots: { index: false, follow: false },
};

export default function DjPage() {
	return (
		// items-stretch: song names that don't wrap would otherwise widen the centered column past the screen.
		<CustomBlackLayout className="items-stretch">
			<DjVoting />
		</CustomBlackLayout>
	);
}
