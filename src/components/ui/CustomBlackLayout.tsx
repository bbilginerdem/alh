"use client";

import { AuroraBackground } from "@/components/ui/AuroraBackground";

export default function CustomBlackLayout({
	children,
	className,
}: Readonly<{
	children: React.ReactNode;
	/** Classes for the background's flex container, e.g. "items-stretch" for full-width pages. */
	className?: string;
}>) {
	return (
		<AuroraBackground className={className}>
			<div className="z-30 min-h-screen pt-18 pb-9 text-white">{children}</div>
		</AuroraBackground>
	);
}
