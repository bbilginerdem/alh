"use client";

import { useEffect, useRef, useState } from "react";
import { createPreviewLimit, type PlaybackUpdate } from "@/lib/dj/preview-limit";

// Spotify's official iFrame API: the page controls the embedded player, which lets it stop
// playback at 30 seconds for everyone (Premium users would otherwise hear the whole song).
const IFRAME_API_URL = "https://open.spotify.com/embed/iframe-api/v1";
/** How long a blocker gets to swap the stand-in player for its own "allow" box. */
const BLOCKER_GRACE_MS = 500;

interface EmbedController {
	addListener(event: "ready", listener: () => void): void;
	addListener(event: "playback_update", listener: (event: { data: PlaybackUpdate }) => void): void;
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
		(window as WindowWithSpotify).onSpotifyIframeApiReady = resolve;
		const script = document.createElement("script");
		script.src = IFRAME_API_URL;
		script.async = true;
		script.onerror = () => {
			script.remove();
			iframeApi = null;
			reject(new Error("Spotify player script did not load"));
		};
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

type Status = "loading" | "ready" | "limit" | "blocked" | "failed";

export function SpotifyPreview({ spotifyId }: { spotifyId: string }) {
	const host = useRef<HTMLDivElement>(null);
	const [status, setStatus] = useState<Status>("loading");

	useEffect(() => {
		const el = host.current;
		if (!el) return;
		let controller: EmbedController | null = null;
		let mounted = false;
		let cancelled = false;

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
					const limit = createPreviewLimit(created, (reached) =>
						setStatus(reached ? "limit" : "ready"),
					);
					created.addListener("ready", () => setStatus("ready"));
					created.addListener("playback_update", ({ data }) => limit(data));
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
			controller?.destroy();
		};
	}, [spotifyId]);

	return (
		<div className="mt-3">
			<div
				ref={host}
				className={status === "failed" ? "hidden" : "min-h-20 overflow-hidden rounded-xl"}
				data-preview-status={status}
			/>
			{status === "limit" && (
				<p className="mt-1 text-xs text-zinc-400">30 saniyelik önizleme bitti.</p>
			)}
			{status === "blocked" && (
				<p className="mt-1 text-xs text-zinc-400">
					Tarayıcındaki bir eklenti Spotify oynatıcısını engelliyor. Spotify'a izin verirsen
					önizleme açılır.
				</p>
			)}
			{status === "failed" && (
				<p className="mt-1 text-xs text-zinc-400">
					Önizleme açılamadı. Bir reklam ya da izleyici engelleyici Spotify'ı engelliyor olabilir.
				</p>
			)}
		</div>
	);
}
