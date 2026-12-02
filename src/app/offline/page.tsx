import { WifiOff } from "lucide-react";
import Link from "next/link";
import CustomBlackLayout from "@/components/ui/CustomBlackLayout";

export const metadata = {
	title: "Çevrimdışı",
	description: "İnternet bağlantınız bulunmamaktadır.",
	robots: { index: false, follow: false },
	// Don't inherit the homepage canonical from the root layout.
	alternates: { canonical: null },
};

export default function OfflinePage() {
	return (
		<CustomBlackLayout>
			<div className="flex min-h-[calc(100vh-10rem)] flex-col items-center justify-center px-4 text-center">
				<div className="mb-6 rounded-full bg-zinc-900 p-6">
					<WifiOff size={48} className="text-orange-300" />
				</div>
				<h1 className="font-almendra-sc mb-2 text-4xl text-white md:text-5xl">Bağlantı Yok</h1>
				<p className="mb-8 max-w-md text-zinc-400">
					Görünüşe göre internet bağlantınız kesilmiş. Lütfen bağlantınızı kontrol edip tekrar
					deneyin.
				</p>

				<Link
					href="/"
					className="rounded-full bg-orange-300 px-8 py-3 font-semibold text-zinc-950 transition-colors hover:bg-orange-400"
				>
					Tekrar Dene
				</Link>
			</div>
		</CustomBlackLayout>
	);
}
