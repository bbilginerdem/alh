import { describe, expect, it } from "vitest";
import {
	getTransitionDirection,
	getTransitionLabel,
	shouldAnimateNavigation,
} from "./page-transition";

const site = (path: string) => new URL(path, "https://ankaralindyhop.org");

describe("shouldAnimateNavigation", () => {
	it("animates a move to another page", () => {
		expect(shouldAnimateNavigation(site("/iletisim"), site("/blog"))).toBe(true);
		expect(shouldAnimateNavigation(site("/#about"), site("/blog"))).toBe(true);
	});

	it("skips same-page hash and query changes", () => {
		expect(shouldAnimateNavigation(site("/blog?sort=oldest"), site("/blog"))).toBe(false);
		expect(shouldAnimateNavigation(site("/#about"), site("/"))).toBe(false);
	});

	it("skips other sites and files", () => {
		expect(
			shouldAnimateNavigation(new URL("https://instagram.com/ankaralindyhop"), site("/")),
		).toBe(false);
		expect(shouldAnimateNavigation(site("/feed.xml"), site("/blog"))).toBe(false);
	});
});

describe("getTransitionDirection", () => {
	it("follows navbar order between sections", () => {
		expect(getTransitionDirection("/blog", "/iletisim")).toBe(1);
		expect(getTransitionDirection("/iletisim", "/blog")).toBe(-1);
		expect(getTransitionDirection("/etkinlikler", "/")).toBe(-1);
	});

	it("goes forward into a post and back out of it", () => {
		expect(getTransitionDirection("/blog", "/blog/frankie-manning")).toBe(1);
		expect(getTransitionDirection("/blog/frankie-manning", "/blog")).toBe(-1);
		expect(getTransitionDirection("/blog/a", "/blog/b")).toBe(1);
	});

	it("defaults to forward for unknown pages", () => {
		expect(getTransitionDirection("/blog", "/bilinmeyen")).toBe(1);
	});
});

describe("getTransitionLabel", () => {
	it("names the section of the destination", () => {
		expect(getTransitionLabel("/iletisim")).toBe("iletişim");
		expect(getTransitionLabel("/blog/frankie-manning")).toBe("blog");
		expect(getTransitionLabel("/")).toBe("ana sayfa");
		expect(getTransitionLabel("/bilinmeyen")).toBe("");
	});
});
