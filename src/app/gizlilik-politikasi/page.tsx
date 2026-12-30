import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { JsonLd } from "@/components/JsonLd";
import CustomBlackLayout from "@/components/ui/CustomBlackLayout";
import { formatDate } from "@/lib/blog-utils";
import { pageAlternates, socialMetadata } from "@/lib/metadata";
import { PRIVACY_POLICY_UPDATED } from "@/lib/site";
import { pageStructuredData } from "@/lib/structured-data";

const description =
	"Ankara Lindy Hop web sitesinde hangi kişisel verilerin neden işlendiği, kullandığımız çerezler, hizmet sağlayıcılarımız ve KVKK kapsamındaki haklarınız.";

export const metadata: Metadata = {
	title: "Gizlilik Politikası",
	description,
	...socialMetadata({
		title: "Gizlilik Politikası | Ankara Lindy Hop",
		description: "Gizliliğiniz, çerezler ve KVKK kapsamındaki haklarınız hakkında bilgi edinin.",
		url: "/gizlilik-politikasi",
	}),
	alternates: pageAlternates("/gizlilik-politikasi"),
};

const CONTACT_EMAIL = "ankaralindyhop2018@gmail.com";

const linkClass = "text-orange-300 underline transition-colors hover:text-orange-200";
const listClass = "list-disc space-y-2 pl-5 text-base md:space-y-3 md:text-lg";

function Section({
	title,
	children,
	boxed = false,
}: Readonly<{
	title: string;
	children: ReactNode;
	boxed?: boolean;
}>) {
	return (
		<section className={boxed ? "mb-8 rounded-lg bg-white/10 p-4 backdrop-blur-sm md:p-6" : "mb-8"}>
			<h2 className="mb-4 text-2xl font-semibold text-orange-300 md:text-3xl">{title}</h2>
			{children}
		</section>
	);
}

const storedItems = [
	{
		name: "cookie_consent",
		kind: "Çerez · 1 yıl",
		purpose: "Çerez tercihinizi hatırlar. Zorunludur.",
	},
	{
		name: "cookieConsent",
		kind: "Tarayıcı depolaması",
		purpose: "Aynı tercihin yedeğidir. Zorunludur.",
	},
	{
		name: "dj_voter",
		kind: "Çerez · 1 yıl",
		purpose:
			"Şarkı oylamasında her grupta tek seçim yapılması için rastgele bir kimlik. Yalnızca seçim yaptığınızda yerleştirilir.",
	},
	{
		name: "dj-picks",
		kind: "Tarayıcı depolaması",
		purpose:
			"Şarkı oylamasında hangi grupta hangi şarkıyı seçtiğinizi bu cihazda hatırlamak için; sayfaya döndüğünüzde kaldığınız yerden devam edersiniz.",
	},
	{
		name: "dj-seeds",
		kind: "Tarayıcı depolaması",
		purpose: "Grupların size gösterilme sırasını hatırlamak için. Kişisel veri içermez.",
	},
	{
		name: "dj-suggestions",
		kind: "Tarayıcı depolaması",
		purpose:
			"Şarkı oylaması sayfasında önerdiğiniz son şarkıları bu cihazda size göstermek için. Yalnızca öneri gönderdiğinizde oluşur.",
	},
	{
		name: "pwa-install-dismissed",
		kind: "Tarayıcı depolaması",
		purpose: "“Uygulamayı yükle” önerisini kapattıysanız tekrar göstermemek için.",
	},
	{
		name: "Service worker önbelleği",
		kind: "Tarayıcı önbelleği",
		purpose: "Sayfaların ve görsellerin çevrimdışıyken de açılabilmesi için. Kişisel veri içermez.",
	},
];

const processors = [
	{ name: "Vercel", role: "Sitenin barındırılması ve (onay verirseniz) anonim analitik" },
	{ name: "Resend", role: "İletişim formu mesajlarının e-posta olarak iletilmesi" },
	{
		name: "Upstash",
		role: "İletişim formu ve şarkı oylamasında gönderim sınırı; şarkı oylarının ve şarkı önerilerinin saklanması",
	},
	{
		name: "Spotify",
		role: "Şarkı oylamasında şarkı listesi, şarkı önizlemeleri ve kazanan şarkıların çalma listesine eklenmesi",
	},
	{ name: "Google (Gmail)", role: "İletişim mesajlarının alındığı e-posta kutusu" },
];

const rights = [
	"Kişisel verilerinizin işlenip işlenmediğini öğrenme",
	"İşlenmişse buna ilişkin bilgi talep etme",
	"İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme",
	"Yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme",
	"Eksik veya yanlış işlenmişse düzeltilmesini isteme",
	"KVKK'nın 7. maddesindeki şartlar çerçevesinde silinmesini veya yok edilmesini isteme",
	"Düzeltme, silme veya yok etme işlemlerinin verilerin aktarıldığı üçüncü kişilere bildirilmesini isteme",
	"Münhasıran otomatik sistemlerle analiz edilmesi sonucu aleyhinize bir sonuç çıkmasına itiraz etme",
	"Kanuna aykırı işleme nedeniyle zarara uğramanız hâlinde zararın giderilmesini talep etme",
];

export default function PrivacyPolicyPage() {
	return (
		<CustomBlackLayout>
			<JsonLd
				id="privacy-structured-data"
				data={pageStructuredData({
					path: "/gizlilik-politikasi",
					name: "Gizlilik Politikası",
					description,
				})}
			/>
			<article className="mx-auto max-w-4xl px-4 py-8 text-zinc-100">
				<header className="mb-8 text-center">
					<h1 className="mb-4 text-3xl font-bold md:text-4xl lg:text-5xl">Gizlilik Politikası</h1>
					<div className="mx-auto h-1 w-24 bg-orange-300" />
					<p className="mt-4 text-sm text-zinc-400">
						Son güncelleme:{" "}
						<time dateTime={PRIVACY_POLICY_UPDATED}>{formatDate(PRIVACY_POLICY_UPDATED)}</time>
					</p>
				</header>

				<div className="max-w-none text-base md:text-lg">
					<section className="mb-8">
						<p className="mb-6 text-lg md:text-xl">
							Bu politika, veri sorumlusu olarak Ankara Lindy Hop Topluluğu'nun (ALH)
							ankaralindyhop.org web sitesinde hangi kişisel verileri neden işlediğini, kimlerle
							paylaştığını ve 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamındaki
							haklarınızı açıklar.
						</p>
						<ul className={listClass}>
							<li>Sitede üyelik, reklam veya izleme çerezi yoktur.</li>
							<li>
								Ziyaret istatistikleri yalnızca onay verirseniz ve çerez kullanılmadan toplanır.
							</li>
							<li>
								İletişim formuyla gönderdiğiniz bilgiler yalnızca size yanıt vermek için kullanılır.
							</li>
						</ul>
					</section>

					<Section title="1. İşlediğimiz Veriler ve Amaçları">
						<ul className={listClass}>
							<li>
								<strong>İletişim formu:</strong> E-posta adresiniz ve mesajınız, talebinize yanıt
								verebilmek için işlenir. Hukuki sebep: talebinize yanıt vermeye yönelik meşru
								menfaatimiz (KVKK md. 5/2-f).
							</li>
							<li>
								<strong>Kötüye kullanımın önlenmesi:</strong> İletişim formunu gönderdiğinizde IP
								adresiniz saklanmaz; yalnızca her gün değişen rastgele bir anahtarla tek yönlü
								özetlenmiş (hash) hâli, 10 dakikada en fazla 3 mesaj sınırını uygulamak için
								kullanılır. Hukuki sebep: spam ve kötüye kullanımı önlemeye yönelik meşru
								menfaatimiz (md. 5/2-f).
							</li>
							<li>
								<strong>Şarkı oylaması:</strong> Şarkı oylaması sayfasında (/calma-listesi-olustur)
								oy verdiğinizde oyunuz, rastgele bir cihaz kimliğiyle (<code>dj_voter</code> çerezi)
								birlikte saklanır; böylece her grupta tek seçim yapılır. IP adresiniz saklanmaz;
								yalnızca her gün değişen rastgele bir anahtarla tek yönlü özetlenmiş (hash) hâli, 10
								dakikada en fazla 60 ve günde en fazla 400 seçim ile aynı ağdan bir gruba günde en
								fazla 8 seçim sınırlarını uygulamak için kullanılır. Hukuki sebep: oylamanın adil
								işlemesine yönelik meşru menfaatimiz (md. 5/2-f).
							</li>
							<li>
								<strong>Şarkı önerileri:</strong> Aynı sayfadaki “Şarkı öner” kutusuna yazdığınız
								şarkı ve sanatçı adı saklanır. Öneriler sayfada yayımlanmaz; yalnızca çalma
								listesini hazırlayan kişi görür. Ad, e-posta ya da hesap istenmez; kutuya kişisel
								bilgi yazmayınız. IP adresiniz saklanmaz; yalnızca her gün değişen rastgele bir
								anahtarla tek yönlü özetlenmiş (hash) hâli, bir ağdan günde en fazla 10 öneri
								sınırını uygulamak ve aynı şarkının aynı ağdan aynı gün birden çok kez sayılmasını
								önlemek için kullanılır. Hukuki sebep: listenin hazırlanmasına ve kötüye kullanımın
								önlenmesine yönelik meşru menfaatimiz (md. 5/2-f).
							</li>
							<li>
								<strong>Sunucu kayıtları:</strong> Siteyi barındıran Vercel, siteyi ziyaret
								ettiğinizde IP adresi, tarayıcı bilgisi ve istenen sayfa gibi teknik bilgileri
								güvenlik ve işletim amacıyla kısa süreli kaydedebilir. Hukuki sebep: sitenin güvenli
								şekilde sunulmasına yönelik meşru menfaatimiz (md. 5/2-f).
							</li>
							<li>
								<strong>Ağ özetlerinin anonimliği:</strong> Yukarıdaki özetleri üreten günlük
								anahtar yalnızca o gün için oluşturulur ve gün sonunda kalıcı olarak silinir. Ondan
								sonra bu özetler, biz dahil hiç kimse tarafından bir IP adresine geri bağlanamaz;
								yani anonim hâle gelir.
							</li>
							<li>
								<strong>Ziyaret istatistikleri (yalnızca onayınızla):</strong> Vercel Web Analytics;
								ziyaret edilen sayfa, yönlendiren site, ülke, tarayıcı, işletim sistemi ve cihaz
								türü gibi toplu istatistikleri çerez kullanmadan toplar. Ziyaretçiler, 24 saat sonra
								silinen anonim bir değerle ayırt edilir. Hukuki sebep: açık rızanız (md. 5/1).
							</li>
						</ul>
					</Section>

					<Section title="2. Çerezler ve Cihazınızda Saklanan Bilgiler" boxed>
						<p className="mb-4">
							Reklam, sosyal medya veya başka bir üçüncü taraf izleme çerezi kullanmıyoruz.
							Cihazınızda yalnızca şunlar saklanır:
						</p>
						<ul className="mb-4 space-y-3">
							{storedItems.map((item) => (
								<li key={item.name}>
									<code className="rounded bg-zinc-800 px-1.5 py-0.5 text-sm text-orange-200">
										{item.name}
									</code>{" "}
									<span className="text-sm text-zinc-400">({item.kind})</span>
									<br />
									<span className="text-base">{item.purpose}</span>
								</li>
							))}
						</ul>
						<p className="mb-4">
							Blog yazılarındaki YouTube videoları gizlilik geliştirilmiş modda
							(youtube-nocookie.com) gösterilir; videoyu oynatmadığınız sürece YouTube çerez
							yerleştirmez. Oynattığınızda Google'ın gizlilik politikası geçerlidir.
						</p>
						<p className="mb-4">
							Şarkı oylaması sayfasındaki 30 saniyelik şarkı önizlemeleri Spotify oynatıcısıyla
							gösterilir. Oynatıcı ve onu yöneten Spotify betiği yalnızca siz ▶ ya da “Müzik
							çalmıyor mu?” düğmesine bastığınızda yüklenir; o andan itibaren Spotify, IP adresiniz
							gibi teknik bilgileri işleyebilir ve kendi çerezlerini kullanabilir; bu işlemler için
							Spotify'ın gizlilik politikası geçerlidir.
						</p>
						<p className="text-sm text-zinc-300 italic">
							Analitik tercihinizi istediğiniz zaman sayfanın altındaki “Çerez Tercihleri”
							bağlantısından değiştirebilir, çerezleri tarayıcı ayarlarınızdan silebilirsiniz.
						</p>
					</Section>

					<Section title="3. Verilerin Aktarılması">
						<p className="mb-4">
							Kişisel verilerinizi satmıyor ve reklam amacıyla paylaşmıyoruz. Siteyi çalıştırmak
							için aşağıdaki hizmet sağlayıcılarından yararlanıyoruz:
						</p>
						<ul className={`${listClass} mb-4`}>
							{processors.map((p) => (
								<li key={p.name}>
									<strong>{p.name}:</strong> {p.role}
								</li>
							))}
						</ul>
						<p>
							Bu hizmet sağlayıcıların sunucuları yurt dışında bulunabileceğinden, verileriniz
							KVKK'nın 9. maddesi kapsamında yurt dışına aktarılabilir. Bunların dışında verileriniz
							yalnızca yasal bir zorunluluk olduğunda yetkili kurumlarla paylaşılır.
						</p>
					</Section>

					<Section title="4. Harici Formlar ve Bağlantılar">
						<p className="mb-4">
							Gönüllü başvuru ve ihlal bildirimi formlarımız Google Forms üzerindedir. Bu formlara
							girdiğiniz bilgiler Google'ın altyapısında saklanır ve topluluk ekibimiz tarafından
							başvurunuzu veya bildiriminizi değerlendirmek için kullanılır.
						</p>
						<p>
							Instagram, Facebook, YouTube ve blog yazılarındaki kaynak bağlantıları başka sitelere
							yönlendirir. Bu sitelerin gizlilik uygulamalarından sorumlu değiliz; ziyaret
							ettiğinizde kendi politikalarını incelemenizi öneririz.
						</p>
					</Section>

					<Section title="5. Saklama Süreleri">
						<ul className={listClass}>
							<li>
								İletişim mesajları, talebinizi yanıtlamak için gerekli olduğu sürece saklanır;
								silinmesini istediğinizde silinir.
							</li>
							<li>Çerez tercihiniz 1 yıl saklanır; ardından tercih yeniden sorulur.</li>
							<li>
								Form gönderim sınırı 10 dakikalık, oy sınırları 10 dakikalık ve 1 günlük zaman
								pencereleriyle uygulanır. Ağ başına seçim sayaçları oylama kapanınca silinir.
							</li>
							<li>
								Şarkı oyları ve cihaz kimlikleri, oylama kapandıktan 7 gün sonra silinir. Kazanan
								şarkıların listesi kimseyle ilişkilendirilmeden saklanır; <code>dj_voter</code>{" "}
								çerezi 1 yıl sonra silinir.
							</li>
							<li>
								Önerilen şarkı ve sanatçı adları, listeyi hazırlayan kişi silene kadar, kimseyle
								ilişkilendirilmeden saklanır. Öneri sınırları için tutulan ağ özetleri en geç 3 gün
								içinde silinir.
							</li>
							<li>Ağ özetlerini üreten günlük anahtar, o günün sonunda (UTC) silinir.</li>
						</ul>
					</Section>

					<Section title="6. Haklarınız">
						<p className="mb-4">KVKK'nın 11. maddesi uyarınca aşağıdaki haklara sahipsiniz:</p>
						<ul className={`${listClass} mb-4`}>
							{rights.map((right) => (
								<li key={right}>{right}</li>
							))}
						</ul>
						<p>
							Başvurularınızı{" "}
							<a href={`mailto:${CONTACT_EMAIL}`} className={linkClass}>
								{CONTACT_EMAIL}
							</a>{" "}
							adresine iletebilirsiniz. Talebiniz en geç 30 gün içinde yanıtlanır. Yanıtımızı
							yeterli bulmazsanız Kişisel Verileri Koruma Kurulu'na şikâyette bulunabilirsiniz.
						</p>
					</Section>

					<Section title="7. Çocukların Gizliliği">
						<p>
							Web sitemiz 18 yaşın altındaki kişilerden bilerek kişisel veri toplamaz. Ebeveyn veya
							vasi olarak çocuğunuzun bize kişisel veri ilettiğini fark ederseniz lütfen bizimle
							iletişime geçin.
						</p>
					</Section>

					<Section title="8. Politika Değişiklikleri">
						<p>
							Bu politikayı sitedeki değişikliklere göre güncelleyebiliriz. Güncel sürüm her zaman
							bu sayfadadır ve en üstteki tarih son değişikliği gösterir.
						</p>
					</Section>

					<section className="mb-8 rounded-lg border border-orange-300/30 bg-orange-300/5 p-4 md:p-6">
						<h2 className="mb-4 text-2xl font-semibold text-orange-300 md:text-3xl">9. İletişim</h2>
						<p className="mb-4">
							Gizlilikle ilgili sorularınız ve talepleriniz için bize ulaşabilirsiniz:
						</p>
						<div className="space-y-2 text-base md:text-lg">
							<p>
								<strong className="text-orange-200">Veri sorumlusu:</strong> Ankara Lindy Hop
								Topluluğu, Ankara, Türkiye
							</p>
							<p>
								<strong className="text-orange-200">E-posta:</strong>{" "}
								<a href={`mailto:${CONTACT_EMAIL}`} className={linkClass}>
									{CONTACT_EMAIL}
								</a>
							</p>
							<p>
								<strong className="text-orange-200">İletişim Formu:</strong>{" "}
								<Link href="/iletisim" className={linkClass}>
									İletişim sayfamızı ziyaret edin
								</Link>
							</p>
						</div>
					</section>
				</div>
			</article>
		</CustomBlackLayout>
	);
}
