import { cn } from "@/lib/utils";

const SPIN = {
	none: "",
	/** A record left turning in the background. */
	slow: "animate-dj-spin-slow",
	/** 33⅓ rpm. */
	play: "animate-dj-spin",
	fast: "animate-dj-spin-fast",
} as const;

interface VinylProps {
	/** Sets the size, e.g. "size-24". */
	className?: string;
	spin?: keyof typeof SPIN;
	/** Short text on the label, e.g. "ALH". */
	label?: string;
	labelClassName?: string;
}

/** A record drawn with gradients. The grooves and label turn; the light on it stays put. */
export function Vinyl({ className, spin = "none", label, labelClassName }: Readonly<VinylProps>) {
	return (
		<span
			aria-hidden
			className={cn(
				"relative block aspect-square rounded-full shadow-[0_10px_30px_-8px_rgba(0,0,0,0.9)]",
				className,
			)}
		>
			<span
				className={cn(
					"absolute inset-0 rounded-full ring-1 ring-white/10 motion-reduce:animate-none",
					SPIN[spin],
				)}
				style={{
					backgroundImage:
						"repeating-radial-gradient(circle at center, #1c1c20 0, #1c1c20 1px, #09090b 1px, #09090b 3px)",
				}}
			>
				{/* A scuff that shows the record is turning. */}
				<span
					className="absolute inset-[5%] rounded-full"
					style={{
						backgroundImage:
							"conic-gradient(from 20deg, transparent 0 7%, rgba(255,255,255,0.09) 11%, transparent 16% 56%, rgba(255,255,255,0.06) 61%, transparent 66%)",
					}}
				/>
				<span className="absolute inset-[30%] flex items-center justify-center rounded-full bg-linear-to-br from-orange-200 via-orange-300 to-orange-500 ring-1 ring-black/40">
					{label && (
						<span
							className={cn(
								"absolute top-[14%] font-black tracking-widest text-zinc-900",
								labelClassName,
							)}
						>
							{label}
						</span>
					)}
					<span className="size-[16%] rounded-full bg-zinc-950 ring-1 ring-black/60" />
				</span>
			</span>
			<span
				className="pointer-events-none absolute inset-0 rounded-full mix-blend-screen"
				style={{
					backgroundImage:
						"conic-gradient(from 135deg, rgba(255,255,255,0.16), transparent 16%, transparent 34%, rgba(255,255,255,0.11) 50%, transparent 66%, transparent 84%, rgba(255,255,255,0.16))",
				}}
			/>
		</span>
	);
}
