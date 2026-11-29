import { describe, expect, it } from "vitest";
import { cn, getErrorMessage, navbarDirection } from "./utils";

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

describe("navbarDirection", () => {
	it("normalizes Turkish characters and whitespace", () => {
		expect(navbarDirection("  Çığ   ŞüÖ  ")).toBe("cig-suo");
	});
});
