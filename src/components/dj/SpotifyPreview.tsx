"use client";

import { useEffect, useRef, useState } from "react";
import { createPreviewLimit } from "@/lib/dj/preview-limit";
import { cn } from "@/lib/utils";
import {
	askForSpotify,
	type EmbedController,
	type IFrameApi,
	loadIframeApi,
} from "./spotify-embed";

/** After asking the player to start: how long before pointing at the player's own ▶. */
const AUTOPLAY_GRACE_MS = 2_500;

/** "ready": loaded but not playing (not started yet, or paused). */
export type PreviewStatus = "loading" | "ready" | "playing" | "limit" | "blocked" | "failed";

/** What the line under the player says in each state; nothing in the others. */
const NOTES: Partial<Record<PreviewStatus, string>> = {
	limit: "30 saniyelik önizleme bitti.",
	blocked:
		"Tarayıcındaki bir eklenti Spotify oynatıcısını engelliyor. Spotify'a izin verirsen önizleme açılır.",
	failed:
		"Önizleme açılamadı. Bir reklam ya da izleyici engelleyici Spotify'ı engelliyor olabilir.",
};

function noteFor(status: PreviewStatus, needsTap: boolean): string | null {
	if (needsTap && status === "ready") return "Başlamadıysa oynatıcıdaki ▶ düğmesine dokun.";
	return NOTES[status] ?? null;
}

interface SpotifyPreviewProps {
	spotifyId: string;
	onStatusChange?: (status: PreviewStatus) => void;
}

export function SpotifyPreview({ spotifyId, onStatusChange }: Readonly<SpotifyPreviewProps>) {
	const host = useRef<HTMLDivElement>(null);
	const [status, setStatus] = useState<PreviewStatus>("loading");
	/** The player was asked to start but didn't: this browser wants a tap inside the player. */
	const [needsTap, setNeedsTap] = useState(false);

	useEffect(() => {
		onStatusChange?.(status);
	}, [status, onStatusChange]);

	useEffect(() => {
		const el = host.current;
		if (!el) return;
		let controller: EmbedController | null = null;
		let mounted = false;
		let cancelled = false;
		let autoplayTimer = 0;
		/** The player has played at least once: it needs no tap. */
		let started = false;
		const askForTapIfSilent = () => {
			if (!started && !cancelled) setNeedsTap(true);
		};

		const mount = (api: IFrameApi) => {
			if (cancelled || mounted) return;
			mounted = true;
			setStatus("loading");
			// createController replaces the element it gets with the player's iframe.
			const target = document.createElement("div");
			el.replaceChildren(target);
			api.createController(
				target,
				{ uri: `spotify:track:${spotifyId}`, width: "100%", height: 80 },
				(created) => {
					if (cancelled) {
						created.destroy();
						return;
					}
					controller = created;
					let capped = false;
					const limit = createPreviewLimit(created, (reached) => {
						capped = reached;
						setStatus(reached ? "limit" : "playing");
					});
					created.addListener("ready", () => {
						setStatus("ready");
						// One tap: the visitor already pressed ▶ on the card, so start right away.
						created.play();
						autoplayTimer = window.setTimeout(askForTapIfSilent, AUTOPLAY_GRACE_MS);
					});
					created.addListener("playback_update", ({ data }) => {
						limit(data);
						if (!data.isPaused) {
							started = true;
							setNeedsTap(false);
						}
						if (!capped) setStatus(data.isPaused ? "ready" : "playing");
					});
				},
			);
		};

		// The script is blocked (an ad or tracker blocker). Show the unplayable stand-in; once Spotify
		// is allowed, the 30-second player takes its place. Nobody gets an uncapped player.
		const fallBack = () => {
			if (cancelled) return;
			setStatus("blocked");
			askForSpotify(el, spotifyId, mount, () => {
				if (!cancelled && !mounted) setStatus("failed");
			});
		};

		loadIframeApi().then(mount, fallBack);

		return () => {
			cancelled = true;
			window.clearTimeout(autoplayTimer);
			controller?.destroy();
		};
	}, [spotifyId]);

	const note = noteFor(status, needsTap);

	return (
		<div className="mt-3">
			<div
				ref={host}
				className={cn(
					status === "failed" ? "hidden" : "min-h-20 overflow-hidden rounded-xl",
					status === "loading" && "animate-pulse bg-white/5 motion-reduce:animate-none",
				)}
				data-preview-status={status}
			/>
			<p aria-live="polite" className={cn("text-xs text-zinc-400", note && "mt-1")}>
				{note}
			</p>
		</div>
	);
}
