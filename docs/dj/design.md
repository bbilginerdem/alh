# /dj: page design

The rules and backend are in [spec.md](./spec.md). This file covers what the visitor sees. The UI copy is in Turkish, like the rest of the site.

## Principles

- **The 5 songs come first.** A visitor should understand the page and vote within 5 seconds.
- **The explanation is 3 short lines** next to the songs, never a block of text.
- **Mobile first.** Most visitors will be on their phones.
- **The look matches the site**: the dark aurora background, an Almendra SC `h1`, `orange-300` accents and `bg-white/5` cards.

## Layout

### Desktop (≥ 1024 px): songs on the left, the explanation on the right

```
┌──────────────────────────────────────────────────┬────────────────────────┐
│  Şarkını Seç                                     │  Nasıl çalışır?        │
│  Tur #12 · 14 oy   Oylama 21:00'de biter · 3 sa  │  1  Bir şarkı seç.     │
│                                                  │  2  21:00'de en çok    │
│                                                  │     oy alan listeye    │
│  ┌────────────────────────────────────────────┐  │     eklenir.           │
│  │ [▣] Savoy                          [▶]     │  │  3  Birlikte bir       │
│  │     188 BPM  Lucky Millinder · 3:00        │  │     liste kuruyoruz.   │
│  │ [            Oy ver             ]          │  │                        │
│  └────────────────────────────────────────────┘  │  ▶ ile dinle.          │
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
│ Oylama 21:00'de biter · 3 sa │
├──────────────────────────────┤
│ Bir şarkı seç. 21:00'de en   │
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

## Subtitle

Under the title, in small gray text: _Ziyaretçilerin oylarıyla büyüyen bir çalma listesi deneyi._ It says what the page is: a personal experiment in how visitors build a playlist together.

## The song card

| Part        | Content                                                                                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cover `[▣]` | 56 px album image from Spotify, unaltered, 4 px corners; a gray music icon when there is none                                                                |
| Title       | Bold, at most 2 lines                                                                                                                                        |
| Meta        | BPM badge (when known) · artist · duration, then a small "SPOTIFY'DA DİNLE ↗" link to the track. The badge stays visible when a long artist name is cut off. |
| `[▶]`       | Opens Spotify's compact player under the card. One at a time, loaded only on this tap. Hidden for songs without a Spotify ID.                                |
| `Oy ver`    | `orange-300` button with dark text                                                                                                                           |

**After you vote**, every card shows a result bar and its count. Your pick gets an orange border and "✓ Senin oyun".

## The explanation (exact copy)

**Nasıl çalışır?**

1. Bir şarkı seç. Her turda 1 oyun var.
2. Oylama 21:00'de biter; en çok oy alan şarkı listeye eklenir.
3. Kazanan şarkılarla birlikte bir çalma listesi oluşturuyoruz.

Under the list, in small text: _▶ ile dinle: Spotify Premium'la tam şarkı, değilse 30 sn önizleme. Oynatıcı yalnızca basınca yüklenir._

## States

| State                             | What the visitor sees                                                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Open, not voted                   | The cards with `Oy ver` buttons. Above them: "Oy verince sonuçları görürsün." on the left, the white Spotify logo on the right |
| Voted                             | The result bars, with the buttons gone; the line above says "Sonuçlar 21:00'e kadar değişebilir."                              |
| The round ends with the page open | Toast: "Kazanan: Savoy. Listeye eklendi." Then the no-round message.                                                           |
| No round running                  | "Şu an açık oylama yok. Yeni tur açılınca burada görünecek."                                                                   |
| Not set up yet                    | "Oylama yakında açılıyor."                                                                                                     |
| Errors                            | Toasts: "Bu oylama bitti.", "Çok hızlı! Biraz bekle.", "Bir sorun oldu, tekrar dene."                                          |
| Loading                           | 5 gray placeholder cards                                                                                                       |

## Behavior

- The page checks for updates every 10 seconds while its tab is visible.
- A vote shows at once and reverts if the server says no.
- Animations stop under `prefers-reduced-motion`.
- A successful vote is announced to screen readers.
