"use client";

import { useEffect, useRef, useState } from "react";
import { createPreviewLimit, type PlaybackUpdate } from "@/lib/dj/preview-limit";
import { cn } from "@/lib/utils";

// Spotify's official iFrame API: the page controls the embedded player, which lets it start the
// song on the visitor's one tap and stop it at 30 seconds for everyone (Premium users would
// otherwise hear the whole song).
const IFRAME_API_URL = "https://open.spotify.com/embed/iframe-api/v1";
/** Spotify's script loads a second one; if that never reports in, don't wait forever. */
const API_TIMEOUT_MS = 10_000;
/** How long a blocker gets to swap the stand-in player for its own "allow" box. */
const BLOCKER_GRACE_MS = 500;
/** After asking the player to start: how long before pointing at the player's own ▶. */
const AUTOPLAY_GRACE_MS = 2_500;

interface EmbedController {
	addListener(event: "ready", listener: () => void): void;
	addListener(event: "playback_update", listener: (event: { data: PlaybackUpdate }) => void): void;
	play(): void;
	pause(): void;
	playFromStart(): void;
	destroy(): void;
}

interface IFrameApi {
	createController(
		element: HTMLElement,
		options: { uri: string; width?: string | number; height?: string | number },
		callback: (controller: EmbedController) => void,
	): void;
}

type WindowWithSpotify = typeof window & { onSpotifyIframeApiReady?: (api: IFrameApi) => void };

let iframeApi: Promise<IFrameApi> | null = null;

/** Loads Spotify's player script once, on the first ▶ tap; after a failed load, the next call tries again. */
function loadIframeApi(): Promise<IFrameApi> {
	iframeApi ??= new Promise<IFrameApi>((resolve, reject) => {
		const script = document.createElement("script");
		let timer = 0;
		const fail = () => {
			window.clearTimeout(timer);
			script.remove();
			iframeApi = null;
			reject(new Error("Spotify player script did not load"));
		};
		timer = window.setTimeout(fail, API_TIMEOUT_MS);
		(window as WindowWithSpotify).onSpotifyIframeApiReady = (api) => {
			window.clearTimeout(timer);
			resolve(api);
		};
		script.src = IFRAME_API_URL;
		script.async = true;
		script.onerror = fail;
		document.body.append(script);
	});
	return iframeApi;
}

/**
 * A plain Spotify embed that can't be played (inert), for when Spotify's script is blocked.
 * Privacy Badger, which blocks spotify.com by default, swaps Spotify embeds for its own "allow"
 * box and, once the visitor allows Spotify, puts the embed back, which reloads it.
 */
function standInPlayer(spotifyId: string): HTMLIFrameElement {
	const frame = document.createElement("iframe");
	frame.src = `https://open.spotify.com/embed/track/${spotifyId}`;
	frame.title = "Spotify";
	frame.inert = true;
	frame.style.cssText = "display:block;width:100%;height:80px;border:0;pointer-events:none";
	return frame;
}

/** "ready": loaded but not playing (not started yet, or paused). */
export type PreviewStatus = "loading" | "ready" | "playing" | "limit" | "blocked" | "failed";

interface SpotifyPreviewProps {
	spotifyId: string;
	onStatusChange?: (status: PreviewStatus) => void;
}

export function SpotifyPreview({ spotifyId, onStatusChange }: SpotifyPreviewProps) {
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
					let started = false;
					const limit = createPreviewLimit(created, (reached) => {
						capped = reached;
						setStatus(reached ? "limit" : "playing");
					});
					created.addListener("ready", () => {
						setStatus("ready");
						// One tap: the visitor already pressed ▶ on the card, so start right away.
						created.play();
						autoplayTimer = window.setTimeout(() => {
							if (!started && !cancelled) setNeedsTap(true);
						}, AUTOPLAY_GRACE_MS);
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

		// The script is blocked (an ad or tracker blocker). Show the unplayable stand-in: each time it
		// loads (Privacy Badger reloads it when Spotify is allowed), try the script again, and once the
		// script loads, the 30-second player takes its place. Nobody gets an uncapped player.
		const fallBack = () => {
			if (cancelled) return;
			setStatus("blocked");
			const frame = standInPlayer(spotifyId);
			frame.addEventListener("load", () => {
				loadIframeApi().then(mount, () => {
					setTimeout(() => {
						// Still here: nothing turned it into an "allow" box, so there's nothing to wait for.
						if (cancelled || mounted || !frame.isConnected) return;
						frame.remove();
						setStatus("failed");
					}, BLOCKER_GRACE_MS);
				});
			});
			el.replaceChildren(frame);
		};

		loadIframeApi().then(mount, fallBack);

		return () => {
			cancelled = true;
			window.clearTimeout(autoplayTimer);
			controller?.destroy();
		};
	}, [spotifyId]);

	const note =
		status === "limit"
			? "30 saniyelik önizleme bitti."
			: status === "blocked"
				? "Tarayıcındaki bir eklenti Spotify oynatıcısını engelliyor. Spotify'a izin verirsen önizleme açılır."
				: status === "failed"
					? "Önizleme açılamadı. Bir reklam ya da izleyici engelleyici Spotify'ı engelliyor olabilir."
					: needsTap && status === "ready"
						? "Başlamadıysa oynatıcıdaki ▶ düğmesine dokun."
						: null;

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
