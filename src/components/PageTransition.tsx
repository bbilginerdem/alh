"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
	getTransitionDirection,
	getTransitionLabel,
	shouldAnimateNavigation,
} from "@/lib/page-transition";

gsap.registerPlugin(useGSAP);

const COVER_DURATION = 0.5;
const PANEL_STAGGER = 0.06;
// Navigate on a timer too: GSAP runs on requestAnimationFrame, which stops in background tabs.
const NAVIGATE_FALLBACK_MS = (COVER_DURATION + PANEL_STAGGER) * 1000 + 150;
// Lift the curtain even if the new page never commits (for example a redirect back here).
const REVEAL_FALLBACK_MS = 4000;

type Phase = "idle" | "covering" | "covered" | "revealing";

/**
 * Curtain transition between pages: in-site link clicks slide two panels over the
 * page, navigate while it is covered, then slide them off once the new route commits.
 * Back/forward and reduced-motion users get the normal instant navigation.
 */
export default function PageTransition() {
	const router = useRouter();
	const pathname = usePathname();
	const rootRef = useRef<HTMLDivElement>(null);
	const [label, setLabel] = useState("");

	const phase = useRef<Phase>("idle");
	const direction = useRef<1 | -1>(1);
	const timeline = useRef<gsap.core.Timeline | null>(null);
	const navigateTimer = useRef<number | undefined>(undefined);
	const fallbackTimer = useRef<number | undefined>(undefined);
	const revealRef = useRef<() => void>(() => {});

	useGSAP(
		(_context, contextSafe) => {
			if (!contextSafe) return;

			const reveal = contextSafe(() => {
				window.clearTimeout(fallbackTimer.current);
				if (phase.current !== "covered") return;
				phase.current = "revealing";
				timeline.current?.kill();

				timeline.current = gsap
					.timeline({
						onComplete: () => {
							phase.current = "idle";
							gsap.set(rootRef.current, { visibility: "hidden" });
						},
					})
					.set(rootRef.current, { pointerEvents: "none" })
					.to(".pt-content > *", {
						opacity: 0,
						y: -16,
						duration: 0.2,
						ease: "power2.in",
						stagger: 0.04,
						delay: 0.1,
					})
					.to(
						".pt-panel",
						{
							xPercent: -100 * direction.current,
							duration: COVER_DURATION + 0.05,
							ease: "power4.inOut",
							stagger: { each: PANEL_STAGGER, from: "end" },
						},
						"-=0.1",
					);
			});
			revealRef.current = reveal;

			const cover = contextSafe((href: string, to: string) => {
				const wasIdle = phase.current === "idle";
				const dir = getTransitionDirection(window.location.pathname, to);
				direction.current = dir;
				phase.current = "covering";
				setLabel(getTransitionLabel(to));
				router.prefetch(href);
				timeline.current?.kill();

				const navigate = () => {
					if (phase.current !== "covering") return;
					window.clearTimeout(navigateTimer.current);
					phase.current = "covered";
					router.push(href);
					fallbackTimer.current = window.setTimeout(reveal, REVEAL_FALLBACK_MS);
				};
				navigateTimer.current = window.setTimeout(navigate, NAVIGATE_FALLBACK_MS);

				const tl = gsap
					.timeline()
					.set(rootRef.current, { visibility: "visible", pointerEvents: "auto" })
					.set(".pt-content > *", { opacity: 0, y: 16 });
				// Mid-reveal the panels are already on screen, so they turn back from where they are.
				if (wasIdle) tl.set(".pt-panel", { xPercent: 100 * dir });
				tl.to(".pt-panel", {
					xPercent: 0,
					duration: COVER_DURATION,
					ease: "power4.inOut",
					stagger: PANEL_STAGGER,
				})
					.add(navigate)
					.to(
						".pt-content > *",
						{ opacity: 1, y: 0, duration: 0.35, ease: "power3.out", stagger: 0.06 },
						"-=0.25",
					);
				timeline.current = tl;
			});

			const onClick = (event: MouseEvent) => {
				if (event.defaultPrevented || event.button !== 0) return;
				if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

				const anchor = (event.target as Element | null)?.closest?.("a");
				if (!(anchor instanceof HTMLAnchorElement) || !anchor.href) return;
				if ((anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download")) return;

				const target = new URL(anchor.href);
				if (!shouldAnimateNavigation(target, new URL(window.location.href))) return;
				if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

				// Runs in the capture phase, before Next's <Link> handler, which skips
				// navigation for prevented clicks; we navigate once the curtain is closed.
				event.preventDefault();
				if (phase.current === "covering" || phase.current === "covered") return;
				cover(target.pathname + target.search + target.hash, target.pathname);
			};

			window.addEventListener("click", onClick, { capture: true });
			return () => {
				window.removeEventListener("click", onClick, { capture: true });
				window.clearTimeout(navigateTimer.current);
				window.clearTimeout(fallbackTimer.current);
			};
		},
		{ scope: rootRef },
	);

	// biome-ignore lint/correctness/useExhaustiveDependencies: reveal whenever the route commits.
	useEffect(() => {
		revealRef.current();
	}, [pathname]);

	return (
		<div
			ref={rootRef}
			aria-hidden="true"
			data-testid="page-transition"
			className="pointer-events-none invisible fixed inset-0 z-200 overflow-hidden"
		>
			<div className="pt-panel absolute inset-0 bg-orange-300" />
			<div className="pt-panel absolute inset-0 flex items-center justify-center bg-zinc-950">
				<div className="pt-content flex flex-col items-center gap-5 px-6 text-center">
					<Image
						src="/images/logo.png"
						alt=""
						width={50}
						height={50}
						loading="eager"
						className="size-16 rounded-full"
					/>
					<p className="font-almendra-sc text-4xl text-orange-300 md:text-6xl">{label}</p>
				</div>
			</div>
		</div>
	);
}
