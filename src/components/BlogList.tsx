"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";

gsap.registerPlugin(ScrollTrigger);

import { CornerDownLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { NewBadge } from "@/components/ui/NewBadge";
import { formatDate, isNewContent } from "@/lib/blog-utils";
import type { BlogMetadata } from "@/lib/schemas";

interface BlogListProps {
	posts: BlogMetadata[];
}

function BlogCard({
	post,
	index,
	setRef,
}: Readonly<{
	post: BlogMetadata;
	index: number;
	setRef: (el: HTMLDivElement | null) => void;
}>) {
	const router = useRouter();

	const handleTagClick = (e: React.MouseEvent, tag: string) => {
		e.preventDefault();
		e.stopPropagation();
		router.push(`/blog?tag=${encodeURIComponent(tag)}`);
	};

	return (
		<Link
			href={`/blog/${post.slug}`}
			key={post.id}
			className="group block rounded-lg transition-transform duration-200 focus:outline-none"
			prefetch
		>
			<div
				ref={setRef}
				className="relative h-80 overflow-hidden rounded-lg border border-orange-300/20 bg-white/5 backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-orange-300/40 hover:bg-white/10"
			>
				{isNewContent(post.publishDate) && (
					<div className="absolute top-2.5 right-18 z-10">
						<NewBadge />
					</div>
				)}

				<div className="absolute top-3 right-3 z-10 rounded-full bg-zinc-800/80 px-2 py-1 text-xs font-medium text-zinc-200">
					{post.category}
				</div>

				{post.image ? (
					<div className="absolute inset-0">
						<Image
							src={post.image}
							alt={post.imageAlt || post.title}
							fill
							sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
							className="object-cover transition-transform duration-600 group-hover:scale-105"
							loading={index === 0 ? "eager" : "lazy"}
							fetchPriority={index === 0 ? "high" : undefined}
						/>
						<div className="pointer-events-none absolute inset-0 bg-linear-to-t from-zinc-900/90 via-zinc-900/40 to-transparent" />
					</div>
				) : (
					<div className="absolute inset-0 flex items-center justify-center bg-zinc-800/60">
						<span className="text-sm text-zinc-400">Görsel yok</span>
					</div>
				)}

				<div className="relative flex h-full flex-col justify-end p-3 sm:px-5 sm:pt-2">
					<div className="mb-3 flex items-center gap-3 text-sm text-zinc-300 transition-colors duration-300 group-hover:text-zinc-100">
						<span>{formatDate(post.publishDate)}</span>
					</div>

					<h2 className="mb-2 line-clamp-2 text-lg font-medium text-zinc-100 transition-colors duration-300 group-hover:text-orange-300 sm:text-xl">
						{post.title}
					</h2>

					<p className="mb-3 line-clamp-2 text-sm text-zinc-300">{post.excerpt}</p>

					<div className="pointer-events-none mb-0 flex flex-wrap gap-1 opacity-0 transition-all duration-600 group-hover:pointer-events-auto group-hover:mb-3 group-hover:translate-x-3 group-hover:opacity-100">
						{post.tags.slice(0, 2).map((tag) => (
							<button
								type="button"
								key={tag}
								onClick={(e) => handleTagClick(e, tag)}
								className="rounded-md bg-zinc-800/60 px-2 py-1 text-xs text-zinc-300 transition-colors hover:bg-orange-300/20 hover:text-orange-300 focus:ring-1 focus:ring-orange-300/50 focus:outline-none"
							>
								#{tag}
							</button>
						))}
						{post.tags.length > 2 && (
							<span className="rounded-md bg-zinc-800/60 px-2 py-1 text-xs text-zinc-400">
								+{post.tags.length - 2}
							</span>
						)}
						<CornerDownLeft className="translate-x-1 text-orange-300" />
					</div>
				</div>

				<div className="pointer-events-none absolute inset-0 overflow-hidden rounded-lg">
					<div className="absolute bottom-0 left-0 h-0.5 w-full bg-linear-to-r from-orange-400 to-orange-600 opacity-0 transition-opacity duration-400 group-hover:opacity-100" />
				</div>
			</div>
		</Link>
	);
}

export function BlogList({ posts }: Readonly<BlogListProps>) {
	const cardsRef = useRef<(HTMLDivElement | null)[]>([]);

	const sortedPosts = [...posts].sort(
		(a, b) => new Date(b.publishDate).getTime() - new Date(a.publishDate).getTime(),
	);

	useEffect(() => {
		cardsRef.current = sortedPosts.map((_, i) => cardsRef.current[i] || null);

		const validCards = cardsRef.current.filter((card): card is HTMLDivElement => card !== null);

		const viewportHeight = window.innerHeight;

		const animations = validCards.map((card) => {
			// Cards visible on load only slide in, so their images paint immediately (LCP).
			const isInitiallyVisible = card.getBoundingClientRect().top < viewportHeight;

			const fadeIn = isInitiallyVisible
				? gsap.from(card, { y: 20, duration: 0.6, ease: "power2.out" })
				: gsap.fromTo(
						card,
						{ y: 20, opacity: 0 },
						{
							y: 0,
							opacity: 1,
							duration: 0.6,
							ease: "power2.out",
							scrollTrigger: {
								trigger: card,
								start: "top 85%",
								toggleActions: "play none none none",
							},
						},
					);

			const hoverTl = gsap.timeline({ paused: true });
			hoverTl.to(card, {
				y: -8,
				duration: 0.4,
				ease: "power2.out",
			});

			const enter = () => hoverTl.play();
			const leave = () => hoverTl.reverse();

			card.addEventListener("mouseenter", enter);
			card.addEventListener("mouseleave", leave);

			return {
				trigger: fadeIn,
				cleanup: () => {
					card.removeEventListener("mouseenter", enter);
					card.removeEventListener("mouseleave", leave);
					fadeIn.kill();
				},
			};
		});

		return () => {
			for (const anim of animations) {
				anim.cleanup();
			}
			for (const trigger of ScrollTrigger.getAll()) {
				trigger.kill();
			}
		};
	}, [sortedPosts]);

	return (
		<section className="py-1 sm:py-2">
			<h2 className="sr-only">Tüm Yazılar</h2>

			<ul className="m-0 grid list-none grid-cols-1 gap-6 p-0 md:grid-cols-2 lg:grid-cols-3">
				{sortedPosts.map((post, index) => (
					<li key={post.id}>
						<BlogCard
							post={post}
							index={index}
							setRef={(el) => {
								cardsRef.current[index] = el;
							}}
						/>
					</li>
				))}
			</ul>
		</section>
	);
}
