import { simplify } from "./normalize";

// What a visitor may type into "Şarkı öner". The same check runs in the browser (for a quick
// answer) and on the server (the one that counts). Suggestions are plain song and artist names:
// no links, no markup, no invisible characters, nothing that isn't a letter, a digit or common
// punctuation.

export const SUGGEST_LIMITS = { titleMin: 2, titleMax: 80, artistMin: 2, artistMax: 60 } as const;

export type SuggestionField = "title" | "artist";
/** length: too short or too long · link: a web or e-mail address · characters: not allowed · gibberish: "aaaaaa" */
export type SuggestionProblem = "length" | "link" | "characters" | "gibberish";

export type ParsedSuggestion =
	| { ok: true; title: string; artist: string; key: string }
	| { ok: false; field: SuggestionField; problem: SuggestionProblem };

/**
 * Control and format characters (zero-width spaces, right-to-left overrides, soft hyphens, …),
 * private-use and unassigned code points: they can hide text or make it read differently from
 * what was sent.
 */
const INVISIBLE = /[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Cs}]/gu;
/** Letters of any alphabet, digits, spaces and the punctuation song titles use. */
const ALLOWED = /^[\p{L}\p{M}\p{N} '’‘"“”.,&!?()\-–/:+#*]+$/u;
/** "Zalgo" text: letters buried under stacked accents. */
const STACKED_MARKS = /\p{M}{3,}/u;
const REPEATED = /(.)\1{4,}/u;
/** "://", "www.", "http", "https" or "@". */
const LINK_MARK = /:\/\/|\bwww\.|\bhttps?\b|@/iu;
const LINK_TLDS =
	"com|net|org|io|co|ru|xyz|info|biz|me|ly|gg|tk|tr|app|dev|link|site|online|shop|top|club";
/**
 * A name followed by a common top-level domain ("evil.com"). It only starts where a run of name
 * characters starts: a match inside a run is also one from its start, and this keeps it linear.
 */
const DOMAIN = new RegExp(
	String.raw`(?<![\p{L}\p{N}-])[\p{L}\p{N}-]{2,}\.(?:${LINK_TLDS})\b`,
	"iu",
);
const isLink = (text: string) => LINK_MARK.test(text) || DOMAIN.test(text);

/** One line of visible text: compatibility forms folded (ｗｗｗ → www), whitespace collapsed. */
export function cleanText(value: string): string {
	return value
		.normalize("NFKC")
		.replace(/\s+/gu, " ")
		.replace(INVISIBLE, "")
		.replace(/ {2,}/g, " ")
		.trim();
}

function problemOf(text: string, min: number, max: number): SuggestionProblem | null {
	const length = [...text].length;
	if (length > max) return "length";
	if (isLink(text)) return "link";
	if (text && (!ALLOWED.test(text) || STACKED_MARKS.test(text))) return "characters";
	// Punctuation alone isn't a name.
	if (length < min || (text.match(/[\p{L}\p{N}]/gu)?.length ?? 0) < min) return "length";
	if (REPEATED.test(text)) return "gibberish";
	return null;
}

/** The same song typed differently ("shiny stockings!", "Shiny Stockings") gets the same key. */
const keyPart = (text: string) => simplify(text) || text.toLowerCase();

export function parseSuggestion(input: { title: string; artist: string }): ParsedSuggestion {
	const title = cleanText(input.title);
	const artist = cleanText(input.artist);
	const titleProblem = problemOf(title, SUGGEST_LIMITS.titleMin, SUGGEST_LIMITS.titleMax);
	if (titleProblem) return { ok: false, field: "title", problem: titleProblem };
	const artistProblem = problemOf(artist, SUGGEST_LIMITS.artistMin, SUGGEST_LIMITS.artistMax);
	if (artistProblem) return { ok: false, field: "artist", problem: artistProblem };
	return { ok: true, title, artist, key: `${keyPart(title)}|${keyPart(artist)}` };
}
