import type { Metadata } from "next";
import { ContactForm } from "@/components/ContactForm";
import { JsonLd } from "@/components/JsonLd";
import CustomBlackLayout from "@/components/ui/CustomBlackLayout";
import { pageAlternates, socialMetadata } from "@/lib/metadata";
import { pageStructuredData } from "@/lib/structured-data";

const description =
	"Ankara Lindy Hop topluluğuna ulaşın. Dans kursları, etkinlikler ve iş birlikleri hakkında sorularınızı bekliyoruz.";

export const metadata: Metadata = {
	title: "İletişim",
	description,
	...socialMetadata({
		title: "İletişim | Ankara Lindy Hop",
		description: "Bize ulaşın, sorularınızı yanıtlayalım.",
		url: "/iletisim",
	}),
	alternates: pageAlternates("/iletisim"),
};

export default function Contact() {
	return (
		<CustomBlackLayout>
			<JsonLd
				id="contact-structured-data"
				data={pageStructuredData({
					path: "/iletisim",
					name: "İletişim",
					description,
					type: "ContactPage",
				})}
			/>
			<section className="flex min-h-[calc(100vh-10rem)] flex-col items-center justify-center px-4">
				<ContactForm />
				<section
					aria-labelledby="kunye-baslik"
					className="mb-10 w-full max-w-md px-2 text-sm text-zinc-400 sm:max-w-lg md:max-w-2xl"
				>
					<h2 id="kunye-baslik" className="mb-2 font-semibold text-zinc-300">
						Künye
					</h2>
					<dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
						<dt>Site</dt>
						<dd>ankaralindyhop.org</dd>
						<dt>Yayıncı</dt>
						<dd>Ankara Lindy Hop Topluluğu</dd>
						<dt>Adres</dt>
						<dd>Ankara, Türkiye</dd>
						<dt>E-posta</dt>
						<dd>
							<a
								href="mailto:ankaralindyhop2018@gmail.com"
								className="text-orange-300 underline hover:text-orange-200"
							>
								ankaralindyhop2018@gmail.com
							</a>
						</dd>
					</dl>
				</section>
			</section>
		</CustomBlackLayout>
	);
}
