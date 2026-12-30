import { describe, expect, it } from "vitest";
import { cn, getErrorMessage, slugify } from "./utils";

describe("cn", () => {
	it("merges conditional classes and resolves Tailwind conflicts", () => {
		expect(cn("px-2", false && "hidden", { "font-bold": true }, "px-4")).toBe("font-bold px-4");
	});
});

describe("getErrorMessage", () => {
	it("extracts messages from supported error shapes", () => {
		expect(getErrorMessage(new Error("failed"))).toBe("failed");
		expect(getErrorMessage({ message: "invalid" })).toBe("invalid");
		expect(getErrorMessage("denied")).toBe("denied");
		expect(getErrorMessage(null)).toBe("Something went wrong");
	});
});

describe("slugify", () => {
	it("turns Turkish labels into lowercase ASCII words joined by hyphens", () => {
		expect(slugify("Kadın Dansçılar")).toBe("kadin-danscilar");
		expect(slugify("  Çığ   ŞüÖ  ")).toBe("cig-suo");
		expect(slugify("IŞIK İzmir")).toBe("isik-izmir");
	});

	it("drops apostrophes and accents, and collapses punctuation", () => {
		expect(slugify("Whitey's Lindy Hoppers")).toBe("whiteys-lindy-hoppers");
		expect(slugify("Rock & Roll / Swing!")).toBe("rock-roll-swing");
		expect(slugify("Café Société")).toBe("cafe-societe");
	});

	it("leaves a slug unchanged", () => {
		expect(slugify("duke-ellington-never-no-lament")).toBe("duke-ellington-never-no-lament");
	});
});
