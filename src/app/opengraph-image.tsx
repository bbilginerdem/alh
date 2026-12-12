import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Ankara Lindy Hop - Lindy Hop Dans Topluluğu";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The site's favicon (the dancing couple), read once: it doesn't depend on the request.
const logoData = await readFile(
	join(process.cwd(), "public/favicon/android-chrome-192x192.png"),
	"base64",
);
const logoSrc = `data:image/png;base64,${logoData}`;

export default function OpenGraphImage() {
	return new ImageResponse(
		<div
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
				padding: "72px",
				backgroundColor: "#09090b",
				color: "#fafafa",
				fontFamily: "sans-serif",
			}}
		>
			<div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
				{/* biome-ignore lint/performance/noImgElement: next/og renders plain <img> only */}
				<img src={logoSrc} width={72} height={72} alt="" />
				<div style={{ color: "#fdba74", fontSize: "28px", letterSpacing: "4px" }}>
					ANKARA LINDY HOP
				</div>
			</div>

			<div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
				<div style={{ maxWidth: "980px", fontSize: "76px", lineHeight: 1.05, fontWeight: 700 }}>
					Swing&apos;in Ankara&apos;daki evi
				</div>
				<div style={{ color: "#d4d4d8", fontSize: "32px" }}>Etkinlikler · Partiler · Blog</div>
			</div>

			<div
				style={{
					display: "flex",
					justifyContent: "space-between",
					borderTop: "2px solid #27272a",
					paddingTop: "24px",
					color: "#a1a1aa",
					fontSize: "24px",
				}}
			>
				<div>ankaralindyhop.org</div>
				<div>Lindy Hop · Swing Dansı</div>
			</div>
		</div>,
	);
}
