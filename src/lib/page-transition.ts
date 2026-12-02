/** Top-level sections in navbar order; used to pick the slide direction. */
const SECTION_ORDER = [
	"/",
	"/gonullu-ol",
	"/topluluk-ilkeleri",
	"/etkinlikler",
	"/blog",
	"/iletisim",
	"/gizlilik-politikasi",
];

const SECTION_LABELS: Record<string, string> = {
	"/": "ana sayfa",
	"/gonullu-ol": "gönüllü ol",
	"/topluluk-ilkeleri": "topluluk ilkeleri",
	"/etkinlikler": "etkinlikler",
	"/blog": "blog",
	"/iletisim": "iletişim",
	"/gizlilik-politikasi": "gizlilik politikası",
};

function sectionOf(pathname: string): string {
	return `/${pathname.split("/")[1] ?? ""}`;
}

function depthOf(pathname: string): number {
	return pathname.split("/").filter(Boolean).length;
}

/**
 * Whether a link click from `current` to `target` should play the page transition:
 * only for in-site page changes, not for same-page hash/query changes or files.
 */
export function shouldAnimateNavigation(target: URL, current: URL): boolean {
	if (target.origin !== current.origin) return false;
	if (target.pathname === current.pathname) return false;
	// Files such as /feed.xml or /llms.txt are not app pages.
	if (/\.[a-z0-9]+$/i.test(target.pathname)) return false;
	return true;
}

/** 1 slides the new page in from the right, -1 from the left. */
export function getTransitionDirection(from: string, to: string): 1 | -1 {
	const fromSection = sectionOf(from);
	const toSection = sectionOf(to);

	if (fromSection === toSection) {
		return depthOf(to) >= depthOf(from) ? 1 : -1;
	}

	const fromIndex = SECTION_ORDER.indexOf(fromSection);
	const toIndex = SECTION_ORDER.indexOf(toSection);
	if (fromIndex === -1 || toIndex === -1) return 1;
	return toIndex > fromIndex ? 1 : -1;
}

/** The section name shown on the curtain while the page changes. */
export function getTransitionLabel(pathname: string): string {
	return SECTION_LABELS[sectionOf(pathname)] ?? "";
}
