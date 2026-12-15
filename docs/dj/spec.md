# /calma-listesi-olustur: song voting spec

Status: built, 2026-12-03 (groups); song suggestions added 2026-12-12. The page design is in [design.md](./design.md).

## What it does

Visitors build a Spotify playlist together. When the owner starts a round, 80 songs are drawn at random from one of the owner's playlists, the **source playlist**, and split into 20 groups of 4. Each visitor goes through the groups one by one and picks one song in each. The round stays open (for days or a week or two) until the owner ends it on the owner page; then each group's winner is appended to another playlist, the **target playlist**: up to 20 songs per round.

The site's Turkish text says "oylama" for a round, never "tur".

It is a personal experiment: how a playlist turns out when the visitors of a URL build it together. The page doesn't say or imply that the playlist is played anywhere.

## Terms

- **Source playlist**: the Spotify playlist songs are drawn from. The site re-reads it at most every 6 hours.
- **Target playlist**: the Spotify playlist winners are appended to, round after round, in group order.
- **Round**: 20 groups, open from when the owner starts it until the owner ends it. Rounds are numbered internally (the number is never shown) and only one is open at a time.
- **Group**: 4 songs, of which a visitor picks one. A small source playlist gives fewer groups, and a short last group of 2–3 songs is kept.
- **Pick**: one vote in one group, from one device. A visitor makes up to 20 picks per round.
- **Winner**: the song with the most picks in its group when the round closes.

## Rules

1. **The owner starts and ends rounds.** Nothing opens or closes on its own. The owner starts a round on the owner page, and it stays open however long it takes, a day or two weeks, until the owner presses **Oylamayı bitir**. Between rounds the page says there is no voting right now.
2. **Drawing.** 80 songs are picked at random from the source playlist. The draw skips songs that already won, songs shown in the previous round, and local files and podcast episodes. It never puts two versions of the same tune in one round: titles are compared after removing "- 1991 Remastered"-style suffixes and "(07-22-41)"-style dates, and after ignoring case and punctuation.
3. **One pick per device per group.** Picks can't be changed. After a pick the page shows every song's votes in that group for about 3 seconds, then moves on to the next group by itself; the pick is saved in the background (a pick that can't be saved brings its group back, with a message). Each pick is saved the moment it's made, so a visitor who stops after 5 groups still counts for those 5, and someone who comes back carries on where they left off.
4. **Each visitor's own order.** Groups, and the songs inside each group, appear in a random order per visitor (seeded per round, so a reload keeps it). Otherwise the last groups would get far fewer picks and the first song of each group would be picked more often.
5. **Ending.** When the owner ends a round, each group's leader is appended, in group order; groups without picks add nothing. No new round opens until the owner starts one.
6. **Ties.** Inside a group, the song that reached the tied count first wins.
7. **Losers go back** into the pool. **Winners never come back.**

## Song suggestions ("Şarkı öner")

Under "Son eklenenler", a visitor can ask for a song: a title and an artist, nothing else. Suggestions are for the owner, who may add them to the source playlist by hand; nothing is added automatically.

- **Only the owner sees them**, on the owner page. They are never shown to other visitors, so there is nothing on the page for a troll to write on. A visitor sees only their own last 8, kept in their browser (`dj-suggestions`).
- **Plain names only** (`src/lib/dj/suggest-text.ts`, run in the browser and again on the server): the text is folded to its compatibility form (so ｗｗｗ is www), invisible and direction-changing characters are dropped, and what is left must be letters of any alphabet, digits, spaces and common punctuation. Links, e-mail addresses, markup, emoji, stacked accents and "aaaaaa" are refused. Title 2–80 characters, artist 2–60.
- **One count per network per song.** The same song typed differently ("shiny stockings!") is one entry; each network that asks for it adds 1 (once per UTC day: network keys change daily). The owner page lists the most asked first.
- **Hard limits**, so the box can never cost much or be flooded: 10 suggestions a day per network, 300 a day from everyone together, 200 different songs in the box (then new songs are refused until the owner makes room). Days are UTC.
- **The owner** can delete one suggestion, empty the box (which also starts everyone's limits over), or turn the box off; while off, the page hides it and the endpoint takes nothing.
- It works with or without a round open, but only once voting is set up and `DJ_ADMIN_TOKEN` is usable: without the owner page nobody could read the suggestions.

## Known trade-offs

- **Drop-off**: 20 picks take a while; many visitors stop early. Saving each pick and shuffling the group order per visitor keep this from skewing the results, but later picks are still fewer overall.
- **Few picks per group**: picks are spread over 20 groups, so with few visitors many groups are decided by one or two picks, or by the tie rule.
- **Picking without listening**: nobody previews 80 songs; most picks go by title, cover and BPM.
- **Playlist growth**: a round adds up to 20 songs.
- **Cheating**: clearing cookies makes a "new" device, but one network (IP address) can add at most 8 picks to a group per day, and its picks are rate limited. Votes are anonymous, so someone with many networks (mobile data plus Wi-Fi, a VPN) can still add a few picks each; real protection would need accounts.
- **Running out**: each round needs 80 fresh songs (winners and the previous round's songs are skipped); a small source playlist gives fewer groups.

## Spotify

- The app runs in Development Mode and is owned by a Premium account. If Premium lapses, the app stops working.
- Only the owner logs in, once. Voters never log in, so the Development Mode limit of 5 users doesn't apply.
- Scopes: `playlist-read-private`, `playlist-read-collaborative`, `playlist-modify-public`, `playlist-modify-private`.
- Reading songs: `GET /v1/playlists/{source}/items`, 50 per page. Since February 2026 this works only for playlists the owner owns or collaborates on. The code accepts both the old (`track`) and the new (`item`) entry shape.
- Adding winners: `POST /v1/playlists/{target}/items` with `{"uris": [...]}`. The old `/tracks` endpoint was removed in February 2026.
- Preview: the official embed player, controlled through Spotify's iFrame API (`open.spotify.com/embed/iframe-api/v1`), loaded only when the visitor taps ▶ (or **Müzik çalmıyor mu?**). That one tap also starts the song: the page calls `play()` when the player reports ready (checked against the real player: playing about 1.5 s after the tap). Where a browser refuses to start sound from the page (some phones), the player's own ▶ still works and the card says so after 2.5 s. Everyone hears at most 30 seconds: the player gives logged-in Premium users the whole song, so the page pauses it at 0:30 (`src/lib/dj/preview-limit.ts`); pressing play again starts over from 0:00. Checked against the real player: `seek(0)` is ignored and a seek right before `pause()` is dropped, so the restart uses `playFromStart()`. `preview_url` no longer works for new apps.
- Blocked script: Privacy Badger blocks spotify.com by default (its pre-trained list), so the iFrame API script fails for its users. The page then shows an unplayable (`inert`) stand-in embed. Privacy Badger swaps Spotify embeds for its own "allow" box; once the visitor allows Spotify, it puts the embed back, which reloads it. Each load of the stand-in retries the script, and when it loads, the capped player takes the stand-in's place. If nothing swaps the stand-in and the script still fails, the stand-in is removed and the page says the preview couldn't open. Nobody gets an uncapped player. **Müzik çalmıyor mu?** at the top of the page runs the same check again for visitors who missed the box.
- Attribution, per Spotify's design guidelines and Developer Policy: the official white full logo (`public/images/spotify-logo-white.svg`, from developer.spotify.com, at least 70 px wide) sits above the songs; each card links to its track ("Spotify'da dinle"); album art is shown unaltered with 4 px corners.
- Stored Spotify data is kept short: the playlist cache for 6 hours, round data for 7 days after the round, and only the last 20 winners.
- No tempo from Spotify: it no longer gives audio features to new apps. BPM comes from the DJ's chosic exports instead (below).

## BPM

Each card shows the song's BPM, read from `src/data/dj-bpm.json`. That table is built from the DJ's chosic CSV exports:

```powershell
pnpm dj:bpm "C:/Users/<you>/OneDrive/Documents/djing/chosic"
```

- **Half-time**: swing tempos under 100 are doubled (94 → 188), as in the DJ's Lindy notes. Files with "blues" in the name keep their tempos as listed, because blues tempos of 60–100 are genuine.
- **Matching**: by title and artists (ignoring case and punctuation), then by title and lead artist. Songs with no match show no badge.
- **Merging**: the script only adds rows, so songs that `delete_used.py` later removes from a CSV keep their BPM. Re-run it when new CSVs arrive, then commit the JSON.

## Setup (owner, one time)

1. Create an app in the [Spotify developer dashboard](https://developer.spotify.com/dashboard). Tick **Web API**. Add these redirect URIs:
   - `https://www.ankaralindyhop.org/api/dj/spotify/callback`
   - `http://127.0.0.1:3000/api/dj/spotify/callback` (for local testing; Spotify rejects `localhost`)
2. Add these environment variables to Vercel (Production) and to your local `.env`. Never commit them.

   | Variable                                     | Value                                                               |
   | -------------------------------------------- | ------------------------------------------------------------------- |
   | `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | From the dashboard                                                  |
   | `SPOTIFY_SOURCE_PLAYLIST_ID`                 | ID of the playlist songs are drawn from                             |
   | `SPOTIFY_TARGET_PLAYLIST_ID`                 | ID of the playlist winners go to                                    |
   | `DJ_ADMIN_TOKEN`                             | A long random string (24+ characters): the owner page's sign-in key |

   For the playlists, paste the share link (Share → Copy link to playlist) or just the ID; both work.
3. Deploy, then open `https://www.ankaralindyhop.org/api/dj/admin`, sign in with `DJ_ADMIN_TOKEN`, and follow **Spotify hesabını bağla** once. The page says "Spotify bağlandı" when it's done.

Until all of this is set up, `/calma-listesi-olustur` shows "Oylama yakında açılıyor." The rest of the site doesn't need these variables. They are read in `src/lib/dj/config.ts` rather than in `env.mts`, because `env.mts` fails without the contact-form keys.

## Timing

- **No clock.** Rounds have no deadline. Every request retries Spotify adds that failed earlier; nothing else happens on a timer.
- **Spotify failures**: winners wait in a queue (`dj:pending`) and are sent in order on the next request that reads the state (a visitor's page, the owner page). Nothing is lost. There is no scheduled job: rounds end only when the owner ends them, and a failed add waits for the next visit.

## Abuse

Everything runs on free tiers, so most guards exist to stop one person from using up the monthly quotas. The cheap checks run before anything touches Redis.

- **Device ID**: a random UUID in an httpOnly, `SameSite=Strict` `dj_voter` cookie, limited to `/api/dj`. One pick per device per group.
- **Other websites can't vote through visitors' browsers**: `POST /api/dj/vote` refuses requests whose `Sec-Fetch-Site` or `Origin` shows another site (403) and anything that isn't JSON (415), so a page elsewhere can't make its visitors stuff the ballot. Bodies over 512 bytes are refused (413) before they are parsed.
- **Rate limits per network**: 60 picks per 10 minutes, enough for a few people on one Wi-Fi, and 400 per day, so one person who keeps clearing cookies can spend at most about 4,000 Redis commands a day.
- **Per-network cap per group**: one network can add at most 8 picks to a group a day (`MAX_PICKS_PER_NETWORK`, counted in `dj:round:{id}:networks`; network keys change every UTC day, so the count starts over daily), however many "devices" it claims to be. It is above 1 because housemates, a studio's Wi-Fi or a mobile operator share one address. A device repeating its own pick doesn't use up the network's picks. The page tells the visitor the pick wasn't counted and moves on.
- **IP addresses are never stored, and the keys are anonymous**: limits are keyed by an HMAC of the address with a server secret and a random salt that changes every UTC day (`networkHash` in `src/lib/network-hash.ts`, shared with the contact form). The salt lives only in Redis (`alh:network-salt:{yyyy-mm-dd}`) and expires a minute after that day ends; from then on nobody, the owner included, can tell which address a key came from. While it exists, Upstash still can't reverse a key without the server secret. Each server instance reads the salt once a day. Vercel sets the client-address headers itself, so they can't be faked to dodge the limits.
- **Cache-busting floods**: the public state is shared and kept in each server instance's memory for 5 seconds (`sharedState`), so made-up query strings that skip Vercel's CDN cache still cost no Redis commands.
- **Owner page** (`/api/dj/admin`): the owner signs in by typing `DJ_ADMIN_TOKEN` into a form. The key is never put in the address, where it would stay in the browser's history, the server's logs and screenshots; old `?token=` links are redirected to the clean address and not accepted. Signing in sets a `dj_admin` cookie: an expiry time signed with the key (HMAC), HttpOnly, `SameSite=Strict`, limited to `/api/dj`, valid 12 hours. Nothing is stored on the server, and changing `DJ_ADMIN_TOKEN` signs everyone out. Every action is a POST that must come from the page itself (`Sec-Fetch-Site`/`Origin` check on top of the Strict cookie). The page carries a Content-Security-Policy that allows nothing from elsewhere (`default-src 'none'`, one script by nonce, no framing), so even markup in a song title couldn't run; `next.config.ts` adds `X-Frame-Options: DENY`, `Referrer-Policy: same-origin` and `X-Robots-Tag: noindex` to everything under `/api/dj`. Keys are compared in constant time; wrong keys never touch Redis; in production a key shorter than 24 characters is refused. Connecting Spotify (`/api/dj/spotify/login`) needs the same cookie.
- **Suggestions** (`POST /api/dj/suggest`): the same cross-site and JSON-only checks as picks; bodies over 1 KB are refused before they are parsed, and unknown fields are refused. Text is validated before anything touches Redis, so junk costs nothing. The limits above are counted in Redis by the keyed network hash; a sender already over a limit today is remembered in the server instance's memory and turned away without a Redis command. (That memory is per instance: after the owner empties the box, another instance may keep refusing such a sender until midnight UTC.) Refused text is never stored or logged. Stored suggestions are shown only on the owner page, HTML-escaped, under its `default-src 'none'` policy; the only link there is a Spotify search link the page builds itself. No cookie is set. The network keys are short-lived: the daily counters and the daily "already suggested" records expire 2 days after their last write.
- **Accepted risks**: a botnet with many IPs could still use up the quota; Vercel's Attack Challenge Mode (free) is the first response if that ever happens. The public pages have no Content-Security-Policy: a useful one needs per-request nonces, which would make every page of the site dynamic; the page renders Spotify's text only through React (escaped) and has no HTML injection points.

## Terms on the page

`DjTerms` is always visible under the voting area ("Koşullar ve gizlilik"), and the pick area says _Seçim yaparak koşulları kabul etmiş olursun._ with a link to it. It states, in plain Turkish:

- **Deney**: non-commercial experiment; no prize, draw or gain; the playlist may be edited and the voting changed or ended without notice.
- **Adil oylama**: one pick per device per group, final; automated or repeated voting is forbidden and such picks may not be counted.
- **Verilerin**: no name, e-mail or account; the necessary `dj_voter` cookie set on the first pick; picks kept on the device; the IP address only as a daily-keyed hash for the limits, anonymous once the day's key is deleted; deletion 7 days after a round; link to `/gizlilik-politikasi`.
- **Spotify**: pressing ▶ loads Spotify's player and starts the preview (**Müzik çalmıyor mu?** also tries to load it), from which point Spotify processes technical data under its own policy (linked); content belongs to its owners; the page is not affiliated with, sponsored or endorsed by Spotify.
- **Şarkı önerileri**: the title and artist are saved; suggestions aren't published and only the person preparing the list sees them; no personal information, links or e-mail; 10 a day per network; the visitor's own suggestions kept on the device (`dj-suggestions`); the IP address only as a daily-keyed hash, deleted within 3 days.
- **Sorumluluk**: provided as is; BPM values are approximate; contact link.

Keep it in step with `/gizlilik-politikasi` and with what the code does. It is plain-language notice, not reviewed by a lawyer.

## Storage (Upstash Redis, `dj:` keys)

| Key                                                         | Holds                                                                    |
| ----------------------------------------------------------- | ------------------------------------------------------------------------ |
| `dj:round:current` / `:last` / `:seq`                       | The open round's ID / the last round's ID / round counter                |
| `dj:round:{id}`                                             | Number, the 20 groups of songs (JSON), status, start time, winners       |
| `dj:round:{id}:votes` / `:voters` / `:reached` / `:tickets` | `group:song` → picks, `device:group` → song, tie-break order, pick order |
| `dj:round:{id}:networks`                                    | `network:group` → picks from that network; deleted when the round ends   |
| `dj:played`                                                 | Songs that already won                                                   |
| `dj:pending`                                                | Winners waiting to be added to Spotify                                   |
| `dj:history`                                                | The last 20 winners (round, title, artist)                               |
| `dj:pool`                                                   | Cached source playlist, kept 6 hours                                     |
| `dj:spotify:refresh` / `:access`                            | The owner's tokens                                                       |
| `dj:suggest:items` / `:counts`                              | Song key → title, artist and time (JSON) / networks that asked for it    |
| `dj:suggest:seen:{yyyy-mm-dd}`                              | `network\|song key`: a network counts once per song a day; kept 2 days   |
| `dj:suggest:quota:{yyyy-mm-dd}`                             | Network → suggestions that day, and `*` for everyone; kept 2 days        |
| `dj:suggest:off`                                            | Set while the owner has the suggestion box turned off                    |

Round IDs are the number plus the opening time (`12-mk3x9q1c`), so a browser's remembered vote never carries over to another round. A closed round's keys expire after 7 days. Locally without Upstash keys, and with `DJ_DEMO=1`, an in-memory store is used instead.

## Load and free-tier budget

Everything runs on free plans (Upstash Redis, Vercel Hobby, Spotify Development Mode). Without a card on file nothing can be billed; going over a limit pauses the service instead (Vercel Hobby: the whole site, for up to 30 days).

- **Polls are shared and cheap.** `GET /api/dj/round` returns the same data for everyone (each browser keeps its own picks in `localStorage`), so Vercel's CDN caches it for 10 seconds (`Vercel-CDN-Cache-Control`); browsers never cache it. Pages poll every 20 seconds while choosing and every 60 seconds on the summary screen or with no round open; hidden tabs don't poll.
- **The round's songs stay in server memory.** An open round's 80 songs (about 20 KB) never change, so each server instance keeps them (`roundCache`) instead of reading them from Redis on every request.
- **Budget, checked by `upstash.test.ts` against the real client:** at most 5 Redis commands per poll and 8 per pick (plus 2 for the rate limits); at most 9 per suggestion and 4 for a repeated one. Whether the suggestion box is open is read at most once a minute per server instance, not on every poll. At the daily cap, suggestions cost at most about 2,700 commands a day.
- **Rough capacity:** one visitor doing all 20 picks costs about 160–220 commands, so Upstash's 500K commands a month cover about 2,000+ full participations. Vercel Hobby (1M function calls, 4 CPU-hours, 10 GB origin transfer a month) and Upstash's 10 GB bandwidth are far from the limit at that scale. Spotify is untouched by visitors: only starting a round (reading the source playlist) and closing one (one add call) use the API.

## API

| Route                                          | Does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/dj/round`                            | State: status, round with groups, counts and start time, the last 10 winners, the playlist link, whether the suggestion box is open (`suggestOpen`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `POST /api/dj/vote` `{roundId, group, songId}` | 200 with the new state. 409 if this device already picked in this group (includes `myVote`), 410 when the round has ended, 403 from another site, 415 if not JSON, 413 if over 512 bytes, 429 if rate limited or the network's cap for the group is reached (`reason: "network-limit"`)                                                                                                                                                                                                                                                                                                                                                                                                 |
| `GET`/`POST /api/dj/admin`                     | Owner page. Signed out: a sign-in form for `DJ_ADMIN_TOKEN`. Signed in: the connected Spotify account and playlist owners, each group's picks (leader in bold), with **Oylamayı başlat** or **Oylamayı bitir** (ends now: every group's winner goes to Spotify), **Son eklenenleri sıfırla** (empties `dj:history`, so the page's "Son eklenenler" box is blank until the next round ends; the playlist, the Spotify queue and `dj:played` are untouched), the suggested songs with **Spotify'da ara**, **Sil**, **Önerileri sıfırla** and **Önerileri kapat / aç**, and **Çıkış yap**. Buttons POST, disable themselves after one click, and ending or emptying asks for confirmation. |
| `POST /api/dj/suggest` `{title, artist}`       | 200 `{ok, duplicate, count}`. 400 if the text isn't a plain name (`field`, `problem`), 403 from another site, 415 if not JSON, 413 if over 1 KB, 410 while the owner has the box off, 429 over a limit (`reason`: `rate-limited`, `daily-limit` or `full`), 503 before setup                                                                                                                                                                                                                                                                                                                                                                                                            |
| `GET /api/dj/spotify/login`, `/callback`       | Connects the owner's Spotify account; `login` needs the owner's sign-in cookie                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

## Code

- `src/app/calma-listesi-olustur/page.tsx` has a title and `noindex` only: no SEO, and it isn't in the sitemap or the navbar. The old address `/dj` redirects to it (`next.config.ts`); the API stays under `/api/dj`, where the Spotify redirect URI is registered. The page never shows the round's number or start date; the owner page shows the start date.
- `src/components/dj/`: `DjVoting`, `RoundHeader`, `SongCard`, `SpotifyPreview`, `MusicHelp`, `RoundSummary`, `HowItWorks`, `RecentWinners`, `DjHero` (the header), `Vinyl` (the record drawing), `SuggestSong` ("Şarkı öner"), `DjTerms` (the terms shown on the page), `spotify-embed` (loads Spotify's player, handles blockers), `useReveal` (the vote count animation)
- `src/lib/dj/`: `rounds` (rules), `draw` (draw and grouping), `order` (per-visitor shuffle), `guard` (abuse checks), `auth` (owner sign-in cookie, keyed network hash), `preview-limit` (30-second cap), `suggest-text` (what a suggestion may contain), `suggestions` (their limits and storage), `store`, `spotify`, `bpm`, `pool`, `config`, `server` (wiring)
- `src/data/dj-bpm.json` and `scripts/dj-bpm.mts`
- Tests: `src/lib/dj/*.test.ts`, `e2e/dj.spec.ts` (the page) and `e2e/dj-owner.spec.ts` (the owner page and the vote endpoint)
- Local demo without Spotify: `DJ_DEMO=1 pnpm dev`, or the `dj-demo` entry in `.claude/launch.json`

## Out of scope

- An admin screen for skipping a song or resetting a round (use the Upstash console)
- Voter accounts and live push updates
