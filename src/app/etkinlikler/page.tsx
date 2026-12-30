import type { Metadata } from "next";
import { EventsList } from "@/components/EventsList";
import { JsonLd } from "@/components/JsonLd";
import CustomBlackLayout from "@/components/ui/CustomBlackLayout";
import { events } from "@/lib/data";
import { generateEventsStructuredData } from "@/lib/events";
import { pageAlternates, socialMetadata } from "@/lib/metadata";
import { pageStructuredData } from "@/lib/structured-data";

// Keeps the DanceEvent JSON-LD's upcoming/past split accurate without giving up caching.
export const revalidate = 3600;

const description =
	"Ankara Lindy Hop topluluğunun yaklaşan dans partileri, atölyeleri ve swing etkinlikleri. Bize katılın ve dansın neşesini paylaşın.";

export const metadata: Metadata = {
	title: "Swing Dans Etkinlikleri ve Partileri",
	description,
	...socialMetadata({
		title: "Etkinlikler | Ankara Lindy Hop",
		description: "Yaklaşan dans partileri, atölyeleri ve swing etkinliklerimizi takip edin.",
		url: "/etkinlikler",
	}),
	alternates: pageAlternates("/etkinlikler"),
};

const EventsPage: React.FC = () => {
	return (
		<CustomBlackLayout>
			<JsonLd
				id="events-page-structured-data"
				data={pageStructuredData({
					path: "/etkinlikler",
					name: "Etkinlikler",
					description,
					type: "CollectionPage",
				})}
			/>
			<JsonLd id="events-structured-data" data={generateEventsStructuredData(events)} />
			<EventsList events={events} />
		</CustomBlackLayout>
	);
};

export default EventsPage;
