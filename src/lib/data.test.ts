import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { events, posts } from "./data";
import { serializableBlogPostSchema } from "./schemas";
import { slugify } from "./utils";

const publicFile = (sitePath: string) => path.join(process.cwd(), "public", sitePath);

function duplicates(values: readonly (string | number)[]) {
	return values.filter((value, index) => values.indexOf(value) !== index);
}

// The site's content lives in data.ts. These checks stand in for a CMS's validation: a post
// with a broken address or a missing image fails here instead of on the live site.
describe("blog posts", () => {
	it.each(posts.map((post) => [post.slug, post] as const))("%s is valid", (_slug, post) => {
		const { Content, ...metadata } = post;

		expect(serializableBlogPostSchema.safeParse(metadata).error?.issues).toBeUndefined();
		expect(Content).toBeTypeOf("function");
	});

	it("have unique ids and addresses", () => {
		expect(duplicates(posts.map((post) => post.id))).toEqual([]);
		expect(duplicates(posts.map((post) => post.slug))).toEqual([]);
	});

	it("point at images that exist", () => {
		const missing = posts
			.flatMap((post) => (post.image ? [post.image] : []))
			.filter((image) => !existsSync(publicFile(image)));

		expect(missing).toEqual([]);
	});

	it("describe their image", () => {
		expect(posts.filter((post) => post.image && !post.imageAlt).map((post) => post.slug)).toEqual(
			[],
		);
	});

	// /blog?tag=<slug> and ?category=<slug> pick a filter by its slug, so two different labels
	// must never share one.
	it("use tags and categories that stay distinct in a URL", () => {
		const tags = [...new Set(posts.flatMap((post) => post.tags))];
		const categories = [...new Set(posts.map((post) => post.category))];

		expect(duplicates(tags.map(slugify))).toEqual([]);
		expect(duplicates(categories.map(slugify))).toEqual([]);
		expect([...tags, ...categories].filter((label) => slugify(label) === "")).toEqual([]);
	});
});

describe("events", () => {
	it("have unique ids", () => {
		expect(duplicates(events.map((event) => event.id))).toEqual([]);
	});

	it("have dates that can be read", () => {
		const unreadable = events.filter(
			(event) => !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(event.date),
		);

		expect(unreadable.map((event) => event.id)).toEqual([]);
	});

	it("point at images that exist", () => {
		const missing = events
			.flatMap((event) => (event.imageUrl ? [event.imageUrl] : []))
			.filter((image) => !existsSync(publicFile(image)));

		expect(missing).toEqual([]);
	});
});
