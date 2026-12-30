# 💃 Ankara Lindy Hop (ALH) Website

Ankara'nın en aktif Lindy Hop ve swing dans topluluğu olan **Ankara Lindy Hop**'un resmi web sitesi. Bu platform, topluluk üyelerinin etkinliklerden haberdar olmasını, blog yazılarıyla dans kültürünü keşfetmesini ve topluluk ilkelerini öğrenmesini sağlar.

![ALH Banner](https://www.ankaralindyhop.org/images/og-image.png)

## ✨ Özellikler

- **Modern & Dinamik Arayüz**: GSAP kullanılarak hazırlanmış premium animasyonlar ve akıcı kullanıcı deneyimi.
- **Blog Sistemi**: Dans tarihi, müzik ve kültür üzerine zengin içerikli makaleler.
- **Etkinlik Takibi**: Yaklaşan partiler, pratik alanları ve özel etkinliklerin takibi.
- **Performans Odaklı**: Next.js 16 (Turbopack) ve App Router ile hızlı yükleme süreleri; tüm blog yazıları `generateStaticParams` ile önceden derlenir (SSG).
- **SEO Uyumlu**: Route bazlı self-referencing canonical, JSON-LD yapısal veri, sitemap/robots ve LLM keşif dosyaları (`llms.txt`, `ai-catalog.json`, `.well-known/webmcp.json`).
- **Responsive Tasarım**: Mobil öncelikli (Mobile-first) yaklaşım ile tüm cihazlarda kusursuz görünüm.

## 🛠 Teknoloji Yığını

| Katman           | Teknoloji                                                                     | Sürüm |
| ---------------- | ----------------------------------------------------------------------------- | ----- |
| Framework        | [Next.js](https://nextjs.org/) (App Router + Turbopack)                       | 16.5  |
| UI               | [React](https://react.dev/)                                                   | 19.3  |
| Dil              | [TypeScript](https://www.typescriptlang.org/) (native/Go port)                | 7.0   |
| Styling          | [Tailwind CSS](https://tailwindcss.com/)                                      | 4.3   |
| Animasyon        | [GSAP](https://gsap.com/) & [@gsap/react](https://github.com/greensock/react) | 3.15  |
| İkonlar          | [Lucide React](https://lucide.dev/)                                           | 1.89  |
| E-posta          | [Resend](https://resend.com/) + [React Email](https://react.email/)           | 6.43  |
| Doğrulama        | [Zod](https://zod.dev/)                                                       | 4.6   |
| Fontlar          | Next Font (Inter & Almendra SC)                                               | —     |
| Lint/Format      | [Biome](https://biomejs.dev/)                                                 | 2.6   |
| Paket Yöneticisi | [pnpm](https://pnpm.io/)                                                      | 12    |
| Deployment       | [Vercel](https://vercel.com/)                                                 | —     |

> **Not:** Sitenin kanonik adresi `src/lib/site.ts` içindeki tek bir `SITE_URL` sabitinden türer. `metadataBase`, sitemap, robots, Open Graph ve JSON-LD bu sabiti kullanır; alan adı değişirse yalnızca bu dosya güncellenir.

## 🚀 Başlangıç

### Ön Gereksinimler

- Node.js 24+
- pnpm 12+

### Kurulum

1. Repoyu klonlayın:

   ```bash
   git clone https://github.com/bbilginerdem/alh.git
   cd alh
   ```

2. Bağımlılıkları yükleyin:

   ```bash
   pnpm install
   ```

3. Ortam değişkenlerini ayarlayın:

   ```bash
   cp .env.example .env
   # .env içine gerçek RESEND_API_KEY, UPSTASH_REDIS_REST_URL ve
   # UPSTASH_REDIS_REST_TOKEN değerlerini yazın
   ```

   Vercel'de bu üç değişkeni **Project Settings > Environment Variables** altına Production ve Preview ortamları için ekleyin. İletişim formu IP başına 10 dakikada 3 gönderim kabul eder; Upstash erişilemez olduğunda Resend kotasını korumak için gönderim reddedilir. Değerler `@t3-oss/env-nextjs` ile sunucu tarafında doğrulanır.

4. Geliştirme sunucusunu başlatın ve `http://localhost:3000` adresini açın:

   ```bash
   pnpm dev
   ```

### Komutlar

| Komut            | Açıklama                                                            |
| ---------------- | ------------------------------------------------------------------- |
| `pnpm dev`       | Turbopack ile geliştirme sunucusu                                   |
| `pnpm build`     | Prodüksiyon derlemesi                                               |
| `pnpm start`     | Derlenmiş prodüksiyon sunucusu                                      |
| `pnpm typecheck` | TypeScript tip denetimi                                             |
| `pnpm test`      | Vitest birim testleri                                               |
| `pnpm test:e2e`  | Playwright ile blog, form, şarkı oylaması ve SEO uçtan uca testleri |
| `pnpm dj:bpm`    | Şarkı oylamasının BPM tablosunu CSV'lerden üretir                   |
| `pnpm lint`      | Biome ile lint + otomatik format (`--write`)                        |
| `pnpm lh`        | Lighthouse mobil & masaüstü raporlarını `reports/` altına üretir    |

## 📁 Proje Yapısı

```
.
├── docs/dj/                # Şarkı oylamasının kuralları (spec.md) ve tasarımı (design.md)
├── e2e/                    # Playwright testleri
├── public/                 # Statik dosyalar (görseller, videolar, manifest, sw.js)
├── reports/                # Lighthouse çıktıları (gitignore'lu)
├── scripts/                # Ortam değişkeni doğrulama ve BPM tablosu betikleri
└── src/
    ├── app/                # Sayfa rotaları, layoutlar, sitemap.ts, robots.ts, feed.xml, llms.txt
    ├── components/         # UI ve layout bileşenleri
    │   ├── dj/             # Şarkı oylaması sayfası
    │   └── blog/posts/     # Blog yazısı gövdeleri (yalnızca render, metadata içermez)
    ├── data/               # dj-bpm.json (şarkı tempoları)
    ├── email/              # React Email şablonu ve "use server" gönderim aksiyonu
    └── lib/                # Yardımcılar: site.ts (SITE_URL), schemas.ts (Zod), data.ts (blog metadata), dj/ (şarkı oylaması), utils.ts
```

### Blog Yazısı Ekleme

Yeni bir blog yazısı eklemek için:

1. `src/components/blog/posts/` altında yeni bir `.tsx` dosyası oluşturun ve yalnızca JSX gövdesini `export default` edin.
2. `src/lib/data.ts` içerisindeki `posts` dizisine metadata bilgisini (`title`, `slug`, `seo`, `Content` vb.) ekleyin.
3. Görselleri `public/images/blogs/` dizinine `.webp` formatında, içeriği anlatan bir adla ekleyin (`count-basie.webp`; `12.webp` değil) ve `imageAlt` yazın.

Yazının adresi yalnızca `slug`'dan türer (`/blog/<slug>`): canonical, sitemap, RSS, `llms.txt` ve JSON-LD aynı adresi kullanır, ayrıca yazılacak bir URL yoktur. `slug` küçük harf, rakam ve tireden oluşur (`ella-fitzgerald`); Türkçe karakter içermez. `pnpm test` her yazının şemaya uyduğunu, adreslerin benzersiz olduğunu ve görsellerin var olduğunu denetler.

> **Yayındaki bir adresi değiştirmeyin.** Bir `slug` ya da görsel adı mutlaka değişecekse eski adresi `next.config.ts` içindeki `RENAMED_POSTS` / `RENAMED_IMAGES` listesine ekleyin; kalıcı (308) yönlendirme oradan üretilir. Aksi halde arama sonuçları ve paylaşılmış bağlantılar 404'e düşer.

> Metadata'yı post bileşeninin içine yazmayın. Bu bileşenler `"use client"` olduğu için `export const metadata` Next.js tarafından yok sayılır; sayfa metadata'sı tek noktadan, `src/app/blog/[slug]/page.tsx` içindeki `generateMetadata` tarafından `data.ts`'ten üretilir. Yeni slug `generateStaticParams` üzerinden otomatik olarak statik derlenir.

### Şarkını Seç (`/calma-listesi-olustur`)

Ziyaretçiler birlikte bir Spotify çalma listesi oluşturur. Bir oylama başlatıldığında kaynak listenizden 80 şarkı çekilir ve 20 dörtlü gruba ayrılır; ziyaretçi grupları tek tek görür ve her grupta bir şarkı seçer (her seçim anında kaydedilir). Her grupta seçim yapılınca şarkıların aldığı oylar görünür. Oylamaları yalnızca siz açıp kapatırsınız: `/api/dj/admin` sayfasına `DJ_ADMIN_TOKEN` ile giriş yapın (anahtar adres çubuğuna yazılmaz; forma girilir ve oturum 12 saat açık kalır). **Oylamayı başlat** ile açılan oylama, **Oylamayı bitir**'e basana kadar (bir gün de, iki hafta da) açık kalır; bitirince her grubun kazananı grup sırasıyla hedef çalma listesine eklenir. Sayfadaki "Son eklenenler" kutusunu **Son eklenenleri sıfırla** ile boşaltabilirsiniz; çalma listesi değişmez. Kartlarda her şarkının BPM'i görünür.

1. [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)'da Premium hesabınızla bir uygulama oluşturun. **Web API**'yi seçin ve şu yönlendirme adreslerini ekleyin: `https://www.ankaralindyhop.org/api/dj/spotify/callback` ve `http://127.0.0.1:3000/api/dj/spotify/callback`.
2. `.env.example` içindeki DJ değişkenlerini (`SPOTIFY_*`, `DJ_ADMIN_TOKEN`) Vercel'e ve `.env` dosyanıza ekleyin.
3. Yayına aldıktan sonra `/api/dj/admin` sayfasına giriş yapıp **Spotify hesabını bağla** bağlantısını bir kez açın ve izin verin.

BPM tablosu (`src/data/dj-bpm.json`) chosic CSV dışa aktarımlarından üretilir: `pnpm dj:bpm "<chosic klasörü>"`. 100'ün altındaki swing tempoları ikiyle çarpılır; adında "blues" geçen dosyalardaki tempolar olduğu gibi kalır.

Spotify olmadan yerelde denemek için: PowerShell'de `$env:DJ_DEMO="1"; pnpm dev`. Bu modda örnek şarkılar kullanılır ve oylar bellekte tutulur. Ayrıntılar: [docs/dj/spec.md](docs/dj/spec.md).

## 📈 Yol Haritası

### Öncelik 1 — Mevcut mimarinin tamamlanması

- [x] **İletişim formuna rate limiting**: Upstash Ratelimit ile IP başına 10 dakikada 3 istek; Resend çağrısından önce ve fail-closed çalışır.
- [x] **Tip güvenli ortam değişkenleri**: `@t3-oss/env-nextjs` ile `RESEND_API_KEY`, `UPSTASH_REDIS_REST_URL` ve `UPSTASH_REDIS_REST_TOKEN` sunucu tarafında doğrulanır; eksik veya geçersiz değerler sessiz çalışma yerine hata verir.
- [x] **Test altyapısı**: Vitest ile şema, blog, içerik (`data.ts`), yönlendirme, yapısal veri, yardımcı fonksiyon, etkinlik ve RSS testleri; Playwright ile blog navigasyonu, iletişim formu doğrulaması ve SEO uç noktaları. İlk çalıştırmadan önce `pnpm exec playwright install chromium` çalıştırın.

### Öncelik 2 — Next.js 16 / React 19 yetenekleri

- [ ] **React Compiler**: Otomatik memoization. GSAP ağırlıklı bileşenlerde elle `useMemo`/`useCallback` ihtiyacını kaldırır.
- [ ] **`use cache` / Cache Components**: Next.js 16'nın yeni önbellek primitive'i. Blog listeleme ve etkinlik verileri için PPR ile birleştirilebilir.
- [ ] **Partial Prerendering (PPR)**: Statik kabuk + dinamik içerik; blog sayfalarında TTFB'yi daha da düşürür.
- [ ] **View Transitions**: React `ViewTransition` ile blog listesi → yazı geçişlerinde paylaşımlı eleman animasyonu (GSAP yükünü azaltır).
- [ ] **`next/image` blur placeholder + `priority`**: Hero ve blog kapak görsellerinde CLS'i sıfırlamak için.

### Öncelik 3 — İçerik ve topluluk

- [ ] **MDX'e geçiş (Velite veya `@next/mdx`)**: Blog gövdelerini TSX'ten ayırmak. Velite, Zod tabanlı content collection ile `data.ts`'in yerini alır ve tip güvenliğini korur.
- [ ] **Yorum sistemi — giscus**: GitHub Discussions tabanlı, backend ve veritabanı gerektirmez; tek kişilik bakım için en düşük maliyetli seçenek.
- [ ] **E-bülten — Resend Audiences**: Resend zaten kurulu; ayrı bir servis eklemeden abonelik listesi ve double opt-in.
- [ ] **Site içi arama — Pagefind**: Derleme sırasında üretilen statik indeks; sunucu maliyeti yok.
- [ ] **Çoklu dil (i18n) — next-intl**: App Router için fiili standart; Türkçe içerik İngilizce ile paralel yürür.

### Öncelik 4 — Ölçümleme ve uyum

- [ ] **Analitik sağlayıcısını çerezsiz servise taşıma (opsiyonel)**: Vercel Analytics artık çerez onayına tam bağlı (aşağıdaki "Tamamlandı" maddesine bakınız); uyum açığı kapanmıştır. İstenirse sunucu tarafı/çerezsiz bir servise (Plausible, Umami) geçiş bağımsız script yükünü de kaldırır.
- [ ] **Sentry veya Vercel Speed Insights**: İstemci tarafı hatalar şu an tamamen sessiz (`PWARegistration` içindeki boş `catch {}` dahil).
- [ ] **Service worker'ı Serwist'e taşıma**: `public/sw.js` elle yönetiliyor; her içerik değişiminde `CACHE_VERSION`'ı elle artırmak gerekiyor.
- [ ] **Erişilebilirlik denetimi**: axe-core ile otomatik a11y taraması (Biome'ın a11y kuralları zaten açık).

### SEO — kalan işler

- [x] **1200×630 Open Graph görseli**: `app/opengraph-image.tsx` içinde `ImageResponse` ile derleme sırasında üretilir; kare `og-image.png` yerine 1.91:1 görsel kullanılır. Manifest ekran görüntüsü bildirimi mobil (`narrow`) olarak düzeltildi.
- [ ] **`data.ts`'e güncel etkinlik eklemek**: Etkinlik modeli `endDate`, `performer`, `offers` ve `url` alanlarını destekler; yayına alınacak gerçek yaklaşan etkinlik tarihi, fiyat ve sanatçı bilgileri eklenecek.
- [x] **DanceEvent alanlarını zenginleştirmek**: `endDate`, `performer`, `offers` ve etkinlik URL'si varsa JSON-LD'a yazılır; Ankara saat dilimi UTC+3 olarak korunur.
- [x] **RSS/Atom akışı**: `app/feed.xml/route.ts` üzerinden blog yazıları RSS 2.0 olarak sunulur; her sayfanın metadata'sı alternatif olarak bağlar. `/rss`, `/rss.xml` ve `/feed` oraya yönlendirilir.
- [ ] **Google Search Console doğrulaması**: `metadata.verification` alanına site doğrulama token'ı ve sitemap gönderimi.
- [ ] **Hero video ağırlığı**: `public/videos/` altında 4 dosya toplam ~14 MB. `preload="none"` ve poster mevcut (iyi), ancak mobil ağda LCP'yi daha da düşürmek için sıkıştırma veya ilk kare için statik görsel düşünülebilir.

### Tamamlandı

- [x] **`useActionState` + `useFormStatus`**: `ContactForm` artık form sonucunu `useActionState` ile, gönderim sırasındaki pending durumunu ise form içindeki `SubmitButton` üzerinden `useFormStatus` ile yönetiyor. Elle pending state'i ve `finally` temizliği kaldırıldı; gönderim sırasında buton devre dışı bırakılıyor ve başarı/hata bildirimleri toast olarak gösteriliyor.
- [x] **Zod v4 ile şema doğrulama**: `sendEmail` server action'ı elle yazılmış `validateString` yerine `src/lib/schemas.ts` içindeki `contactFormSchema` ile doğrulanıyor ve Türkçe hata mesajı döndürüyor. `BlogMetadata` / `SerializableBlogMetadata` tipleri de aynı dosyadaki `blogPostSchema`'dan türetiliyor (`src/types/blog.ts` kaldırıldı), böylece `data.ts` blog metadata'sı derleme sırasında şemaya karşı doğrulanıyor. `data.ts` istemci bileşenleri tarafından da import edildiği için şema yalnızca sunucuda çalışır; istemci bundle'ına Zod sızmaz.
- [x] **PWA Desteği**: Manifest, service worker, çevrimdışı sayfa ve kurulum istemi.
- [x] **Tüm rotalarda self-referencing canonical** ve kanonik adresin `www` üzerinde birleştirilmesi.
- [x] **Sayfa başına tek `<h1>`**: Ana sayfa 8 adet `<h1>` üretiyordu, `/iletisim` hiç üretmiyordu, `/etkinlikler` 2 adet üretiyordu. Başlık hiyerarşisi tüm rotalarda düzeltildi.
- [x] **Yapılandırılmış veri sunucu HTML'ine taşındı**: Organization şeması `next/script` ile istemci tarafında enjekte ediliyordu ve JS çalıştırmayan tarayıcılar için görünmezdi; düz `<script>` ile değiştirildi.
- [x] **`DanceEvent` şeması**: `/etkinlikler` için, saatlik ISR (`revalidate = 3600`) ile yaklaşan/geçmiş ayrımı bayatlamadan.
- [x] **`WebSite`, `CollectionPage` + `ItemList`, `BreadcrumbList`** şemaları.
- [x] **Blog yazılarının SSG olarak önceden derlenmesi** (`generateStaticParams`).
- [x] **JSON-LD yapısal veride mutlak URL kullanımı** (Schema.org gereksinimi).
- [x] **Kararlı sitemap `lastmod`**: Statik sayfalar her derlemede `new Date()` yazdığı için tüm sitemap her deploy'da değişiyordu.
- [x] **404 sayfası başlığı**: `not-found.tsx` client component olduğu için metadata üretemiyor ve ana sayfa başlığını devralıyordu.
- [x] **LLM/ajan keşif dosyaları**: `llms.txt`, `ai-catalog.json`, `.well-known/webmcp.json`. `llms.txt` artık `app/llms.txt/route.ts` ile blog verisinden üretilir; yeni yazı bağlantısıyla birlikte kendiliğinden eklenir.
- [x] **Adres düzeni**: Görseller içeriğini anlatan adlar taşır (`frankie-manning.webp`), etiket bağlantıları `?tag=kadin-danscilar` biçimindedir, eski yazı ve görsel adresleri kalıcı olarak yönlendirilir (`next.config.ts`). Menü bağlantıları etiketten türetilmez, açıkça yazılır.
- [x] **Her sayfada `BreadcrumbList` ve RSS bağlantısı**: Sayfa düzeyindeki `alternates` kök ayarı ezdiği için RSS bağlantısı yalnızca ana sayfada kalıyordu; `pageAlternates` ikisini birlikte yazar. Yazı sayfalarında görünür bir sayfa yolu da vardır.
- [x] **İlgili yazılar gerçekten ilgili**: Her yazının altında aynı üç yazı yerine ortak etiket ve kategoriye göre seçilenler gösterilir (`getRelatedPosts`).
- [x] **Haftalık etkinlik saati**: Sunucu UTC'de çalıştığı için JSON-LD'daki başlangıç saati 3 saat kayıyordu; tarih artık Ankara saatine göre hesaplanır, etkinlik ücretsiz olarak işaretlenir.
- [x] **Çerez onayı gerçekten çalışıyor (KVKK/ePrivacy)**: Vercel Analytics artık `CookieConsentProvider` (React context) arkasına alındı; `<Analytics>` bileşeni **yalnızca** onay verildiğinde mount edilir, yani "Reddet" hiçbir script/cookie/ağ isteği bırakmaz (`beforeSend` ile ikinci bir savunma katmanı). Karar tek noktadan `src/lib/consent.ts` içindeki birinci-taraf `cookie_consent` çerezine (localStorage aynası ve eski `cookieConsent` değeriyle geri uyumlu) yazılır ve `storage`/özel event ile sekmeler arası senkronize edilir. Banner artık ayrıştırılmış tercih paneli içerir (Zorunlu her zaman açık, Analitik anahtarı), `Tümünü Reddet` / `Seçilenleri Kaydet` / `Tümünü Kabul Et` aksiyonları ve Footer'daki **Çerez Tercihleri** bağlantısıyla geri çekilebilir. `prefers-reduced-motion`, `Escape` ile kapatma, `role="switch"`/`aria` erişilebilirliği ve tıklamayı geçiren (`pointer-events-none`) non-modal yerleşim sağlandı; tüm bunlar root layout client'a taşınmadan, SSG korunarak yapıldı.

## 🤝 Katkıda Bulunma

Katkı vermek isterseniz lütfen bir Issue açın veya Pull Request gönderin. Topluluk kurallarımıza (`CODE_OF_CONDUCT.md`) uymayı unutmayın.

## 📄 Lisans

Kaynak kod ve siteye özgü yazılar [CC BY-NC 4.0](LICENSE) ile lisanslanmıştır. Fotoğraflar, videolar, logolar, fontlar ve üçüncü taraf içerikler bu lisansa dahil değildir; ayrıntılar [LICENSE](LICENSE) dosyasında.
