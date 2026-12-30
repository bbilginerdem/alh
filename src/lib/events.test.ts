import { afterEach, describe, expect, it, vi } from "vitest";
import {
	type DanceEvent,
	formatEventDate,
	generateEventsStructuredData,
	generateWeeklyEvent,
	getUpcomingEvents,
} from "./events";

const SITE = "https://www.ankaralindyhop.org";

function setNow(isoInstant: string) {
	vi.useFakeTimers();
	vi.setSystemTime(new Date(isoInstant));
}

function eventAt(id: string, date: string): DanceEvent {
	return { id, title: id, date, location: "Ankara", description: "" };
}

afterEach(() => {
	vi.useRealTimers();
});

// Instants are given in UTC so these tests mean the same on any machine. Ankara is UTC+3.
describe("generateWeeklyEvent", () => {
	it("returns the coming Wednesday, 20:00 to midnight in Ankara", () => {
		// Monday 12:00 in Ankara.
		setNow("2026-11-30T09:00:00Z");

		const event = generateWeeklyEvent();

		expect(event.id).toBe("weekly-2026-12-02");
		expect(event.date).toBe("2026-12-02T20:00:00");
		expect(event.endDate).toBe("2026-12-03T00:00:00");
	});

	it("still shows tonight's event until it starts", () => {
		// Wednesday 19:59 in Ankara.
		setNow("2026-12-02T16:59:00Z");

		expect(generateWeeklyEvent().date).toBe("2026-12-02T20:00:00");
	});

	it("moves to the following week once Wednesday's event has started", () => {
		// Wednesday 20:00 in Ankara.
		setNow("2026-12-02T17:00:00Z");

		expect(generateWeeklyEvent().date).toBe("2026-12-09T20:00:00");
	});

	it("goes by Ankara's day when it is already Thursday there but still Wednesday in UTC", () => {
		// Thursday 00:30 in Ankara.
		setNow("2026-12-02T21:30:00Z");

		expect(generateWeeklyEvent().date).toBe("2026-12-09T20:00:00");
	});

	it("goes by Ankara's day when it is already Wednesday there but still Tuesday in UTC", () => {
		// Wednesday 01:00 in Ankara.
		setNow("2026-12-01T22:00:00Z");

		expect(generateWeeklyEvent().date).toBe("2026-12-02T20:00:00");
	});
});

describe("getUpcomingEvents", () => {
	it("filters past events and sorts upcoming events with the weekly event", () => {
		setNow("2026-11-29T12:00:00Z");

		const events = [
			eventAt("past", "2020-01-01T20:00:00Z"),
			eventAt("future", "2030-01-01T20:00:00Z"),
		];

		expect(getUpcomingEvents(events).map((event) => event.id)).toEqual([
			"weekly-2026-12-02",
			"future",
		]);
	});

	it("reads a date without an offset as Ankara time", () => {
		// Friday 20:30 in Ankara: the 20:00 event has started, the 21:00 one has not.
		setNow("2026-12-25T17:30:00Z");

		const events = [
			eventAt("started", "2026-12-25T20:00:00"),
			eventAt("later", "2026-12-25T21:00:00"),
		];

		expect(getUpcomingEvents(events).map((event) => event.id)).toEqual([
			"later",
			"weekly-2026-12-30",
		]);
	});
});

describe("formatEventDate", () => {
	it("prints the time at the venue", () => {
		expect(formatEventDate(eventAt("party", "2026-12-25T20:00:00"))).toBe("25 Aralık 2026 20:00");
		expect(formatEventDate(eventAt("party", "2026-12-25T17:00:00Z"))).toBe("25 Aralık 2026 20:00");
	});
});

describe("generateEventsStructuredData", () => {
	it("includes optional rich event fields and Ankara UTC offsets", () => {
		setNow("2026-11-29T12:00:00Z");

		const event: DanceEvent = {
			id: "rich-event",
			title: "Test partisi",
			date: "2026-12-02T20:00:00",
			endDate: "2026-12-03T00:00:00",
			location: "Ankara",
			description: "Test açıklaması",
			performer: "Test DJ",
			offers: {
				price: 100,
				priceCurrency: "TRY",
				availability: "InStock",
				url: "/etkinlikler/test",
			},
			url: "/etkinlikler/test",
		};

		const structuredData = generateEventsStructuredData([event]).find(
			(item) => item.name === event.title,
		);

		expect(structuredData).toMatchObject({
			startDate: "2026-12-02T20:00:00+03:00",
			endDate: "2026-12-03T00:00:00+03:00",
			performer: { "@type": "Person", name: "Test DJ" },
			organizer: { "@type": "Organization", "@id": `${SITE}/#organization` },
			isAccessibleForFree: false,
			offers: {
				"@type": "Offer",
				price: 100,
				priceCurrency: "TRY",
				availability: "https://schema.org/InStock",
				url: `${SITE}/etkinlikler/test`,
			},
			url: `${SITE}/etkinlikler/test`,
		});
	});

	it("describes the weekly event as free, at its venue, on the events page", () => {
		setNow("2026-11-29T12:00:00Z");

		const [weekly] = generateEventsStructuredData([]);

		expect(weekly).toMatchObject({
			"@type": "DanceEvent",
			startDate: "2026-12-02T20:00:00+03:00",
			endDate: "2026-12-03T00:00:00+03:00",
			isAccessibleForFree: true,
			offers: { price: 0, priceCurrency: "TRY", url: `${SITE}/etkinlikler` },
			location: {
				"@type": "Place",
				name: "Rasa Brasserie",
				address: { postalCode: "06420", addressLocality: "Çankaya", addressCountry: "TR" },
			},
			url: `${SITE}/etkinlikler`,
		});
	});

	it("leaves price fields out when an event's price is not known", () => {
		setNow("2026-11-29T12:00:00Z");

		const structuredData = generateEventsStructuredData([
			eventAt("no-price", "2026-12-05T20:00:00"),
		]).find((item) => item.name === "no-price");

		expect(structuredData?.offers).toBeUndefined();
		expect(structuredData?.isAccessibleForFree).toBeUndefined();
		expect(structuredData?.url).toBe(`${SITE}/etkinlikler`);
	});
});
