import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isCrossSite, isJsonRequest } from "@/lib/dj/guard";
import { getSuggestions, requestNetwork, suggestLimits } from "@/lib/dj/server";
import { parseSuggestion } from "@/lib/dj/suggest-text";

export const dynamic = "force-dynamic";

// "Şarkı öner": POST {title, artist}. Suggestions are read only by the owner (/api/dj/admin)
// and never shown to other visitors, so there is nothing here for a troll to deface. The checks
// run cheapest first; nothing touches Redis until the request has passed all the free ones.

/** Raw input; the real limits (after cleaning) are in suggest-text.ts. */
const bodySchema = z.strictObject({
	title: z.string().max(300),
	artist: z.string().max(300),
});

/** 80 + 60 characters of any alphabet, as JSON, fit well inside this. */
const MAX_BODY_BYTES = 1024;
const NO_STORE = { "Cache-Control": "no-store" };
const STATUS = { closed: 410, "rate-limited": 429, "daily-limit": 429, full: 429 } as const;

const refuse = (reason: string, status: number, details: Record<string, string> = {}) =>
	NextResponse.json({ ok: false, reason, ...details }, { status, headers: NO_STORE });

export async function POST(request: NextRequest) {
	if (isCrossSite(request.headers, request.nextUrl.host)) return refuse("forbidden", 403);
	if (!isJsonRequest(request.headers)) return refuse("unsupported", 415);
	if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
		return refuse("too-large", 413);
	}

	const suggestions = getSuggestions();
	if (!suggestions) return refuse("not-ready", 503);

	const raw = await request.text().catch(() => "");
	if (raw.length > MAX_BODY_BYTES) return refuse("too-large", 413);
	let json: unknown = null;
	try {
		json = JSON.parse(raw);
	} catch {
		// Not JSON: refused below.
	}
	const body = bodySchema.safeParse(json);
	if (!body.success) return refuse("invalid", 400);
	const parsed = parseSuggestion(body.data);
	if (!parsed.ok) return refuse("invalid", 400, { field: parsed.field, problem: parsed.problem });

	try {
		const network = await requestNetwork(request.headers);
		// Senders already over a limit today are answered from memory.
		const known = suggestLimits.check(network);
		if (known) return refuse(known, 429);

		const result = await suggestions.add(parsed, network);
		if (result.ok) return NextResponse.json(result, { headers: NO_STORE });
		if (result.reason === "rate-limited" || result.reason === "daily-limit") {
			suggestLimits.remember(result.reason, network);
		}
		return refuse(result.reason, STATUS[result.reason]);
	} catch (error) {
		// biome-ignore lint/suspicious/noConsole: server-side log
		console.error("[dj] suggest", error);
		return refuse("error", 503);
	}
}
