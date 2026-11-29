import { afterEach, describe, expect, it, vi } from "vitest";
import {
	type DanceEvent,
	generateEventsStructuredData,
	generateWeeklyEvent,
	getUpcomingEvents,
} from "./events";

afterEach(() => {
	vi.useRealTimers();
});

describe("generateWeeklyEvent", () => {
	it("returns the next Wednesday at 20:00", () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date(2026, 10, 30, 12));

		const event = generateWeeklyEvent();
		const date = new Date(event.date);

		expect(date.getDay()).toBe(3);
		expect(date.getDate()).toBe(2);
		expect(date.getMonth()).toBe(11);
		expect(date.getHours()).toBe(20);
	});

	it("moves to the following week after Wednesday's event starts", () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date(2026, 11, 2, 21));

		const date = new Date(generateWeeklyEvent().date);

		expect(date.getDate()).toBe(9);
		expect(date.getHours()).toBe(20);
	});
});

describe("getUpcomingEvents", () => {
	it("filters past events and sorts upcoming events with the weekly event", () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date("2026-11-29T12:00:00Z"));

		const events: DanceEvent[] = [
			{
				id: "past",
				title: "Past",
				date: "2020-01-01T20:00:00Z",
				location: "Ankara",
				description: "",
			},
			{
				id: "future",
				title: "Future",
				date: "2030-01-01T20:00:00Z",
				location: "Ankara",
				description: "",
			},
		];

		expect(getUpcomingEvents(events).map((event) => event.id)).toEqual([
			expect.stringMatching(/^weekly-/),
			"future",
		]);
	});
});

describe("generateEventsStructuredData", () => {
	it("includes optional rich event fields and Ankara UTC offsets", () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date("2026-11-29T12:00:00Z"));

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
			offers: {
				"@type": "Offer",
				price: 100,
				priceCurrency: "TRY",
				availability: "https://schema.org/InStock",
				url: "https://www.ankaralindyhop.org/etkinlikler/test",
			},
			url: "https://www.ankaralindyhop.org/etkinlikler/test",
		});
	});
});
