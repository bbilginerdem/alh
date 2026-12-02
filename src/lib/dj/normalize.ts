/** Lowercase, strip accents, and reduce to latin letters, digits and single spaces. */
export function simplify(value: string): string {
	return value
		.normalize("NFKD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.replace(/['’`]/g, "")
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
}

/**
 * The tune a title refers to, so two versions never share a round:
 * "Down South Camp Meeting - 1991 Remastered" and "Down South Camp Meetin'" → "down south camp meetin".
 */
export function tuneKey(title: string): string {
	const base = title.replace(/\s+-\s+.*$/, "").replace(/[([{][^)\]}]*[)\]}]/g, " ");
	const key = simplify(base).replace(/ing\b/g, "in");
	return key || title.trim().toLowerCase();
}

/** Time left until the deadline, in Turkish: "3 sa 12 dk", "12 dk", "1 dk'dan az". */
export function formatRemaining(milliseconds: number): string {
	if (milliseconds < 60_000) return "1 dk'dan az";
	const minutes = Math.floor(milliseconds / 60_000);
	const hours = Math.floor(minutes / 60);
	return hours > 0 ? `${hours} sa ${minutes % 60} dk` : `${minutes} dk`;
}

/** 190 → "3:10" */
export function formatDuration(totalSeconds: number): string {
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = String(totalSeconds % 60).padStart(2, "0");
	return `${minutes}:${seconds}`;
}
