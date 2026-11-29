import { describe, expect, it } from "vitest";
import {
	contactFormSchema,
	type SerializableBlogMetadata,
	serializableBlogPostSchema,
} from "./schemas";

describe("contactFormSchema", () => {
	it("accepts valid contact data and trims the message", () => {
		const result = contactFormSchema.parse({
			senderEmail: "test@example.com",
			message: "  Merhaba  ",
		});

		expect(result).toEqual({ senderEmail: "test@example.com", message: "Merhaba" });
	});

	it("rejects invalid email addresses", () => {
		expect(
			contactFormSchema.safeParse({ senderEmail: "invalid", message: "Merhaba" }).success,
		).toBe(false);
	});

	it("rejects blank and oversized messages", () => {
		expect(
			contactFormSchema.safeParse({ senderEmail: "test@example.com", message: "   " }).success,
		).toBe(false);
		expect(
			contactFormSchema.safeParse({
				senderEmail: "test@example.com",
				message: "a".repeat(5001),
			}).success,
		).toBe(false);
	});
});

describe("serializableBlogPostSchema", () => {
	const post: SerializableBlogMetadata = {
		id: 1,
		title: "Test yazısı",
		slug: "test-yazisi",
		publishDate: "2026-01-01T10:00:00Z",
		author: "Ankara Lindy Hop",
		excerpt: "Kısa açıklama",
		readingTime: 2,
		tags: ["Lindy Hop"],
		category: "Dans",
		seo: {
			metaDescription: "Açıklama",
			keywords: ["lindy hop"],
		},
	};

	it("accepts valid serializable metadata", () => {
		expect(serializableBlogPostSchema.parse(post)).toEqual(post);
	});

	it("rejects invalid publish dates", () => {
		expect(
			serializableBlogPostSchema.safeParse({ ...post, publishDate: "01.01.2026" }).success,
		).toBe(false);
	});
});
