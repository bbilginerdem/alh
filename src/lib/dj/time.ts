// Ankara is UTC+3 all year (Turkey dropped daylight-saving time in 2016), so plain offsets work.

const HOUR = 3_600_000;
const ANKARA_OFFSET = 3 * HOUR;

/** Voting closes at this Ankara hour. */
export const CLOSE_HOUR = 21;

/** 21:00 Ankara time on the Ankara calendar day of `now`. */
export function deadlineFor(now: Date): Date {
	const shifted = new Date(now.getTime() + ANKARA_OFFSET);
	return new Date(
		Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate(), CLOSE_HOUR) -
			ANKARA_OFFSET,
	);
}

/** The next 21:00 Ankara: today's, or tomorrow's when a round is started after 21:00. */
export function nextDeadline(now: Date): Date {
	const today = deadlineFor(now);
	return now.getTime() < today.getTime() ? today : new Date(today.getTime() + 24 * HOUR);
}
