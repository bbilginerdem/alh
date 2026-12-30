import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

export const getErrorMessage = (error: unknown) => {
	let message: string;

	if (error instanceof Error) {
		message = error.message;
	} else if (error && typeof error === "object" && "message" in error) {
		message = String(error.message);
	} else if (typeof error === "string") {
		message = error;
	} else {
		message = "Something went wrong";
	}

	return message;
};

const TURKISH_LETTERS: Record<string, string> = {
	ç: "c",
	ğ: "g",
	ı: "i",
	ö: "o",
	ş: "s",
	ü: "u",
};

/**
 * Turns a label into a URL part: "Kadın Dansçılar" -> "kadin-danscilar". Lowercase ASCII
 * letters and digits only, words joined by single hyphens. A slug stays the same when
 * slugified again.
 */
export function slugify(text: string): string {
	return text
		.toLocaleLowerCase("tr")
		.replaceAll(/[çğıöşü]/g, (letter) => TURKISH_LETTERS[letter] ?? letter)
		.normalize("NFKD")
		.replaceAll(/[\u0300-\u036f'’]/g, "")
		.replaceAll(/[^a-z0-9]+/g, "-")
		.replace(/^-/, "")
		.replace(/-$/, "");
}
