# /dj: page design

The rules and backend are in [spec.md](./spec.md). This file covers what the visitor sees. The UI copy is in Turkish, like the rest of the site.

## Principles

- **The 5 songs come first.** A visitor should understand the page and vote within 5 seconds.
- **The explanation is 3 short lines** next to the songs, never a block of text.
- **Mobile first.** Most votes will come from phones at the venue.
- **The look matches the site**: `CustomBlackLayout` (the dark aurora background), an Almendra SC `h1`, `orange-300` accents and `bg-white/5` cards, as on `/gonullu-ol`.

## Layout

### Desktop (≥ 1024 px): songs on the left, the explanation on the right

```
┌──────────────────────────────────────────────────┬────────────────────────┐
│  DJ Oylaması                                     │  Nasıl çalışır?        │
│  Tur #12 · 14 / 20 oy  ██████████████░░░░░░      │  1  Bir şarkı seç.     │
│  Oylama 20:00'de kapanır · 3 sa 12 dk kaldı      │  2  20 oy dolunca      │
│                                                  │     kazanan listeye    │
│  ┌────────────────────────────────────────────┐  │     eklenir.           │
│  │ [▣] Savoy                          [▶]     │  │  3  20:00'de oylama    │
│  │     Lucky Millinder · 188 BPM · 3:00       │  │     biter, lider       │
│  │     [        Oy ver        ]               │  │     eklenir.           │
│  └────────────────────────────────────────────┘  │                        │
│  ┌────────────────────────────────────────────┐  │  ▶ ile 30 sn dinle.    │
│  │ [▣] Flying Home                    [▶]     │  │                        │
│  │     Teddy Wilson · 196 BPM · 4:47          │  │  ── Son eklenenler ──  │
│  │     [        Oy ver        ]               │  │  #11 Whoa Babe         │
│  └────────────────────────────────────────────┘  │  #10 Capitol Idea      │
│  … 3 more cards                                  │  #9  Lady Be Good      │
│                                                  │                        │
│                                                  │  [Spotify'da aç ↗]     │
└──────────────────────────────────────────────────┴────────────────────────┘
          main column, about 2/3                      aside, 1/3, sticky
```

### Mobile (< 1024 px): one column, with the explanation above the songs

```
┌──────────────────────────────┐
│ DJ Oylaması                  │
│ Tur #12 · 14/20 oy           │
│ ██████████████░░░░░░         │
│ 20:00'e 3 sa 12 dk           │
├──────────────────────────────┤
│ Seç → 20 oy → listeye.       │
│ 20:00'de lider eklenir.  (?) │  ← (?) opens the 3 steps
├──────────────────────────────┤
│ [▣] Savoy              [▶]   │
│     Lucky Millinder          │
│     188 BPM · 3:00           │
│ [         Oy ver          ]  │
├──────────────────────────────┤
│ … 4 more cards               │
├──────────────────────────────┤
│ Son eklenenler               │
│ #11 Whoa Babe · #10 …        │
│ [Spotify'da aç ↗]            │
└──────────────────────────────┘
```

The whole width is used, with a 16 px side margin and no sideways scrolling. Buttons are at least 44 px tall and span the full card width.

## The song card

| Part | Content |
| --- | --- |
| Cover `[▣]` | 56 px album image from Spotify, with a gray music icon when there is none |
| Title | Bold, at most 2 lines, then cut off with … |
| Meta | Artist · real BPM · duration. A listed BPM under 100 is doubled (half-time). |
| `[▶]` Dinle | Opens a compact Spotify player (80 px tall) under the card. Only one player is open at a time. The player isn't loaded until this tap. |
| `Oy ver` | `orange-300` button with dark text |

**After you vote**, the button area becomes a result bar on every card:

```
│ [▣] Savoy                          [▶]     │
│     Lucky Millinder · 188 BPM · 3:00       │
│     ████████░░░░░░░░  6 oy   ✓ Senin oyun   │
```

Your pick gets an `orange-300` border and "✓ Senin oyun". The other cards show only their bar and count.

## The explanation (exact copy)

**Nasıl çalışır?**
1. Bir şarkı seç. Her turda 1 oyun var.
2. 20 oy dolunca en çok oy alan şarkı listeye eklenir, yeni tur başlar.
3. Her gün 20:00'de oylama biter; o anki lider listeye eklenir.

Under the list, in small text: *▶ ile 30 sn dinle. Spotify oynatıcısı yalnızca basınca yüklenir.*

## States

| State | What the visitor sees |
| --- | --- |
| Open, not voted | The cards with `Oy ver` buttons. The counts are hidden, and in their place a line says "Oy verince sonuçları görürsün." |
| Voted | The result bars, with the buttons gone. |
| Round reached 20 | Toast: "🎉 Kazanan: Savoy, listeye eklendi". The new round's cards fade in, and "Tur #13" replaces "Tur #12". |
| After 20:00 | The cards are replaced by "Bugünkü oylama bitti. Yarın 00:00'da yeniden açılıyor." plus today's winners. |
| Not set up yet | "DJ oylaması yakında." The page doesn't break. |
| Error, or 429 (rate limited) | Toast: "Bir sorun oldu, tekrar dene." or "Çok hızlı! Biraz bekle." |
| Loading | 5 gray placeholder cards |

## Behavior

- The page checks for updates every 10 seconds while its tab is visible, so the counter and the round move without a reload.
- Voting updates the page right away and reverts if the server says no.
- `prefers-reduced-motion` turns off the fade-ins.
- The progress bar uses `role="progressbar"`, and the vote result is announced through `aria-live="polite"`.
- Every control works with the keyboard and has a visible focus ring.

## Components

`src/components/dj/`:

- `DjVoting.tsx`: client component that holds the state and fetches updates
- `RoundHeader.tsx`: the title, round number, progress bar and countdown
- `SongCard.tsx`: one song, with its vote and preview controls
- `HowItWorks.tsx`: the 3 steps, as a sidebar on desktop and the short version with (?) on mobile
- `RecentWinners.tsx`: the last 10 winners and the link to the playlist
