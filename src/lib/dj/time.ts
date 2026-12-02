// Ankara is UTC+3 all year (Turkey dropped daylight-saving time in 2016), so plain offsets work.

const HOUR = 3_600_000;
const ANKARA_OFFSET = 3 * HOUR;

/** Voting closes every day at this Ankara hour. */
export const CLOSE_HOUR = 20;

function ankaraParts(now: Date) {
	const shifted = new Date(now.getTime() + ANKARA_OFFSET);
	return {
		year: shifted.getUTCFullYear(),
		month: shifted.getUTCMonth(),
		day: shifted.getUTCDate(),
		hour: shifted.getUTCHours(),
	};
}

/** 20:00 Ankara time on the Ankara calendar day of `now`. */
export function deadlineFor(now: Date): Date {
	const { year, month, day } = ankaraParts(now);
	return new Date(Date.UTC(year, month, day, CLOSE_HOUR) - ANKARA_OFFSET);
}

/** Voting runs from 00:00 to 20:00 Ankara time. */
export function isVotingOpen(now: Date): boolean {
	return ankaraParts(now).hour < CLOSE_HOUR;
}

/** The next Ankara midnight. */
export function nextOpening(now: Date): Date {
	const { year, month, day } = ankaraParts(now);
	return new Date(Date.UTC(year, month, day + 1) - ANKARA_OFFSET);
}
