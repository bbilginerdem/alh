"use client";

import gsap from "gsap";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { getTransitionDirection, shouldAnimateNavigation } from "@/lib/page-transition";

const OFFSET = 48;
// Navigate on a timer too: GSAP runs on requestAnimationFrame, which stops in background tabs.
const NAVIGATE_FALLBACK_MS = 300;
// Bring the page back if the route never changes (for example a redirect back here).
const RESTORE_FALLBACK_MS = 3000;

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// While set, the page behind the fading content is dark instead of the light body colour.
const setDarkBackdrop = (on: boolean) => {
	document.documentElement.toggleAttribute("data-page-transition", on);
};

function slideIn(el: HTMLElement, direction: 1 | -1) {
	gsap.killTweensOf(el);
	if (prefersReducedMotion()) {
		gsap.set(el, { clearProps: "opacity,transform" });
		setDarkBackdrop(false);
		return;
	}
	setDarkBackdrop(true);
	gsap.fromTo(
		el,
		{ opacity: 0, x: OFFSET * direction },
		{
			opacity: 1,
			x: 0,
			duration: 0.5,
			ease: "power3.out",
			clearProps: "opacity,transform",
			onComplete: () => setDarkBackdrop(false),
		},
	);
}

/**
 * Slides page content between routes: on an in-site link click the current page
 * slides out and fades, then the new one glides in from the direction of travel.
 * The navbar stays put. Back/forward get the enter animation only.
 */
export default function PageTransition({ children }: Readonly<{ children: React.ReactNode }>) {
	const router = useRouter();
	const pathname = usePathname();
	const containerRef = useRef<HTMLDivElement>(null);
	const previousPath = useRef(pathname);
	const leaving = useRef<{ direction: 1 | -1; restoreTimer: number } | null>(null);

	useEffect(() => {
		const onClick = (event: MouseEvent) => {
			if (event.defaultPrevented || event.button !== 0) return;
			if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

			const anchor = (event.target as Element | null)?.closest?.("a");
			if (!(anchor instanceof HTMLAnchorElement) || !anchor.href) return;
			if ((anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download")) return;

			const target = new URL(anchor.href);
			if (!shouldAnimateNavigation(target, new URL(window.location.href))) return;
			if (prefersReducedMotion()) return;
			const el = containerRef.current;
			if (!el) return;

			// Runs in the capture phase, before Next's <Link> handler, which skips
			// navigation for prevented clicks; we navigate once the page has slid out.
			event.preventDefault();
			if (leaving.current) return;

			const href = target.pathname + target.search + target.hash;
			const direction = getTransitionDirection(window.location.pathname, target.pathname);
			router.prefetch(href);

			let navigated = false;
			const navigate = () => {
				if (navigated) return;
				navigated = true;
				window.clearTimeout(navigateTimer);
				router.push(href);
			};
			const navigateTimer = window.setTimeout(navigate, NAVIGATE_FALLBACK_MS);
			const restoreTimer = window.setTimeout(() => {
				leaving.current = null;
				slideIn(el, direction);
			}, RESTORE_FALLBACK_MS);
			leaving.current = { direction, restoreTimer };

			setDarkBackdrop(true);
			gsap.killTweensOf(el);
			gsap.to(el, {
				opacity: 0,
				x: -OFFSET * direction,
				duration: 0.2,
				ease: "power2.in",
				onComplete: navigate,
			});
		};

		window.addEventListener("click", onClick, { capture: true });
		return () => window.removeEventListener("click", onClick, { capture: true });
	}, [router]);

	// Layout effect: the new page is hidden before its first paint, so it never flashes in.
	useLayoutEffect(() => {
		if (previousPath.current === pathname) return;
		const direction =
			leaving.current?.direction ?? getTransitionDirection(previousPath.current, pathname);
		previousPath.current = pathname;
		if (leaving.current) window.clearTimeout(leaving.current.restoreTimer);
		leaving.current = null;
		if (containerRef.current) slideIn(containerRef.current, direction);
	}, [pathname]);

	return (
		<div ref={containerRef} data-testid="page-transition">
			{children}
		</div>
	);
}
