"use client";

import { useEffect, useRef, useState } from "react";
import { createPreviewLimit, type PlaybackUpdate } from "@/lib/dj/preview-limit";

// Spotify's official iFrame API: the page controls the embedded player, which lets it stop
// playback at 30 seconds for everyone (Premium users would otherwise hear the whole song).
const IFRAME_API_URL = "https://open.spotify.com/embed/iframe-api/v1";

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

/** Loads Spotify's player script once, on the first ▶ tap. */
function loadIframeApi(): Promise<IFrameApi> {
	iframeApi ??= new Promise<IFrameApi>((resolve, reject) => {
		(window as WindowWithSpotify).onSpotifyIframeApiReady = resolve;
		const script = document.createElement("script");
		script.src = IFRAME_API_URL;
		script.async = true;
		script.onerror = () => {
			iframeApi = null;
			reject(new Error("Spotify player script did not load"));
		};
		document.body.append(script);
	});
	return iframeApi;
}

export function SpotifyPreview({ spotifyId }: { spotifyId: string }) {
	const host = useRef<HTMLDivElement>(null);
	const [status, setStatus] = useState<"loading" | "ready" | "limit" | "failed">("loading");

	useEffect(() => {
		let controller: EmbedController | null = null;
		let cancelled = false;

		loadIframeApi()
			.then((api) => {
				if (cancelled || !host.current) return;
				// createController replaces the element it gets with the player's iframe.
				const target = document.createElement("div");
				host.current.replaceChildren(target);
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
			})
			.catch(() => {
				if (!cancelled) setStatus("failed");
			});

		return () => {
			cancelled = true;
			controller?.destroy();
		};
	}, [spotifyId]);

	return (
		<div className="mt-3">
			<div ref={host} className="h-20 overflow-hidden rounded-xl" data-preview-status={status} />
			{status === "limit" && (
				<p className="mt-1 text-xs text-zinc-400">30 saniyelik önizleme bitti.</p>
			)}
			{status === "failed" && (
				<p className="mt-1 text-xs text-zinc-400">Önizleme şu an yüklenemedi.</p>
			)}
		</div>
	);
}
