"use client";

import { Disc3, Send } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import {
	cleanText,
	parseSuggestion,
	SUGGEST_LIMITS,
	type SuggestionField,
	type SuggestionProblem,
} from "@/lib/dj/suggest-text";
import { cn } from "@/lib/utils";
import { prefersReducedMotion } from "./useReveal";
import { Vinyl } from "./Vinyl";

const STORAGE_KEY = "dj-suggestions";
const KEEP = 8;
/** The record plays at least this long while the suggestion is saved. */
const PRESS_MS = 1200;
/** The stamped sleeve stays readable, then drops into the list. */
const STAMP_MS = 1300;
const FILE_MS = 550;
const SCRATCH_MS = 600;

/**
 * idle: the record peeks out of its sleeve · pressing: it plays while the server answers ·
 * stamped: back in the sleeve, which gets its stamp · filing: the sleeve drops into the list ·
 * scratch: it wasn't saved.
 */
type Phase = "idle" | "pressing" | "stamped" | "filing" | "scratch";

interface Mine {
	key: string;
	title: string;
	artist: string;
}

type Outcome =
	| { ok: true; duplicate: boolean; count: number | null }
	| { ok: false; reason: string; field?: SuggestionField; problem?: SuggestionProblem };

const NAMES: Record<SuggestionField, string> = { title: "Şarkı adı", artist: "Sanatçı adı" };

function problemText(field: SuggestionField, problem: SuggestionProblem): string {
	const min = field === "title" ? SUGGEST_LIMITS.titleMin : SUGGEST_LIMITS.artistMin;
	const max = field === "title" ? SUGGEST_LIMITS.titleMax : SUGGEST_LIMITS.artistMax;
	if (problem === "length") return `${NAMES[field]} ${min}–${max} karakter olmalı.`;
	if (problem === "link") return "Bağlantı ya da e-posta yazılamaz; yalnızca adını yaz.";
	if (problem === "characters") {
		return "Yalnızca harf, rakam ve yaygın noktalama işaretleri kullanılabilir.";
	}
	return `Bu bir ${field === "title" ? "şarkı" : "sanatçı"} adına benzemiyor.`;
}

/** What the visitor reads once the server has kept the suggestion. */
function thanksText(duplicate: boolean, count: number | null): string {
	if (duplicate) return "Bu şarkı zaten önerilmiş; önerin kayıtlı.";
	const others = (count ?? 1) - 1;
	if (others > 0) return `Önerin alındı, teşekkürler! Bu şarkıyı ${others} kişi daha önermiş.`;
	return "Önerin alındı, teşekkürler!";
}

const REFUSALS: Record<string, string> = {
	"rate-limited": "Bugünlük öneri hakkın doldu. Yarın yine bekleriz.",
	"daily-limit": "Öneri kutusu bugünlük doldu. Yarın tekrar dene.",
	full: "Öneri kutusu şu an dolu. Daha sonra tekrar dene.",
	closed: "Öneriler şu an kapalı.",
};

function readMine(): Mine[] {
	try {
		const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
		if (!Array.isArray(parsed)) return [];
		return parsed
			.filter(
				(item): item is Mine =>
					typeof item?.key === "string" &&
					typeof item.title === "string" &&
					typeof item.artist === "string",
			)
			.slice(0, KEEP);
	} catch {
		return [];
	}
}

function storeMine(mine: Mine[]) {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(mine));
	} catch {
		// Private mode or blocked storage: the suggestion is saved, just not listed here next time.
	}
}

async function send(title: string, artist: string): Promise<Outcome> {
	try {
		const response = await fetch("/api/dj/suggest", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ title, artist }),
		});
		const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
		if (response.ok && body.ok === true) {
			return {
				ok: true,
				duplicate: body.duplicate === true,
				count: typeof body.count === "number" ? body.count : null,
			};
		}
		return {
			ok: false,
			reason: typeof body.reason === "string" ? body.reason : "error",
			field: body.field === "title" || body.field === "artist" ? body.field : undefined,
			problem: body.problem as SuggestionProblem | undefined,
		};
	} catch {
		return { ok: false, reason: "error" };
	}
}

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

/** Notes that leave the record while it plays: where each starts and how it drifts. */
const NOTES = [
	{ glyph: "♪", left: 138, top: 34, drift: "-16px", delay: "0s" },
	{ glyph: "♫", left: 170, top: 26, drift: "10px", delay: "0.3s" },
	{ glyph: "♩", left: 196, top: 40, drift: "20px", delay: "0.6s" },
	{ glyph: "♬", left: 154, top: 44, drift: "-4px", delay: "0.9s" },
];

const input =
	"h-11 w-full rounded-lg border bg-black/50 px-3 text-base text-white placeholder:text-zinc-500 focus:border-orange-300 focus:ring-2 focus:ring-orange-300/30 focus:outline-none sm:text-sm";

/** Fast while it plays, turning while a title is typed, still otherwise. */
function recordSpin(phase: Phase, hasTitle: boolean) {
	if (phase === "pressing") return "fast";
	if (phase === "idle" && hasTitle) return "play";
	return "none";
}

interface Shown {
	title: string;
	artist: string;
}

/** The sleeve: its cover carries what was typed. */
function Sleeve({
	sleeve,
	phase,
	shown,
	stamp,
}: Readonly<{ sleeve: number; phase: Phase; shown: Shown; stamp: string }>) {
	const sleeved = phase === "stamped" || phase === "filing";
	return (
		<div
			className={cn(
				"absolute top-4 left-0 z-10 flex size-24 flex-col rounded-[3px] bg-linear-to-br from-orange-200 via-orange-300 to-orange-500 p-2 text-zinc-900 shadow-lg ring-1 shadow-black/60 ring-black/20 motion-reduce:animate-none",
				sleeve > 0 && phase === "idle" && "animate-dj-sleeve-in",
				phase === "filing" && "animate-dj-file",
			)}
		>
			<span className="text-[7px] font-bold tracking-[0.2em] opacity-70">ALH PLAK</span>
			<span
				className={cn(
					"mt-1 line-clamp-3 text-[11px] leading-[1.15] font-black break-words",
					!shown.title && "opacity-40",
				)}
			>
				{shown.title || "Şarkının adı"}
			</span>
			<span
				className={cn(
					"mt-auto truncate text-[9px] font-semibold",
					shown.artist ? "opacity-80" : "opacity-40",
				)}
			>
				{shown.artist || "Sanatçı"}
			</span>
			{sleeved && (
				<span className="absolute inset-0 flex items-center justify-center">
					<span className="animate-dj-stamp rounded-sm border-2 border-emerald-900 bg-orange-50/80 px-1.5 py-0.5 text-[11px] font-black tracking-widest text-emerald-950 motion-reduce:-rotate-[14deg] motion-reduce:animate-none">
						{stamp}
					</span>
				</span>
			)}
		</div>
	);
}

/** The record player above the form: it shows what happens to the suggestion. */
function Turntable({
	phase,
	shown,
	sleeve,
	stamp,
}: Readonly<{ phase: Phase; shown: Shown; sleeve: number; stamp: string }>) {
	const playing = phase === "pressing";
	const sleeved = phase === "stamped" || phase === "filing";
	return (
		<div
			aria-hidden
			data-phase={phase}
			className="relative mb-4 h-32 overflow-hidden rounded-xl border border-white/10 bg-linear-to-b from-zinc-900 to-black"
		>
			<div className="absolute inset-x-0 bottom-0 h-10 bg-linear-to-t from-orange-300/15 to-transparent" />
			<div className="relative mx-auto h-full w-60">
				{/* The record: half out of the sleeve, out and playing, or back inside. */}
				<div
					className={cn(
						"absolute top-5 left-13 transition-[translate,opacity] duration-500 ease-out motion-reduce:transition-none",
						playing && "translate-x-18",
						sleeved && "-translate-x-13",
						phase === "filing" && "opacity-0 duration-0",
					)}
				>
					<div
						className={cn(phase === "scratch" && "animate-dj-scratch motion-reduce:animate-none")}
					>
						<Vinyl className="size-22" spin={recordSpin(phase, Boolean(shown.title))} />
					</div>
				</div>

				{playing &&
					NOTES.map((note) => (
						<span
							key={note.glyph}
							className="animate-dj-note absolute text-lg text-orange-300 motion-reduce:hidden"
							style={
								{
									left: note.left,
									top: note.top,
									animationDelay: note.delay,
									"--dj-drift": note.drift,
								} as React.CSSProperties
							}
						>
							{note.glyph}
						</span>
					))}

				{/* The tonearm swings onto the record while it plays. */}
				<div
					className={cn(
						"absolute top-2 left-[226px] h-16 w-1 origin-top rounded-full bg-zinc-300 transition-[rotate] duration-500 ease-out motion-reduce:transition-none",
						playing ? "rotate-[30deg]" : "-rotate-[8deg]",
					)}
				>
					<span className="absolute -top-1.5 -left-1.5 size-4 rounded-full bg-zinc-500 ring-2 ring-zinc-700" />
					<span className="absolute -bottom-1 -left-1 h-3.5 w-3 rounded-sm bg-orange-300" />
				</div>

				<div className="absolute right-0 bottom-2 flex h-5 items-end gap-0.5">
					{[0, 1, 2, 3].map((bar) => (
						<span
							key={bar}
							style={{ animationDelay: `${bar * 110}ms` }}
							className={cn(
								"h-full w-1 origin-bottom rounded-full bg-orange-300",
								playing ? "animate-dj-eq motion-reduce:animate-none" : "scale-y-[0.2] opacity-40",
							)}
						/>
					))}
				</div>

				<Sleeve key={sleeve} sleeve={sleeve} phase={phase} shown={shown} stamp={stamp} />
			</div>
		</div>
	);
}

interface FieldProps {
	id: string;
	label: string;
	name: SuggestionField;
	inputRef: React.RefObject<HTMLInputElement | null>;
	value: string;
	onChange: (value: string) => void;
	maxLength: number;
	enterKeyHint: "next" | "send";
	placeholder: string;
	/** The error under the form is about this field. */
	invalid: boolean;
	errorId: string;
}

/** One labelled text box of the form. */
function Field({
	id,
	label,
	name,
	inputRef,
	value,
	onChange,
	maxLength,
	enterKeyHint,
	placeholder,
	invalid,
	errorId,
}: Readonly<FieldProps>) {
	return (
		<div>
			<label htmlFor={id} className="mb-1 block text-xs font-semibold text-zinc-300">
				{label}
			</label>
			<input
				ref={inputRef}
				id={id}
				name={name}
				value={value}
				onChange={(event) => onChange(event.target.value)}
				maxLength={maxLength}
				autoComplete="off"
				spellCheck={false}
				enterKeyHint={enterKeyHint}
				placeholder={placeholder}
				aria-invalid={invalid}
				aria-describedby={invalid ? errorId : undefined}
				className={cn(input, invalid ? "border-red-400" : "border-white/15")}
			/>
		</div>
	);
}

/**
 * "Şarkı öner": a visitor asks for a song. What they type appears on a record sleeve; sending
 * it plays the record, stamps the sleeve and drops it into their own list. The suggestion goes
 * to the owner page only: nothing typed here is ever shown to another visitor.
 */
export function SuggestSong() {
	const [title, setTitle] = useState("");
	const [artist, setArtist] = useState("");
	const [phase, setPhase] = useState<Phase>("idle");
	/** What the sleeve shows while a suggestion is on its way (the form may already be empty). */
	const [cover, setCover] = useState<Mine | null>(null);
	const [stamp, setStamp] = useState("ÖNERİLDİ");
	/** Bumped after each suggestion: a fresh sleeve slides in. */
	const [sleeve, setSleeve] = useState(0);
	const [mine, setMine] = useState<Mine[]>([]);
	const [newest, setNewest] = useState<string | null>(null);
	const [fieldError, setFieldError] = useState<{ field: SuggestionField; text: string } | null>(
		null,
	);
	const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
	/** The server said no more today, or the box is closed: the form is put away. */
	const [stopped, setStopped] = useState(false);
	const alive = useRef(true);
	const titleInput = useRef<HTMLInputElement>(null);
	const artistInput = useRef<HTMLInputElement>(null);
	const id = useId();

	const mineRef = useRef<Mine[]>([]);
	useEffect(() => {
		alive.current = true;
		mineRef.current = readMine();
		setMine(mineRef.current);
		return () => {
			alive.current = false;
		};
	}, []);

	// The rest of the animation runs by itself once the server has answered.
	useEffect(() => {
		if (phase === "stamped") {
			const timer = window.setTimeout(() => {
				if (cover) {
					const next = [cover, ...mineRef.current.filter((item) => item.key !== cover.key)];
					mineRef.current = next.slice(0, KEEP);
					setMine(mineRef.current);
					storeMine(mineRef.current);
					setNewest(cover.key);
				}
				setPhase("filing");
			}, STAMP_MS);
			return () => window.clearTimeout(timer);
		}
		if (phase === "filing") {
			const timer = window.setTimeout(() => {
				setCover(null);
				setSleeve((count) => count + 1);
				setPhase("idle");
			}, FILE_MS);
			return () => window.clearTimeout(timer);
		}
		if (phase === "scratch") {
			const timer = window.setTimeout(() => {
				setCover(null);
				setPhase("idle");
			}, SCRATCH_MS);
			return () => window.clearTimeout(timer);
		}
	}, [phase, cover]);

	const busy = phase === "pressing" || phase === "stamped" || phase === "filing";

	async function submit(event: FormEvent) {
		event.preventDefault();
		if (busy || stopped) return;
		const parsed = parseSuggestion({ title, artist });
		if (!parsed.ok) {
			setNotice(null);
			setFieldError({ field: parsed.field, text: problemText(parsed.field, parsed.problem) });
			(parsed.field === "title" ? titleInput : artistInput).current?.focus();
			return;
		}

		setFieldError(null);
		setNotice(null);
		setCover({ key: parsed.key, title: parsed.title, artist: parsed.artist });
		setPhase("pressing");
		const [outcome] = await Promise.all([
			send(parsed.title, parsed.artist),
			wait(prefersReducedMotion() ? 0 : PRESS_MS),
		]);
		if (!alive.current) return;

		if (outcome.ok) {
			setStamp(outcome.duplicate ? "ZATEN VAR" : "ÖNERİLDİ");
			setNotice({ kind: "ok", text: thanksText(outcome.duplicate, outcome.count) });
			setTitle("");
			setArtist("");
			setPhase("stamped");
			return;
		}

		setPhase("scratch");
		if (outcome.reason === "invalid" && outcome.field && outcome.problem) {
			setFieldError({
				field: outcome.field,
				text: problemText(outcome.field, outcome.problem),
			});
			return;
		}
		if (outcome.reason === "rate-limited" || outcome.reason === "closed") setStopped(true);
		setNotice({
			kind: "error",
			text: REFUSALS[outcome.reason] ?? "Önerin kaydedilemedi, tekrar dene.",
		});
	}

	const shown = cover ?? { title: cleanText(title), artist: cleanText(artist) };
	const playing = phase === "pressing";
	const errorId = `${id}-error`;

	return (
		<section
			id="dj-oner"
			aria-labelledby={`${id}-heading`}
			className="scroll-mt-24 rounded-xl border border-orange-300/20 bg-zinc-950/50 p-4 backdrop-blur-md"
		>
			<h2 id={`${id}-heading`} className="font-semibold text-orange-300">
				Şarkı öner
			</h2>
			<p className="mt-1 mb-3 text-sm text-zinc-300">
				Havuzda görmek istediğin bir şarkı mı var? Adını yaz, sonraki oylamalara eklenebilir.
			</p>

			{/* The turntable: decoration only; what happened is also said in words below. */}
			<Turntable phase={phase} shown={shown} sleeve={sleeve} stamp={stamp} />

			{stopped ? null : (
				<form onSubmit={submit} noValidate className="space-y-3">
					<Field
						id={`${id}-title`}
						label="Şarkı adı"
						name="title"
						inputRef={titleInput}
						value={title}
						onChange={setTitle}
						maxLength={SUGGEST_LIMITS.titleMax}
						enterKeyHint="next"
						placeholder="ör. Shiny Stockings"
						invalid={fieldError?.field === "title"}
						errorId={errorId}
					/>
					<Field
						id={`${id}-artist`}
						label="Sanatçı ya da orkestra"
						name="artist"
						inputRef={artistInput}
						value={artist}
						onChange={setArtist}
						maxLength={SUGGEST_LIMITS.artistMax}
						enterKeyHint="send"
						placeholder="ör. Count Basie"
						invalid={fieldError?.field === "artist"}
						errorId={errorId}
					/>
					{fieldError && (
						<p id={errorId} role="alert" className="text-xs text-red-300">
							{fieldError.text}
						</p>
					)}
					{/* Stays focusable while the record plays, so the keyboard doesn't lose its place. */}
					<button
						type="submit"
						aria-disabled={busy}
						className={cn(
							"flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-orange-300 px-4 text-sm font-bold text-zinc-950 transition-colors hover:bg-orange-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-300",
							busy && "cursor-default opacity-70 hover:bg-orange-300",
						)}
					>
						{playing ? (
							"Plağa basılıyor…"
						) : (
							<>
								<Send className="size-4" aria-hidden /> Öner
							</>
						)}
					</button>
				</form>
			)}

			<p
				aria-live="polite"
				className={cn(
					"text-sm empty:hidden",
					stopped ? "" : "mt-3",
					notice?.kind === "error" ? "text-red-300" : "text-orange-200",
				)}
			>
				{notice?.text}
			</p>
			<p className="mt-2 text-xs text-zinc-500">
				Önerin sayfada yayımlanmaz; yalnızca listeyi hazırlayan görür. Bağlantı yazılamaz.
			</p>

			{mine.length > 0 && (
				<div className="mt-4 border-t border-white/10 pt-3">
					<h3 className="mb-1.5 text-xs font-semibold tracking-wide text-zinc-400 uppercase">
						Senin önerilerin
					</h3>
					<ul className="space-y-0.5">
						{mine.map((item) => (
							<li
								key={item.key}
								className={cn(
									"flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm",
									item.key === newest && "animate-dj-flash motion-reduce:animate-none",
								)}
							>
								<Disc3 className="size-4 shrink-0 text-orange-300" aria-hidden />
								<span className="min-w-0">
									<span className="block truncate text-zinc-100">{item.title}</span>
									<span className="block truncate text-xs text-zinc-400">{item.artist}</span>
								</span>
							</li>
						))}
					</ul>
				</div>
			)}
		</section>
	);
}
