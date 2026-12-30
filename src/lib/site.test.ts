import { describe, expect, it } from "vitest";
import { absoluteUrl, blogPostPath, blogPostUrl, blogTagPath } from "./site";

describe("site URLs", () => {
	it("makes site paths absolute and leaves full URLs alone", () => {
		expect(absoluteUrl("/blog")).toBe("https://www.ankaralindyhop.org/blog");
		expect(absoluteUrl("https://example.com/a")).toBe("https://example.com/a");
	});

	it("builds a post's address from its slug", () => {
		expect(blogPostPath("count-basie")).toBe("/blog/count-basie");
		expect(blogPostUrl("count-basie")).toBe("https://www.ankaralindyhop.org/blog/count-basie");
	});

	it("links a tag with plain ASCII words, not percent-encoded Turkish", () => {
		expect(blogTagPath("Kadın Dansçılar")).toBe("/blog?tag=kadin-danscilar");
	});
});
