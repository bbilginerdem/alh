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
	// Only Spotify titles from the owner's playlist come here, a few dozen characters each. No linear
	// rewrite keeps exactly how "." and "$" treat line breaks, or which bracket ends a group.
	const base = title.replace(/\s+-\s+.*$/, "").replace(/[([{][^)\]}]*[)\]}]/g, " "); // NOSONAR: short, trusted input (see above)
	const key = simplify(base).replace(/ing\b/g, "in");
	return key || title.trim().toLowerCase();
}

/** 190 → "3:10" */
export function formatDuration(totalSeconds: number): string {
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = String(totalSeconds % 60).padStart(2, "0");
	return `${minutes}:${seconds}`;
}
