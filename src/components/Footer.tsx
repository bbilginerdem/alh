import Link from "next/link";
import { SOCIAL_PROFILES } from "@/lib/site";
import CookiePreferencesButton from "./CookiePreferencesButton";
import Facebook from "./social/facebook";
import Instagram from "./social/instagram";
import Youtube from "./social/youtube";

const socialLinks = [
	{ href: SOCIAL_PROFILES.instagram, label: "Instagram", icon: <Instagram /> },
	{ href: SOCIAL_PROFILES.facebook, label: "Facebook", icon: <Facebook /> },
	{ href: SOCIAL_PROFILES.youtube, label: "YouTube", icon: <Youtube /> },
];

const Footer = () => {
	return (
		<footer className="min-h-22 w-full bg-orange-300 py-4 text-black md:min-h-14">
			<div className="container mx-auto flex flex-col items-center justify-between gap-2 px-4 md:flex-row md:gap-4">
				<div className="flex flex-col items-center gap-3 md:flex-row md:items-center">
					<p className="text-center text-sm font-light md:text-left">Ankara Lindy Hop</p>
				</div>

				<div className="flex flex-wrap items-center justify-center gap-x-4 text-sm md:gap-6">
					<Link
						href="/topluluk-ilkeleri"
						className="py-2.5 transition-colors duration-300 hover:text-zinc-100 hover:underline md:py-0"
					>
						Topluluk İlkeleri
					</Link>
					<Link
						href="/gizlilik-politikasi"
						className="py-2.5 transition-colors duration-300 hover:text-zinc-100 hover:underline md:py-0"
					>
						Gizlilik Politikası
					</Link>
					<CookiePreferencesButton />
				</div>

				<div className="-my-2.5 flex justify-center gap-1 md:justify-start">
					{socialLinks.map((link) => (
						<Link
							key={link.href}
							href={link.href}
							target="_blank"
							rel="noopener noreferrer"
							aria-label={link.label}
							className="p-2.5 text-black transition-colors duration-500 ease-in-out hover:text-white"
						>
							{link.icon}
						</Link>
					))}
				</div>
			</div>
		</footer>
	);
};

export default Footer;
