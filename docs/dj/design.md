# /dj: page design

The rules and backend are in [spec.md](./spec.md). This file covers what the visitor sees. The UI copy is in Turkish, like the rest of the site.

## Principles

- **The 5 songs come first.** A visitor should understand the page and vote within 5 seconds.
- **The explanation is 3 short lines** next to the songs, never a block of text.
- **Mobile first.** Most votes will come from phones at the venue.
- **The look matches the site**: the dark aurora background, an Almendra SC `h1`, `orange-300` accents and `bg-white/5` cards.

## Layout

### Desktop (≥ 1024 px): songs on the left, the explanation on the right

```
┌──────────────────────────────────────────────────┬────────────────────────┐
│  DJ Oylaması                                     │  Nasıl çalışır?        │
│  Tur #12 · 14 / 20 oy    20:00'e 3 sa 12 dk kaldı│  1  Bir şarkı seç.     │
│  ██████████████░░░░░░                            │  2  20 oy dolunca      │
│                                                  │     kazanan listeye    │
│  ┌────────────────────────────────────────────┐  │     eklenir.           │
│  │ [▣] Savoy                          [▶]     │  │  3  20:00'de oylama    │
│  │     Lucky Millinder · 3:00                 │  │     biter, lider       │
│  │ [            Oy ver             ]          │  │     eklenir.           │
│  └────────────────────────────────────────────┘  │  ▶ ile 30 sn dinle.    │
│  … 4 more cards                                  │                        │
│                                                  │  Son eklenenler        │
│                                                  │  #11 Whoa Babe         │
│                                                  │  [Spotify'da aç ↗]     │
└──────────────────────────────────────────────────┴────────────────────────┘
          main column, about 2/3                      aside, 1/3, sticky
```

### Mobile (< 1024 px): one column

```
┌──────────────────────────────┐
│ DJ Oylaması                  │
│ Tur #12 · 14/20 oy           │
│ ██████████████░░░░░░         │
├──────────────────────────────┤
│ Seç → 20 oy → listeye.       │
│ 20:00'de lider eklenir.  (?) │  ← (?) opens the 3 steps
├──────────────────────────────┤
│ [▣] Savoy              [▶]   │
│     Lucky Millinder · 3:00   │
│ [         Oy ver          ]  │
├──────────────────────────────┤
│ … 4 more cards               │
├──────────────────────────────┤
│ Son eklenenler               │
│ [Spotify'da aç ↗]            │
└──────────────────────────────┘
```

The side margin is 16 px, with no sideways scrolling. Long names are cut off with … instead of widening the page. Buttons are at least 44 px tall.

## The song card

| Part        | Content                                                                                                                       |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Cover `[▣]` | 56 px album image from Spotify; a gray music icon when there is none                                                          |
| Title       | Bold, at most 2 lines                                                                                                         |
| Meta        | Artist · duration                                                                                                             |
| `[▶]`       | Opens Spotify's compact player under the card. One at a time, loaded only on this tap. Hidden for songs without a Spotify ID. |
| `Oy ver`    | `orange-300` button with dark text                                                                                            |

**After you vote**, every card shows a result bar and its count. Your pick gets an orange border and "✓ Senin oyun".

## The explanation (exact copy)

**Nasıl çalışır?**

1. Bir şarkı seç. Her turda 1 oyun var.
2. 20 oy dolunca en çok oy alan şarkı listeye eklenir, yeni tur başlar.
3. Her gün 20:00'de oylama biter; o anki lider listeye eklenir.

Under the list, in small text: _▶ ile 30 sn dinle. Spotify oynatıcısı yalnızca basınca yüklenir._

## States

| State            | What the visitor sees                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------ |
| Open, not voted  | The cards with `Oy ver` buttons, and "Oy verince sonuçları görürsün." above them                       |
| Voted            | The result bars, with the buttons gone                                                                 |
| Round reached 20 | Toast: "Kazanan: Savoy. Listeye eklendi." The next round's songs replace the old ones.                 |
| After 20:00      | "Bugünkü oylama bitti. Yarın 00:00'da yeniden açılıyor."                                               |
| Not set up yet   | "DJ oylaması yakında."                                                                                 |
| Errors           | Toasts: "Bu tur kapandı. Yeni tura göz at!", "Çok hızlı! Biraz bekle.", "Bir sorun oldu, tekrar dene." |
| Loading          | 5 gray placeholder cards                                                                               |

## Behavior

- The page checks for updates every 10 seconds while its tab is visible.
- A vote shows at once and reverts if the server says no.
- Animations stop under `prefers-reduced-motion`.
- The progress bar has `role="progressbar"`, and a successful vote is announced to screen readers.
