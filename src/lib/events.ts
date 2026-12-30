import { absoluteUrl, ORGANIZATION_ID, SITE_NAME, SITE_URL } from "@/lib/site";

type EventAvailability = "InStock" | "SoldOut" | "PreOrder";

interface DanceEventOffer {
	price: number;
	priceCurrency: string;
	availability: EventAvailability;
	url?: string;
}

/** A venue's postal address, for structured data. The card shows `location` instead. */
interface DanceEventPlace {
	name: string;
	streetAddress: string;
	postalCode: string;
	/** District, e.g. "Çankaya". */
	locality: string;
}

export interface DanceEvent {
	id: string;
	title: string;
	/** Ankara wall-clock time without an offset ("2026-12-25T20:00:00"), or a full ISO instant. */
	date: string;
	endDate?: string;
	location: string;
	place?: DanceEventPlace;
	description: string;
	imageUrl?: string;
	linkUrl?: string;
	performer?: string;
	offers?: DanceEventOffer;
	url?: string;
}

// Ankara is UTC+3 all year: Türkiye has not changed its clocks since 2016.
const ANKARA_OFFSET = "+03:00";
const ANKARA_OFFSET_MS = 3 * 60 * 60 * 1000;
const WEDNESDAY = 3;
const WEEKLY_START_HOUR = 20;

// Dates in data.ts are Ankara wall-clock times with no offset.
function withAnkaraOffset(dateString: string): string {
	return /(Z|[+-]\d{2}:\d{2})$/.test(dateString) ? dateString : `${dateString}${ANKARA_OFFSET}`;
}

/** The instant an event starts, read the same way on the server (UTC) and in any browser. */
export function eventTime(event: DanceEvent): number {
	return new Date(withAnkaraOffset(event.date)).getTime();
}

/** "2026-12-30T20:00:00" for a UTC-based date that stands for Ankara's wall clock. */
function wallClock(date: Date): string {
	return date.toISOString().slice(0, 19);
}

/**
 * The weekly practice and social: the coming Wednesday, 20:00 to midnight in Ankara. The day
 * is worked out on Ankara's clock, so the server (UTC) and visitors anywhere get the same one.
 */
export function generateWeeklyEvent(): DanceEvent {
	// A date whose UTC fields read as Ankara's wall clock.
	const ankaraNow = new Date(Date.now() + ANKARA_OFFSET_MS);
	const start = new Date(ankaraNow);
	start.setUTCHours(WEEKLY_START_HOUR, 0, 0, 0);
	start.setUTCDate(start.getUTCDate() + ((WEDNESDAY - start.getUTCDay() + 7) % 7));

	// On a Wednesday evening, once tonight's has started, show next week's.
	if (start.getTime() <= ankaraNow.getTime()) {
		start.setUTCDate(start.getUTCDate() + 7);
	}

	const date = wallClock(start);

	return {
		id: `weekly-${date.slice(0, 10)}`,
		title: "Ankara Lindy Hop - Pratik & Parti",
		date,
		endDate: wallClock(new Date(start.getTime() + 4 * 60 * 60 * 1000)),
		location:
			"Rasa Brasserie, Meşrutiyet, Selanik Caddesi, Raymar Hotel No:74, 06420 Çankaya/Ankara",
		place: {
			name: "Rasa Brasserie",
			streetAddress: "Meşrutiyet, Selanik Caddesi No:74 (Raymar Hotel)",
			postalCode: "06420",
			locality: "Çankaya",
		},
		description:
			"Ankara Lindy Hop haftalık dans buluşması. Yeni başlayanlar ve tüm seviyeler davetlidir!",
		imageUrl: "/images/events/weekly-event.webp",
		// Free to join.
		offers: { price: 0, priceCurrency: "TRY", availability: "InStock", url: "/etkinlikler" },
	};
}

/** "25 Aralık 2026 20:00": the time at the venue, whatever the reader's own time zone. */
export function formatEventDate(event: DanceEvent): string {
	return new Date(eventTime(event)).toLocaleDateString("tr-TR", {
		timeZone: "Europe/Istanbul",
		year: "numeric",
		month: "long",
		day: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
}

export function getUpcomingEvents(events: DanceEvent[]): DanceEvent[] {
	const now = Date.now();
	const scheduled = events.filter((event) => eventTime(event) >= now);

	return [...scheduled, generateWeeklyEvent()].toSorted((a, b) => eventTime(a) - eventTime(b));
}

function placeStructuredData(event: DanceEvent) {
	return {
		"@type": "Place",
		name: event.place?.name ?? event.location,
		address: {
			"@type": "PostalAddress",
			streetAddress: event.place?.streetAddress,
			postalCode: event.place?.postalCode,
			addressLocality: event.place?.locality ?? "Ankara",
			addressRegion: "Ankara",
			addressCountry: "TR",
		},
	};
}

export function generateEventsStructuredData(events: DanceEvent[]) {
	return getUpcomingEvents(events).map((event) => ({
		"@context": "https://schema.org",
		"@type": "DanceEvent",
		name: event.title,
		description: event.description,
		startDate: withAnkaraOffset(event.date),
		endDate: event.endDate ? withAnkaraOffset(event.endDate) : undefined,
		eventStatus: "https://schema.org/EventScheduled",
		eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
		location: placeStructuredData(event),
		image: event.imageUrl ? [absoluteUrl(event.imageUrl)] : undefined,
		organizer: {
			"@type": "Organization",
			"@id": ORGANIZATION_ID,
			name: SITE_NAME,
			url: SITE_URL,
		},
		performer: event.performer ? { "@type": "Person", name: event.performer } : undefined,
		isAccessibleForFree: event.offers ? event.offers.price === 0 : undefined,
		offers: event.offers
			? {
					"@type": "Offer",
					price: event.offers.price,
					priceCurrency: event.offers.priceCurrency,
					availability: `https://schema.org/${event.offers.availability}`,
					url: event.offers.url ? absoluteUrl(event.offers.url) : undefined,
				}
			: undefined,
		// Events have no page of their own, so each points at the list it appears on.
		url: absoluteUrl(event.url ?? "/etkinlikler"),
	}));
}
