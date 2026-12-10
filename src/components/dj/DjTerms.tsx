import Link from "next/link";

const link =
	"text-zinc-300 underline underline-offset-2 hover:text-orange-300 focus-visible:outline-2 focus-visible:outline-orange-300";

/**
 * The page's terms, always visible under the voting area: what this is, the voting rules, what
 * data is used, and Spotify's part. The pick area links here ("Seçim yaparak koşulları kabul…").
 * Keep it in step with /gizlilik-politikasi and with what the code does.
 */
export function DjTerms() {
	return (
		<section
			id="dj-kosullar"
			aria-labelledby="dj-kosullar-baslik"
			className="mt-8 scroll-mt-24 border-t border-white/10 pt-5 text-xs leading-relaxed text-zinc-400"
		>
			<h2 id="dj-kosullar-baslik" className="mb-2 text-sm font-semibold text-zinc-200">
				Koşullar ve gizlilik
			</h2>
			<ul className="space-y-2">
				<li>
					<strong className="text-zinc-300">Deney:</strong> Şarkını Seç, ticari olmayan, deneme
					amaçlı bir çalışmadır. Ödül, çekiliş ya da herhangi bir kazanç yoktur. Kazanan şarkılar
					çalma listesine eklenir; liste sonradan düzenlenebilir, oylama haber verilmeden
					değiştirilebilir ya da sonlandırılabilir.
				</li>
				<li>
					<strong className="text-zinc-300">Adil oylama:</strong> Her grupta cihaz başına bir seçim
					yapılır ve seçim sonradan değiştirilemez. Otomatik araçlarla ya da tekrar tekrar oy
					vererek sonucu etkilemeye çalışmak yasaktır; bu tür oylar sayılmayabilir, erişim
					sınırlanabilir.
				</li>
				<li>
					<strong className="text-zinc-300">Verilerin:</strong> Ad, e-posta ya da hesap istenmez.
					Seçim yaptığında tarayıcına rastgele bir kimlik taşıyan zorunlu bir çerez (
					<code>dj_voter</code>) yerleştirilir ve seçimlerin bu cihazda saklanır. IP adresin
					yalnızca kötüye kullanımı sınırlamak için, anahtarlı ve tek yönlü bir özet (hash) olarak
					işlenir. Oylar ve cihaz kimlikleri oylama bittikten 7 gün sonra silinir. Ayrıntılar ve
					hakların:{" "}
					<Link href="/gizlilik-politikasi" className={link}>
						Gizlilik Politikası
					</Link>
					.
				</li>
				<li>
					<strong className="text-zinc-300">Spotify:</strong> ▶ düğmesine bastığında Spotify'ın
					oynatıcısı yüklenir ve 30 saniyelik önizleme çalmaya başlar; “Müzik çalmıyor mu?” düğmesi
					de bu oynatıcıyı yüklemeyi dener. O andan itibaren Spotify, IP adresin gibi teknik
					bilgileri işleyebilir ve kendi çerezlerini kullanabilir (
					<a
						href="https://www.spotify.com/tr-tr/legal/privacy-policy/"
						target="_blank"
						rel="noopener noreferrer"
						className={link}
					>
						Spotify Gizlilik Politikası
					</a>
					). Şarkı bilgileri, kapak görselleri ve önizlemeler Spotify tarafından sağlanır; tüm
					hakları ilgili hak sahiplerine aittir. Bu sayfa Spotify ile bağlantılı değildir; Spotify
					tarafından desteklenmemekte ve onaylanmamaktadır. Spotify, Spotify AB'nin tescilli
					markasıdır.
				</li>
				<li>
					<strong className="text-zinc-300">Sorumluluk:</strong> Sayfa “olduğu gibi” sunulur;
					kesintisiz ya da hatasız çalışacağı garanti edilmez. BPM değerleri yaklaşıktır. Soru ve
					talepler için:{" "}
					<Link href="/iletisim" className={link}>
						İletişim
					</Link>
					.
				</li>
			</ul>
		</section>
	);
}
