# /calma-listesi-olustur: page design

The rules and backend are in [spec.md](./spec.md). This file covers what the visitor sees. The UI copy is in Turkish, like the rest of the site.

## Principles

- **One group at a time.** Four songs on screen, one pick, their votes, then the next group slides in. Twenty quick decisions instead of one long list.
- **The explanation is 3 short lines** next to the songs, never a block of text.
- **Mobile first.** Most visitors will be on their phones.
- **The look matches the site**: the dark aurora background, an Almendra SC `h1`, `orange-300` accents. Cards are black glass (`bg-zinc-950/60` with a blur) with a thin border that turns orange on hover and on the pick.
- **A record is the page's motif** (`Vinyl`, drawn with gradients, no image): large in the header, at rest on a turntable when there is nothing to vote on, and playing in "Şarkı öner". The page is never just a line of text on a black screen.

## Layout

### Desktop (≥ 1024 px): the header across the top, the group on the left, the rest on the right

```
┌───────────────────────────────────────────────────────────────────────────┐
│  ANKARA LINDY HOP · DENEY                                    ╭────────╮   │
│  Şarkını Seç                                                 │ record │╲  │
│  Ziyaretçilerin oylarıyla büyüyen bir çalma listesi deneyi.  │  ALH   │ ╲ │
│  (● Oylama açık · 140 oy)   ♪ Müzik çalmıyor mu?             ╰────────╯   │
├──────────────────────────────────────────────────┬────────────────────────┤
│  Grup 7 / 20                      14 grup kaldı  │  Nasıl çalışır?        │
│  ██████░░░░░░░░░░░░░░                            │  1  ▶ ile şarkıları …  │
│  4 şarkıdan birini seç.            [Spotify]     │  2  4 şarkıdan birini… │
│  ┌────────────────────────────────────────────┐  │  3  En çok oy alanlar… │
│  │ [▣] Savoy                     (Seç)   [▶]  │  ├────────────────────────┤
│  │     188 BPM  Lucky Millinder · 3:00        │  │  Son eklenenler        │
│  │     SPOTIFY'DA DİNLE ↗                     │  │  1 Whoa Babe …         │
│  └────────────────────────────────────────────┘  │  (Spotify'da aç ↗)     │
│  … 3 more cards                                  ├────────────────────────┤
│                                                  │  Şarkı öner            │
│                                                  │  [sleeve ◐      ╲]     │
│                                                  │  Şarkı adı  [_______]  │
│                                                  │  Sanatçı    [_______]  │
│                                                  │  (      Öner       )   │
├──────────────────────────────────────────────────┴────────────────────────┤
│  Koşullar ve gizlilik: six small cards, three to a row                    │
└───────────────────────────────────────────────────────────────────────────┘
          main column, about 2/3                      aside, 1/3
```

The header's record turns slowly, with the tonearm on it, while voting is open; with no round it is still and the arm is parked.

### Mobile (< 1024 px): one column

```
┌──────────────────────────────┐
│ ANKARA LINDY HOP · DENEY  ◔  │  ← a corner of the record
│ Şarkını Seç                  │
│ (● Oylama açık · 140 oy)     │
├──────────────────────────────┤
│ Şarkılardan birini seç,      │
│ oyları gör. En çok oy        │
│ alanlar … eklenir.       (?) │  ← (?) opens the 3 steps
├──────────────────────────────┤
│ Grup 7 / 20   14 grup kaldı  │
│ ██████░░░░░░░░░░░░░░         │
│ [▣] Savoy        (Seç)  [▶]  │
│     188 BPM Lucky Millinder  │
│ … 3 more cards               │
├──────────────────────────────┤
│ Son eklenenler               │
├──────────────────────────────┤
│ Şarkı öner                   │
├──────────────────────────────┤
│ Koşullar ve gizlilik         │
└──────────────────────────────┘
```

The side margin is 16 px, with no sideways scrolling. Long names are cut off with … instead of widening the page (the group list uses `grid-cols-1` so its column can shrink).

## The song card

| Part        | Content                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Card body   | One button that lies under the whole top of the card: tapping anywhere on the cover, title, meta or "Seç" picks the song. Only ▶ and the Spotify link sit above it                                                                                                                                                                                                                                                                           |
| Cover `[▣]` | 56 px album image from Spotify, unaltered, 4 px corners; a gray music icon when there is none                                                                                                                                                                                                                                                                                                                                                |
| Meta        | BPM badge (when known) · artist · duration                                                                                                                                                                                                                                                                                                                                                                                                   |
| `(Seç)`     | Small pill: black with an orange border; it fills orange on hover. After the pick every card's pill shows that song's votes ("5 oy"; the picked one "✓ Seçtin · 5 oy"). On phones it sits bottom right, next to the Spotify link, so the title gets the full width                                                                                                                                                                           |
| `[▶]`       | One tap: loads Spotify's compact player under the card and starts the song. The button shows a spinner while loading, an orange stop square while playing, and ✕ otherwise; pressing it again closes the player. Everyone hears 30 seconds: past 0:30 the page pauses it and shows "30 saniyelik önizleme bitti."; playing again starts over. If the browser won't start sound from the page: "Başlamadıysa oynatıcıdaki ▶ düğmesine dokun." |
| Footer      | "SPOTIFY'DA DİNLE ↗" link to the track                                                                                                                                                                                                                                                                                                                                                                                                       |

If an ad or tracker blocker stops Spotify (Privacy Badger does by default), the blocker's own "allow" box shows where the player goes, with _Tarayıcındaki bir eklenti Spotify oynatıcısını engelliyor. Spotify'a izin verirsen önizleme açılır._ Allowing Spotify opens the 30-second player. With no allow box, the card says _Önizleme açılamadı. Bir reklam ya da izleyici engelleyici Spotify'ı engelliyor olabilir._

**Müzik çalmıyor mu?** (small, opposite "Oylama açık · 140 oy"; hidden for demo songs) is for visitors who missed that box: it tries Spotify again. If it loads, a toast says _Müzik hazır: ▶ ile dinleyebilirsin._ If it's blocked, the box shows again under the line, and closes once Spotify is allowed. With no box, it says how to allow Spotify in the blocker. A second press closes it.

## After a pick

1. The picked card gets an orange border and a soft orange glow, and every card shows its song's votes: the number climbs from 0 over 1.5 s (slow start, slow finish) while a bar fills the card behind its content to that song's share of the group's votes. The leader's bar is orange, the others white; when the count ends the leader's pill grows slightly and glows. Votes are never shown before the pick. Nothing needs pressing. The count includes the visitor's pick and follows the server's answer.
2. The result stays for 1.1 s, then the group slides out to the left (0.26 s) and the next group's cards rise in one after another (60 ms apart): just under 3 s from tap to next group. The pick is saved in the background; if saving fails, the group becomes pickable again at once, with "Seçimin kaydedilemedi, tekrar dene."
3. If the next group's top has scrolled out of view it is scrolled back, and keyboard focus moves to its first song.
4. After the last group a summary lists every group: the visitor's pick and who leads it right now ("Senin seçimin önde ✓" or "Önde: …"), with **Arkadaşlarınla paylaş** (the phone's share sheet, or the link copied) and **Çalma listesini aç**.

`prefers-reduced-motion` turns all of this movement off: the votes appear at once and stay just as long.

## Şarkı öner

Under "Son eklenenler". Two fields (**Şarkı adı**, **Sanatçı ya da orkestra**) and **Öner**, below a small turntable that is decoration only (`aria-hidden`; everything it shows is also said in words).

_Havuzda görmek istediğin bir şarkı mı var? Adını yaz, sonraki oylamalara eklenebilir._

1. **Typing**: an orange record sleeve ("ALH PLAK") carries the title and artist as they are typed, and the record peeking out of it starts to turn.
2. **Öner**: the record slides out, spins fast, the tonearm swings onto it, notes drift up and four level bars bounce; the button reads "Plağa basılıyor…". This lasts at least 1.2 s, however fast the server answers.
3. **Saved**: the record goes back into the sleeve and a stamp comes down on it, **ÖNERİLDİ** (**ZATEN VAR** if this network had already suggested it). After 1.3 s the sleeve drops out of the turntable and lands in **Senin önerilerin**, the visitor's own list under the form (newest first, 8 kept on the device), where its row flashes orange. A new empty sleeve slides in.
4. **Not saved**: the record is scratched back and forth and the reason shows in red; what was typed stays.

Messages: "Önerin alındı, teşekkürler!" (with "Bu şarkıyı n kişi daha önermiş." when others asked too), "Bu şarkı zaten önerilmiş; önerin kayıtlı.", "Önerin kaydedilemedi, tekrar dene.", "Öneri kutusu şu an dolu. Daha sonra tekrar dene.", "Öneri kutusu bugünlük doldu. Yarın tekrar dene." At the visitor's own daily limit ("Bugünlük öneri hakkın doldu. Yarın yine bekleriz.") or when the box has just been closed ("Öneriler şu an kapalı.") the form is put away. Text that isn't a plain name is refused under the field before anything is sent: "Bağlantı ya da e-posta yazılamaz; yalnızca adını yaz.", "Yalnızca harf, rakam ve yaygın noktalama işaretleri kullanılabilir.", "Şarkı adı 2–80 karakter olmalı.", "Bu bir şarkı adına benzemiyor."

Under the button, in small text: _Önerin sayfada yayımlanmaz; yalnızca listeyi hazırlayan görür. Bağlantı yazılamaz._

When the owner has turned suggestions off (or voting isn't set up), the box isn't on the page at all. `prefers-reduced-motion` turns the movement off; the stamp and the list still appear.

## The explanation (exact copy)

**Nasıl çalışır?**

1. ▶ ile şarkıları dinle: her birinin 30 saniyelik önizlemesi var.
2. 4 şarkıdan birini seç. Her şarkının kaç oy aldığını görürsün, sonra sıradaki grup gelir.
3. 20 grubun her birinde en çok oy alan şarkı, oylama bitince çalma listesine eklenir.

Under the list, in small text: _Seçimin hemen kaydedilir ve değiştirilemez. Spotify oynatıcısı yalnızca sen isteyince yüklenir._

On phones, one line with the steps behind (?): _Şarkılardan birini seç, oyları gör. En çok oy alanlar çalma listesine eklenir._

Under the cards: _Seçim yaparak koşulları kabul etmiş olursun._ (links to the terms at the bottom of the page; their content is in spec.md).

## States

| State                             | What the visitor sees                                                                                                                                                                                                                                    |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Choosing                          | "Grup n / 20", "m grup kaldı", the progress bar, "4 şarkıdan birini seç." and the 4 cards                                                                                                                                                                |
| Just picked                       | Every song's votes climb, then the next group                                                                                                                                                                                                            |
| All groups done                   | The summary: "Bitti! 20 seçimin kaydedildi." and every group's pick and leader                                                                                                                                                                           |
| The round ends with the page open | Toast: "Oylama bitti: 18 şarkı listeye eklendi." Then the no-round message                                                                                                                                                                               |
| No round running                  | A turntable at rest, "Şu an açık oylama yok. Yenisi açılınca burada görünecek.", then **Bu arada bir şarkı öner** (jumps to the box, when it is open) and **Çalma listesini aç**                                                                         |
| Not set up yet                    | The turntable and "Oylama yakında açılıyor."                                                                                                                                                                                                             |
| Errors                            | Toasts: "Bu oylama bitti.", "Çok hızlı! Biraz bekleyip tekrar seç.", "Seçimin kaydedilemedi, tekrar dene.", "Bu ağdan bu grupta çok fazla seçim yapıldı; bu seçimin sayılmadı." If the page can't load the round: "Bir sorun oldu." with **Tekrar dene** |
| Loading                           | 4 gray placeholder cards                                                                                                                                                                                                                                 |

## Behavior

- The page checks for updates every 20 seconds while its tab is visible (every 60 on the summary or with no round open); the group on screen isn't interrupted.
- A pick shows at once and reverts if the server says no.
- Picks and the visitor's order are remembered in the browser, so a reload continues where they left off.
- A saved pick is announced to screen readers; the progress bar has `role="progressbar"`.

## The owner page (/api/dj/admin)

A plain page for one person: no animation, light or dark with the device, one column of cards, buttons at least 44 px tall. Top bar: the title, **Sayfayı aç ↗** and **Çıkış yap**. What an action did shows in a bar under it (green, amber or red edge).

- **Oylama**: a badge (Açık / Kapalı); while open, three figures (votes, groups with votes, start time), **Oylamayı bitir**, and every group in its own box with the leader in bold.
- **Şarkı önerileri**: a badge (Açık / Kapalı); each suggestion with its artist and time, how many networks asked ("3 kez"), **Spotify'da ara ↗** and **Sil**; then **Önerileri sıfırla** and **Önerileri kapat / aç**.
- **Son eklenenler**: the list the page shows, and **Son eklenenleri sıfırla**.
- **Spotify**: the connected account and both playlists.

Buttons that delete or end something are outlined in red and ask first.
