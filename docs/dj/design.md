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
│  Grup 7 / 20                          6 seçim    │     birini seç.        │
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
│ Grup 7 / 20        6 seçim   │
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

| Part        | Content                                                                                                                                                                                             |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Card body   | One button: tapping anywhere on the cover, title or meta picks the song                                                                                                                             |
| Cover `[▣]` | 56 px album image from Spotify, unaltered, 4 px corners; a gray music icon when there is none                                                                                                       |
| Meta        | BPM badge (when known) · artist · duration                                                                                                                                                          |
| `(Seç)`     | Small pill: black with an orange border; it fills orange on hover. After the pick it reads "✓ Seçtin"                                                                                               |
| `[▶]`       | Opens Spotify's compact player under the card, loaded only on this tap. Everyone hears 30 seconds: past 0:30 the page pauses it and shows "30 saniyelik önizleme bitti."; playing again starts over |
| Footer      | "SPOTIFY'DA DİNLE ↗" link to the track, and the vote count once results show                                                                                                                        |

If an ad or tracker blocker stops Spotify (Privacy Badger does by default), the blocker's own "allow" box shows where the player goes, with _Tarayıcındaki bir eklenti Spotify oynatıcısını engelliyor. Spotify'a izin verirsen önizleme açılır._ Allowing Spotify opens the 30-second player. With no allow box, the card says _Önizleme açılamadı. Bir reklam ya da izleyici engelleyici Spotify'ı engelliyor olabilir._

## After a pick

1. The picked card gets an orange border and a soft orange glow; the others dim.
2. Each card shows its vote count, and a result bar grows from the left.
3. After about 1.4 seconds the group slides out to the left and the next group's cards rise in one after another (70 ms apart). "Sonraki grup →" skips the wait.
4. After the last group a summary lists every group: the visitor's pick and who leads it right now ("Senin seçimin önde ✓" or "Önde: …").

`prefers-reduced-motion` turns all of this movement off.

## The explanation (exact copy)

**Nasıl çalışır?**

1. Her turda 20 grup var: her grupta 4 şarkıdan birini seç.
2. Tur bitince her grubun kazananı listeye eklenir.
3. Kazanan şarkılarla birlikte bir çalma listesi oluşturuyoruz.

Under the list, in small text: _▶ ile her şarkının 30 saniyelik önizlemesini dinle. Oynatıcı yalnızca basınca yüklenir._

## States

| State                             | What the visitor sees                                                                 |
| --------------------------------- | ------------------------------------------------------------------------------------- |
| Choosing                          | "Grup n / 20", the progress bar, "4 şarkıdan birini seç." and the 4 cards             |
| Just picked                       | "Seçimin kaydedildi.", results on the cards, then the next group                      |
| All groups done                   | The summary: "Bitti! 20 seçimin kaydedildi." and every group's pick and leader        |
| The round ends with the page open | Toast: "Tur #12 bitti: 18 şarkı listeye eklendi." Then the no-round message           |
| No round running                  | "Şu an açık oylama yok. Yeni tur açılınca burada görünecek."                          |
| Not set up yet                    | "Oylama yakında açılıyor."                                                            |
| Errors                            | Toasts: "Bu oylama bitti.", "Çok hızlı! Biraz bekle.", "Bir sorun oldu, tekrar dene." |
| Loading                           | 4 gray placeholder cards                                                              |

## Behavior

- The page checks for updates every 10 seconds while its tab is visible; the group on screen isn't interrupted.
- A pick shows at once and reverts if the server says no.
- Picks and the visitor's order are remembered in the browser, so a reload continues where they left off.
- A saved pick is announced to screen readers; the progress bar has `role="progressbar"`.
