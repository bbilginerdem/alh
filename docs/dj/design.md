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
│  Şarkını Seç                                     │  Nasıl çalışır?        │
│  Tur #12 · 14 oy   Oylama 20:00'de biter · 3 sa  │  1  Bir şarkı seç.     │
│                                                  │  2  20:00'de en çok    │
│                                                  │     oy alan listeye    │
│  ┌────────────────────────────────────────────┐  │     eklenir.           │
│  │ [▣] Savoy                          [▶]     │  │  3  00:00'da 5 yeni    │
│  │     188 BPM  Lucky Millinder · 3:00        │  │     şarkı gelir.       │
│  │ [            Oy ver             ]          │  │                        │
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
│ Şarkını Seç                  │
│ Tur #12 · 14 oy              │
│ Oylama 20:00'de biter · 3 sa │
├──────────────────────────────┤
│ Bir şarkı seç. 20:00'de en   │
│ çok oy alan eklenir.     (?) │  ← (?) opens the 3 steps
├──────────────────────────────┤
│ [▣] Savoy              [▶]   │
│     188 BPM Lucky Millinder  │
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
| Meta        | BPM badge (when known) · artist · duration. The badge stays visible when a long artist name is cut off.                       |
| `[▶]`       | Opens Spotify's compact player under the card. One at a time, loaded only on this tap. Hidden for songs without a Spotify ID. |
| `Oy ver`    | `orange-300` button with dark text                                                                                            |

**After you vote**, every card shows a result bar and its count. Your pick gets an orange border and "✓ Senin oyun".

## The explanation (exact copy)

**Nasıl çalışır?**

1. Bir şarkı seç. Her turda 1 oyun var.
2. Her gün 20:00'de oylama biter; en çok oy alan şarkı listeye eklenir.
3. Gece 00:00'da 5 yeni şarkıyla yeni tur başlar.

Under the list, in small text: _▶ ile 30 sn dinle. Spotify oynatıcısı yalnızca basınca yüklenir._

## States

| State                           | What the visitor sees                                                                      |
| ------------------------------- | ------------------------------------------------------------------------------------------ |
| Open, not voted                 | The cards with `Oy ver` buttons, and "Oy verince sonuçları görürsün." above them           |
| Voted                           | The result bars, with the buttons gone                                                     |
| 20:00 passes with the page open | Toast: "Kazanan: Savoy. Listeye eklendi." Then the after-20:00 message.                    |
| After 20:00                     | "Bugünkü oylama bitti. Yarın 00:00'da yeniden açılıyor."                                   |
| Not set up yet                  | "Oylama yakında açılıyor."                                                                 |
| Errors                          | Toasts: "Bugünkü oylama bitti.", "Çok hızlı! Biraz bekle.", "Bir sorun oldu, tekrar dene." |
| Loading                         | 5 gray placeholder cards                                                                   |

## Behavior

- The page checks for updates every 10 seconds while its tab is visible.
- A vote shows at once and reverts if the server says no.
- Animations stop under `prefers-reduced-motion`.
- A successful vote is announced to screen readers.
