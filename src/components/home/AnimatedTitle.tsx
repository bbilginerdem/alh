"use client";

import { useGSAP } from "@gsap/react";
import clsx from "clsx";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Fragment, useMemo, useRef } from "react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface AnimatedTitleProps {
	title: string;
	containerClass?: string;
}

const AnimatedTitle = ({ title, containerClass }: AnimatedTitleProps) => {
	const containerRef = useRef<HTMLHeadingElement>(null);

	const lines = useMemo(() => {
		return title.split("<br />").map((line, i) => ({
			id: `line-${i}`,
			words: line.split(" ").map((word, j) => ({
				id: `word-${i}-${j}`,
				text: word,
			})),
		}));
	}, [title]);

	useGSAP(
		() => {
			const titleAnimation = gsap.timeline({
				scrollTrigger: {
					trigger: containerRef.current,
					start: "100 bottom",
					end: "center bottom",
					toggleActions: "play none none reverse",
				},
			});

			titleAnimation.to(
				".animated-word",
				{
					opacity: 1,
					transform: "translate3d(0, 0, 0) rotateY(0deg) rotateX(0deg)",
					ease: "power2.inOut",
					stagger: 0.02,
				},
				0,
			);
		},
		{ scope: containerRef, dependencies: [lines] },
	);

	return (
		// A heading, so the section's headline counts as one for search engines and screen
		// readers. Lines are spans because a heading can't hold block elements. The spaces
		// between words are real text (flex layout doesn't draw them), so the heading reads
		// "Ankara'nın ilk Lindy Hop Komünitesi" and not one long word.
		<h2 ref={containerRef} className={clsx("animated-title", containerClass)}>
			{lines.map((line, lineIndex) => (
				<Fragment key={line.id}>
					{lineIndex > 0 && " "}
					<span className="flex-center max-w-full flex-wrap gap-2 px-10 md:gap-3">
						{line.words.map((word, wordIndex) => (
							<Fragment key={word.id}>
								{wordIndex > 0 && " "}
								<span
									className="animated-word inline-block opacity-0"
									style={{ willChange: "transform, opacity" }}
								>
									{word.text}
								</span>
							</Fragment>
						))}
					</span>
				</Fragment>
			))}
		</h2>
	);
};

export default AnimatedTitle;
