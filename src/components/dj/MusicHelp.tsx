"use client";

import { LoaderCircle, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils";
import { askForSpotify, loadIframeApi } from "./spotify-embed";

type Status = "idle" | "checking" | "blocked" | "failed";

/** What the panel says while Spotify can't play; nothing in the other states. */
const HELP: Partial<Record<Status, string>> = {
	blocked:
		"Tarayıcındaki bir eklenti Spotify'ı engelliyor. Aşağıdaki kutudan izin verirsen müzik çalar.",
	failed:
		"Spotify açılamadı. Reklam engelleyicinin simgesine dokunup bu sayfada Spotify'a izin ver, sonra sayfayı yenile.",
};

/**
 * "Müzik çalmıyor mu?": for visitors who missed their blocker's "allow Spotify" box. It tries
 * Spotify again and, while it's blocked, shows that box once more. (A permission refused in the
 * browser's own settings can't be asked for again from a page.)
 */
export function MusicHelp({ spotifyId }: Readonly<{ spotifyId: string }>) {
	const [status, setStatus] = useState<Status>("idle");
	const host = useRef<HTMLDivElement>(null);
	const open = status !== "idle";
	const blocked = status === "blocked";

	useEffect(() => {
		const el = host.current;
		if (!open || !el) return;
		let cancelled = false;
		let stopAsking = () => {};

		const allowed = () => {
			if (cancelled) return;
			setStatus("idle");
			toast.success("Müzik hazır: ▶ ile dinleyebilirsin. Ses gelmezse sayfayı yenile.");
		};
		loadIframeApi().then(allowed, () => {
			if (cancelled) return;
			setStatus("blocked");
			stopAsking = askForSpotify(el, spotifyId, allowed, () => setStatus("failed"));
		});

		return () => {
			cancelled = true;
			stopAsking();
			el.replaceChildren();
		};
	}, [open, spotifyId]);

	return (
		<>
			<button
				type="button"
				aria-expanded={blocked || status === "failed"}
				aria-controls="dj-music-help"
				aria-busy={status === "checking"}
				onClick={() => setStatus(open ? "idle" : "checking")}
				className="-my-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-xs text-zinc-400 transition-colors hover:text-orange-300 focus-visible:outline-2 focus-visible:outline-orange-300"
			>
				{status === "checking" ? (
					<LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
				) : (
					<Volume2 className="size-4" aria-hidden />
				)}
				Müzik çalmıyor mu?
			</button>
			<div
				id="dj-music-help"
				className={cn(
					"basis-full rounded-xl border border-orange-300/20 bg-zinc-950/60 p-3 backdrop-blur-md",
					!blocked && status !== "failed" && "hidden",
				)}
			>
				<p aria-live="polite" className="text-xs text-zinc-300">
					{HELP[status] ?? null}
				</p>
				<div ref={host} className={cn("overflow-hidden rounded-xl", blocked && "mt-2 min-h-20")} />
			</div>
		</>
	);
}
