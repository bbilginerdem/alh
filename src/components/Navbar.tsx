"use client";

import gsap from "gsap";
import { Menu, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { isNewContent } from "@/lib/blog-utils";
import { events, posts } from "@/lib/data";
import { cn } from "@/lib/utils";
import { Vinyl } from "./dj/Vinyl";
import { NewBadgeCircle } from "./home/NewBadgeCircle";

// Addresses are written out, not derived from the labels: renaming a menu item must never
// change a page's URL.
const navItems = [
	{ label: "gönüllü ol", href: "/gonullu-ol" },
	{ label: "topluluk ilkeleri", href: "/topluluk-ilkeleri" },
	{ label: "etkinlikler", href: "/etkinlikler" },
	{ label: "blog", href: "/blog" },
	{ label: "iletişim", href: "/iletisim" },
] as const;

const DJ_PATH = "/calma-listesi-olustur";
const DJ_LABEL = "Şarkını Seç";

const NavBar = () => {
	const onDjPage = usePathname() === DJ_PATH;
	const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);
	const [isNavVisible, setIsNavVisible] = useState<boolean>(true);
	const [lastScrollY, setLastScrollY] = useState<number>(0);

	const navContainerRef = useRef<HTMLDivElement | null>(null);
	const mobileMenuRef = useRef<HTMLDivElement | null>(null);

	const hasNewBlog = posts.some((post) => isNewContent(post.publishDate));
	const hasNewEvent = events.some(
		(event) => isNewContent(event.date) && !event.id.startsWith("weekly-"),
	);

	const handleScroll = useCallback(() => {
		const currentScrollY = window.scrollY;
		const isScrollingDown = currentScrollY > lastScrollY;

		setLastScrollY(currentScrollY);

		if (isDropdownOpen) {
			setIsNavVisible(true);
			navContainerRef.current?.classList.remove("floating-nav");
			return;
		}

		if (currentScrollY === 0) {
			setIsNavVisible(true);
			navContainerRef.current?.classList.remove("floating-nav");
		} else if (isScrollingDown && currentScrollY > 50) {
			setIsNavVisible(false);
			navContainerRef.current?.classList.add("floating-nav");
		} else if (!isScrollingDown) {
			setIsNavVisible(true);
			navContainerRef.current?.classList.add("floating-nav");
		}
	}, [lastScrollY, isDropdownOpen]);

	useEffect(() => {
		if (!navContainerRef.current) return;

		window.addEventListener("scroll", handleScroll, { passive: true });
		return () => {
			window.removeEventListener("scroll", handleScroll);
		};
	}, [handleScroll]);

	useEffect(() => {
		if (!navContainerRef.current) return;

		const ctx = gsap.context(() => {
			gsap.to(navContainerRef.current, {
				y: isNavVisible ? 0 : -100,
				opacity: isNavVisible ? 1 : 0,
				duration: 0.2,
			});
		}, navContainerRef);

		return () => {
			ctx.revert();
		};
	}, [isNavVisible]);

	useEffect(() => {
		const mobileEl = mobileMenuRef.current;
		if (!mobileEl) return;

		gsap.killTweensOf(mobileEl);
		gsap.killTweensOf(".mobile-nav-item");

		const originalOverflow = document.body.style.overflow;

		if (isDropdownOpen) {
			document.body.style.overflow = "hidden";

			const tl = gsap.timeline();

			tl.to(mobileEl, {
				display: "block",
				clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
				duration: 0.5,
				ease: "power4.inOut",
			});

			tl.fromTo(
				".mobile-nav-item",
				{
					y: 50,
					opacity: 0,
					skewY: 5,
				},
				{
					y: 0,
					opacity: 1,
					skewY: 0,
					duration: 0.4,
					stagger: 0.1,
					ease: "power3.out",
				},
				"-=0.2",
			);
		} else {
			document.body.style.overflow = "auto";

			const tl = gsap.timeline();

			tl.to(".mobile-nav-item", {
				y: 50,
				opacity: 0,
				duration: 0.3,
				stagger: 0.05,
				ease: "power3.in",
			});

			tl.to(
				mobileEl,
				{
					clipPath: "polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)",
					duration: 0.5,
					ease: "power4.inOut",
					onComplete: () => {
						if (mobileEl) {
							mobileEl.style.display = "none";
						}
					},
				},
				"-=0.1",
			);
		}

		return () => {
			document.body.style.overflow = originalOverflow;
			gsap.killTweensOf(mobileEl);
			gsap.killTweensOf(".mobile-nav-item");
		};
	}, [isDropdownOpen]);

	const toggleMenu = () => {
		setIsDropdownOpen(!isDropdownOpen);
	};

	return (
		<div
			ref={navContainerRef}
			className={`fixed inset-x-0 top-0 z-50 h-24 border-none transition-colors duration-300 ${isDropdownOpen ? "bg-zinc-950" : ""}`}
		>
			<div className="absolute top-1/2 w-full -translate-y-1/2">
				<nav className="relative z-50 flex size-full items-center justify-between px-8 lg:px-10 xl:px-16">
					<Link className="flex items-center" href="/">
						<Image
							src="/images/logo.svg"
							alt="Ankara Lindy Hop Logo"
							width={50}
							height={50}
							// On the voting page the logo turns the other way from the record in its header.
							className={cn(
								"h-14 w-14 rounded-full",
								onDjPage &&
									"animate-dj-spin-slow [animation-direction:reverse] motion-reduce:animate-none",
							)}
							priority
						/>
					</Link>
					<div className="flex h-full items-center md:gap-4">
						<button
							onClick={toggleMenu}
							className="relative z-50 -m-2.5 p-2.5 md:hidden"
							aria-label={isDropdownOpen ? "Menüyü kapat" : "Menüyü aç"}
							aria-expanded={isDropdownOpen}
							type="button"
						>
							{/* The padding gives a 44px touch target; the badge stays pinned to the icon. */}
							<span className="relative block">
								{isDropdownOpen ? (
									<X size={24} color="#fdba74" />
								) : (
									<>
										<Menu size={24} color="#fdba74" />
										{(hasNewBlog || hasNewEvent) && <NewBadgeCircle />}
									</>
								)}
							</span>
						</button>

						<div className="hidden rounded-full border border-white/10 bg-zinc-950/60 px-6 py-3 backdrop-blur-md md:flex md:items-center md:gap-5">
							{navItems.map(({ label, href }) => {
								const showBadge =
									(href === "/etkinlikler" && hasNewEvent) || (href === "/blog" && hasNewBlog);

								return (
									<Link key={href} href={href} className="nav-hover-btn">
										{label}
										{showBadge && <NewBadgeCircle />}
									</Link>
								);
							})}
						</div>

						{/* Its own pill next to the menu; on phones it sits in the menu with the rest. */}
						<Link
							href={DJ_PATH}
							aria-current={onDjPage ? "page" : undefined}
							className="dj-nav-btn group hidden md:inline-flex"
						>
							<span className="flex items-center gap-2.5 rounded-full bg-zinc-950/90 py-2.5 pr-5 pl-3 backdrop-blur-md">
								<Vinyl className="size-7" spin="play" />
								<span className="dj-nav-text text-[0.95rem] font-bold whitespace-nowrap">
									{DJ_LABEL}
								</span>
							</span>
						</Link>
					</div>
				</nav>

				<div
					ref={mobileMenuRef}
					className="absolute top-0 left-0 hidden h-screen w-screen bg-zinc-950 md:hidden"
					style={{ clipPath: "polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)" }}
				>
					<div className="flex h-full w-full flex-col items-center justify-center gap-6">
						{navItems.map(({ label, href }) => {
							const showBadge =
								(href === "/etkinlikler" && hasNewEvent) || (href === "/blog" && hasNewBlog);

							return (
								<Link
									key={href}
									href={href}
									className="mobile-nav-item relative block text-4xl font-bold tracking-tighter text-orange-300 transition-colors hover:text-orange-200"
									onClick={() => setIsDropdownOpen(false)}
								>
									{label}
									{showBadge && <NewBadgeCircle />}
								</Link>
							);
						})}
						<Link
							href={DJ_PATH}
							aria-current={onDjPage ? "page" : undefined}
							className="mobile-nav-item relative flex items-center gap-3 text-4xl font-bold tracking-tighter"
							onClick={() => setIsDropdownOpen(false)}
						>
							<Vinyl className="size-9" spin="play" />
							<span className="dj-nav-text">{DJ_LABEL}</span>
						</Link>
					</div>
				</div>
			</div>
		</div>
	);
};

export default NavBar;
