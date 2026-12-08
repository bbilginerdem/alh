# /dj: page design

The rules and backend are in [spec.md](./spec.md). This file covers what the visitor sees. The UI copy is in Turkish, like the rest of the site.

## Principles

- **One group at a time.** Four songs on screen, one pick, then the next group slides in. Twenty quick decisions instead of one long list.
- **The explanation is 3 short lines** next to the songs, never a block of text.
- **Mobile first.** Most visitors will be on their phones.
- **The look matches the site**: the dark aurora background, an Almendra SC `h1`, `orange-300` accents. Cards are black glass (`bg-zinc-950/60` with a blur) with a thin border that turns orange on hover and on the pick.

## Layout

### Desktop (≥ 1024 px): the group on the left, the explanation on the right

```
┌──────────────────────────────────────────────────┬────────────────────────┐
│  Şarkını Seç                                     │  Nasıl çalışır?        │
│  Ziyaretçilerin oylarıyla büyüyen bir … deneyi.  │  1  20 grup, her       │
│  Tur #12 · 140 oy    Oylama açık · başl. 3 Aralık│     grupta 4 şarkıdan  │
│  Grup 7 / 20                      14 grup kaldı  │     birini seç.        │
│  ██████░░░░░░░░░░░░░░                            │  2  Tur bitince her    │
│  4 şarkıdan birini seç.            [Spotify]     │     grubun kazananı    │
│  ┌────────────────────────────────────────────┐  │     listeye eklenir.   │
│  │ [▣] Savoy                     (Seç)   [▶]  │  │  3  Birlikte bir       │
│  │     188 BPM  Lucky Millinder · 3:00        │  │     liste kuruyoruz.   │
│  │     SPOTIFY'DA DİNLE ↗                     │  │                        │
│  └────────────────────────────────────────────┘  │  Son eklenenler        │
│  … 3 more cards                                  │  TUR #11               │
│                                                  │  Whoa Babe …           │
│                                                  │  (Spotify'da aç ↗)     │
└──────────────────────────────────────────────────┴────────────────────────┘
          main column, about 2/3                      aside, 1/3, sticky
```

### Mobile (< 1024 px): one column

```
┌──────────────────────────────┐
│ Şarkını Seç                  │
│ Tur #12 · 140 oy             │
│ Oylama açık · başl. 3 Aralık │
├──────────────────────────────┤
│ 20 grupta 4 şarkıdan birini  │
│ seç. Tur bitince her grubun  │
│ kazananı listeye eklenir.(?) │  ← (?) opens the 3 steps
├──────────────────────────────┤
│ Grup 7 / 20   14 grup kaldı  │
│ ██████░░░░░░░░░░░░░░         │
│ [▣] Savoy        (Seç)  [▶]  │
│     188 BPM Lucky Millinder  │
│ … 3 more cards               │
├──────────────────────────────┤
│ Son eklenenler               │
└──────────────────────────────┘
```

The side margin is 16 px, with no sideways scrolling. Long names are cut off with … instead of widening the page (the group list uses `grid-cols-1` so its column can shrink).

## The song card

| Part        | Content                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Card body   | One button that lies under the whole top of the card: tapping anywhere on the cover, title, meta or "Seç" picks the song. Only ▶ and the Spotify link sit above it                                                                                                                                                                                                                                                                           |
| Cover `[▣]` | 56 px album image from Spotify, unaltered, 4 px corners; a gray music icon when there is none                                                                                                                                                                                                                                                                                                                                                |
| Meta        | BPM badge (when known) · artist · duration                                                                                                                                                                                                                                                                                                                                                                                                   |
| `(Seç)`     | Small pill: black with an orange border; it fills orange on hover. After the pick it reads "✓ Seçtin". On phones it sits bottom right, next to the Spotify link, so the title gets the full width                                                                                                                                                                                                                                            |
| `[▶]`       | One tap: loads Spotify's compact player under the card and starts the song. The button shows a spinner while loading, an orange stop square while playing, and ✕ otherwise; pressing it again closes the player. Everyone hears 30 seconds: past 0:30 the page pauses it and shows "30 saniyelik önizleme bitti."; playing again starts over. If the browser won't start sound from the page: "Başlamadıysa oynatıcıdaki ▶ düğmesine dokun." |
| Footer      | "SPOTIFY'DA DİNLE ↗" link to the track                                                                                                                                                                                                                                                                                                                                                                                                       |

If an ad or tracker blocker stops Spotify (Privacy Badger does by default), the blocker's own "allow" box shows where the player goes, with _Tarayıcındaki bir eklenti Spotify oynatıcısını engelliyor. Spotify'a izin verirsen önizleme açılır._ Allowing Spotify opens the 30-second player. With no allow box, the card says _Önizleme açılamadı. Bir reklam ya da izleyici engelleyici Spotify'ı engelliyor olabilir._

## After a pick

1. The picked card gets an orange border, a soft orange glow and "✓ Seçtin"; the others dim. Nothing else is shown and nothing needs pressing.
2. After 0.18 s the group slides out to the left (0.26 s) and the next group's cards rise in one after another (60 ms apart): under half a second from tap to next group. The pick is saved in the background; if saving fails, the group comes back with "Seçimin kaydedilemedi, tekrar dene."
3. If the next group's top has scrolled out of view it is scrolled back, and keyboard focus moves to its first song.
4. After the last group a summary lists every group: the visitor's pick and who leads it right now ("Senin seçimin önde ✓" or "Önde: …"), with **Arkadaşlarınla paylaş** (the phone's share sheet, or the link copied) and **Çalma listesini aç**.

`prefers-reduced-motion` turns all of this movement off.

## The explanation (exact copy)

**Nasıl çalışır?**

1. Her turda 20 grup var: her grupta 4 şarkıdan birini seç.
2. Tur bitince her grubun kazananı listeye eklenir.
3. Kazanan şarkılarla birlikte bir çalma listesi oluşturuyoruz.

Under the list, in small text: _▶ ile her şarkının 30 saniyelik önizlemesini dinle. Spotify oynatıcısı yalnızca basınca yüklenir._

Under the cards: _Seçim yaparak koşulları kabul etmiş olursun._ (links to the terms at the bottom of the page; their content is in spec.md).

## States

| State                             | What the visitor sees                                                                     |
| --------------------------------- | ----------------------------------------------------------------------------------------- |
| Choosing                          | "Grup n / 20", "m grup kaldı", the progress bar, "4 şarkıdan birini seç." and the 4 cards |
| Just picked                       | The picked card lit for a moment, then the next group                                     |
| All groups done                   | The summary: "Bitti! 20 seçimin kaydedildi." and every group's pick and leader            |
| The round ends with the page open | Toast: "Tur #12 bitti: 18 şarkı listeye eklendi." Then the no-round message               |
| No round running                  | "Şu an açık oylama yok. Yeni tur açılınca burada görünecek."                              |
| Not set up yet                    | "Oylama yakında açılıyor."                                                                |
| Errors                            | Toasts: "Bu oylama bitti.", "Çok hızlı! Biraz bekle.", "Bir sorun oldu, tekrar dene."     |
| Loading                           | 4 gray placeholder cards                                                                  |

## Behavior

- The page checks for updates every 10 seconds while its tab is visible; the group on screen isn't interrupted.
- A pick shows at once and reverts if the server says no.
- Picks and the visitor's order are remembered in the browser, so a reload continues where they left off.
- A saved pick is announced to screen readers; the progress bar has `role="progressbar"`.
