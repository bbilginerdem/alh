import { ImageResponse } from "next/og";

export const alt = "Ankara Lindy Hop - Lindy Hop Dans Topluluğu";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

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
				<div
					style={{
						width: "72px",
						height: "72px",
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						borderRadius: "36px",
						backgroundColor: "#fdba74",
						color: "#09090b",
						fontSize: "28px",
						fontWeight: 700,
					}}
				>
					ALH
				</div>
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
