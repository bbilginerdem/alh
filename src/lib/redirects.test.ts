import { existsSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import nextConfig from "../../next.config";
import { posts } from "./data";

type Redirect = Awaited<ReturnType<NonNullable<typeof nextConfig.redirects>>>[number];

const publicFile = (sitePath: string) => path.join(process.cwd(), "public", sitePath);
const from = (prefix: string) => (redirect: Redirect) => redirect.source.startsWith(prefix);

describe("redirects", () => {
	let redirects: Redirect[] = [];

	beforeAll(async () => {
		redirects = (await nextConfig.redirects?.()) ?? [];
	});

	it("are all permanent", () => {
		expect(redirects.length).toBeGreaterThan(0);
		expect(redirects.filter((redirect) => !redirect.permanent)).toEqual([]);
	});

	it("never chain or repeat", () => {
		const sources = redirects.map((redirect) => redirect.source);

		expect(redirects.filter((redirect) => sources.includes(redirect.destination))).toEqual([]);
		expect(sources.filter((source, index) => sources.indexOf(source) !== index)).toEqual([]);
	});

	it("send old image addresses to files that exist", () => {
		const images = redirects.filter(from("/images/"));

		expect(images.length).toBeGreaterThan(0);
		expect(images.filter((redirect) => !existsSync(publicFile(redirect.destination)))).toEqual([]);
		// A file left at an old address could never be reached: the redirect wins.
		expect(images.filter((redirect) => existsSync(publicFile(redirect.source)))).toEqual([]);
	});

	it("send old post addresses to posts that exist", () => {
		const slugs = new Set(posts.map((post) => post.slug));
		const slugOf = (address: string) => address.replace("/blog/", "");
		const renamed = redirects.filter(from("/blog/"));

		expect(renamed.length).toBeGreaterThan(0);
		expect(renamed.filter((redirect) => !slugs.has(slugOf(redirect.destination)))).toEqual([]);
		expect(renamed.filter((redirect) => slugs.has(slugOf(redirect.source)))).toEqual([]);
	});
});
