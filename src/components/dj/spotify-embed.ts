import type { PlaybackUpdate } from "@/lib/dj/preview-limit";

// Spotify's official iFrame API: the page controls the embedded player, which lets it start the
// song on the visitor's one tap and stop it at 30 seconds for everyone (Premium users would
// otherwise hear the whole song).
const IFRAME_API_URL = "https://open.spotify.com/embed/iframe-api/v1";
/** Spotify's script loads a second one; if that never reports in, don't wait forever. */
const API_TIMEOUT_MS = 10_000;
/** How long a blocker gets to swap the stand-in player for its own "allow" box. */
const BLOCKER_GRACE_MS = 500;

export interface EmbedController {
	addListener(event: "ready", listener: () => void): void;
	addListener(event: "playback_update", listener: (event: { data: PlaybackUpdate }) => void): void;
	play(): void;
	pause(): void;
	playFromStart(): void;
	destroy(): void;
}

export interface IFrameApi {
	createController(
		element: HTMLElement,
		options: { uri: string; width?: string | number; height?: string | number },
		callback: (controller: EmbedController) => void,
	): void;
}

type WindowWithSpotify = typeof window & { onSpotifyIframeApiReady?: (api: IFrameApi) => void };

let iframeApi: Promise<IFrameApi> | null = null;

/** Loads Spotify's player script once, on the visitor's first tap; after a failed load, the next call tries again. */
export function loadIframeApi(): Promise<IFrameApi> {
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

/**
 * For when Spotify's script is blocked: puts the stand-in in `el`. Each time it loads (Privacy
 * Badger reloads it when Spotify is allowed), the script is tried again, and `onAllowed` gets it.
 * `onFailed`: no blocker turned the stand-in into an "allow" box, so there's nothing to wait for.
 * Returns a function that stops watching.
 */
export function askForSpotify(
	el: HTMLElement,
	spotifyId: string,
	onAllowed: (api: IFrameApi) => void,
	onFailed: () => void,
): () => void {
	let stopped = false;
	const frame = standInPlayer(spotifyId);
	frame.addEventListener("load", () => {
		loadIframeApi().then(
			(api) => {
				if (!stopped) onAllowed(api);
			},
			() => {
				setTimeout(() => {
					if (stopped || !frame.isConnected) return;
					frame.remove();
					onFailed();
				}, BLOCKER_GRACE_MS);
			},
		);
	});
	el.replaceChildren(frame);
	return () => {
		stopped = true;
	};
}
