# /dj: song voting spec

Status: built, 2026-12-02. The page design is in [design.md](./design.md).

## What it does

Visitors pick songs for a Spotify playlist. When the owner starts a round, it shows 5 songs drawn at random from one of the owner's playlists, called the **source playlist**. At 21:00 Ankara time the song with the most votes is appended to another playlist, the **target playlist**. Rounds don't run every day: only when the owner starts one.

It is a personal experiment: how a playlist turns out when the visitors of a URL build it together. The page doesn't say or imply that the playlist is played anywhere.

## Terms

- **Source playlist**: the Spotify playlist songs are drawn from. The site re-reads it at most every 6 hours.
- **Target playlist**: the Spotify playlist winners are appended to, in the order their rounds close.
- **Round**: 5 songs, open from when the owner starts it until the next 21:00. Rounds are numbered (#1, #2, …) and only one is open at a time.
- **Vote**: one pick in a round, from one device.
- **Winner**: the song with the most votes when its round closes.
- **Close time**: 21:00 Ankara time. Turkey has no daylight-saving time, so this is always 18:00 UTC.

## Rules

1. **Owner-started rounds.** Nothing opens on its own. The owner starts a round on the owner page; it runs until the next 21:00 (today's, or tomorrow's if started after 21:00), however many votes come in. Between rounds the page says there is no voting right now.
2. **Drawing.** Songs are picked at random from the source playlist. The draw skips songs that already won, songs shown in the previous round, and local files and podcast episodes. It never puts two versions of the same tune in one round: titles are compared after removing "- 1991 Remastered"-style suffixes and "(07-22-41)"-style dates, and after ignoring case and punctuation.
3. **One vote per device per round.** Votes can't be changed.
4. **Close at 21:00.** The round closes and its leader is appended if it has at least 1 vote. The owner can also end it early. No new round opens until the owner starts one.
5. **Ties.** The song that reached the tied count first wins.
6. **Losers go back** into the pool. **Winners never come back.**

## Spotify

- The app runs in Development Mode and is owned by a Premium account. If Premium lapses, the app stops working.
- Only the owner logs in, once. Voters never log in, so the Development Mode limit of 5 users doesn't apply.
- Scopes: `playlist-read-private`, `playlist-read-collaborative`, `playlist-modify-public`, `playlist-modify-private`.
- Reading songs: `GET /v1/playlists/{source}/items`, 50 per page. Since February 2026 this works only for playlists the owner owns or collaborates on. The code accepts both the old (`track`) and the new (`item`) entry shape.
- Adding winners: `POST /v1/playlists/{target}/items` with `{"uris": [...]}`. The old `/tracks` endpoint was removed in February 2026.
- Preview: the official embed player (`open.spotify.com/embed/track/{id}`), loaded only when the visitor taps ▶. It plays 30 seconds, or the full song for someone logged in to Spotify Premium. `preview_url` no longer works for new apps.
- Attribution, per Spotify's design guidelines and Developer Policy: the official white full logo (`public/images/spotify-logo-white.svg`, from developer.spotify.com, at least 70 px wide) sits above the songs; each card links to its track ("Spotify'da dinle"); album art is shown unaltered with 4 px corners.
- Stored Spotify data is kept short: the playlist cache for 6 hours, round data for 7 days after the round, and only the last 10 winners.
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

   | Variable                                     | Value                                                   |
   | -------------------------------------------- | ------------------------------------------------------- |
   | `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | From the dashboard                                      |
   | `SPOTIFY_SOURCE_PLAYLIST_ID`                 | ID of the playlist songs are drawn from                 |
   | `SPOTIFY_TARGET_PLAYLIST_ID`                 | ID of the playlist winners go to                        |
   | `DJ_ADMIN_TOKEN`                             | A long random string                                    |
   | `CRON_SECRET`                                | A long random string; Vercel sends it to the cron route |

   For the playlists, paste the share link (Share → Copy link to playlist) or just the ID; both work.
3. Deploy, then open `https://www.ankaralindyhop.org/api/dj/spotify/login?token=<DJ_ADMIN_TOKEN>` once and approve. The page says "Spotify bağlandı" when it's done.

Until all of this is set up, `/dj` shows "Oylama yakında açılıyor." The rest of the site doesn't need these variables. They are read in `src/lib/dj/config.ts` rather than in `env.mts`, because `env.mts` fails without the contact-form keys.

## Timing

- **Every request** to `/api/dj/round` or `/api/dj/vote` first closes a round whose deadline has passed and opens one if none is open and voting is open.
- **Backstop**: a cron in `vercel.json` (`0 18 * * *`, UTC) calls `/api/dj/cron`. It closes the round even if nobody has the page open, and it retries Spotify adds that failed. On the Hobby plan Vercel runs it at some minute between 21:00 and 21:59.
- **Spotify failures**: winners wait in a queue (`dj:pending`) and are sent in order on the next request. Nothing is lost.

## Abuse

- **Device ID**: a random UUID in an httpOnly `dj_voter` cookie, limited to `/api/dj`.
- **Rate limit**: 10 votes per 10 minutes per IP, counted on a hash of the IP. It is not one vote per IP, because many people can share one Wi-Fi address (a home, an office, a campus).
- **Accepted risk**: clearing cookies gives another vote.

## Storage (Upstash Redis, `dj:` keys)

| Key                                                         | Holds                                                     |
| ----------------------------------------------------------- | --------------------------------------------------------- |
| `dj:round:current` / `:last` / `:seq`                       | The open round's ID / the last round's ID / round counter |
| `dj:round:{id}`                                             | Number, the 5 songs (JSON), status, deadline, winner      |
| `dj:round:{id}:votes` / `:voters` / `:reached` / `:tickets` | Counts, device → song, tie-break order, vote order        |
| `dj:played`                                                 | Songs that already won                                    |
| `dj:pending`                                                | Winners waiting to be added to Spotify                    |
| `dj:history`                                                | The last 10 winners (round, title, artist)                |
| `dj:pool`                                                   | Cached source playlist, kept 6 hours                      |
| `dj:spotify:refresh` / `:access`                            | The owner's tokens                                        |

Round IDs are the number plus the opening time (`12-mk3x9q1c`), so a browser's remembered vote never carries over to another round. A closed round's keys expire after 7 days. Locally without Upstash keys, and with `DJ_DEMO=1`, an in-memory store is used instead.

## Load

`GET /api/dj/round` returns the same data for everyone, because each browser keeps its own vote in `localStorage`. Vercel's CDN caches it for 4 seconds (`Vercel-CDN-Cache-Control`), so Redis sees about one read every 4 seconds however many people are watching. Browsers never cache it.

## API

| Route                                            | Does                                                                                                                                                                                                         |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /api/dj/round`                              | State: status, round with songs, counts and deadline, the last 10 winners, the playlist link                                                                                                                 |
| `POST /api/dj/vote` `{roundId, songId}`          | 200 with the new state. 409 if this device already voted (includes `myVote`), 410 after 21:00, 429 if rate limited                                                                                           |
| `GET /api/dj/cron`                               | `Authorization: Bearer <CRON_SECRET>`                                                                                                                                                                        |
| `GET /api/dj/admin?token=<DJ_ADMIN_TOKEN>`       | Owner page: shows the open round's votes, with **Turu başlat** (start a round) or **Turu şimdi bitir** (end it now: the winner goes to Spotify). Both buttons POST, so prefetching the link changes nothing. |
| `GET /api/dj/spotify/login?token=…`, `/callback` | Owner login                                                                                                                                                                                                  |

## Code

- `src/app/dj/page.tsx` has a title and `noindex` only: no SEO, and it isn't in the sitemap or the navbar.
- `src/components/dj/`: `DjVoting`, `RoundHeader`, `SongCard`, `HowItWorks`, `RecentWinners`
- `src/lib/dj/`: `rounds` (rules), `draw`, `time`, `store`, `spotify`, `bpm`, `pool`, `config`, `server` (wiring), `demo-songs`
- `src/data/dj-bpm.json` and `scripts/dj-bpm.mts`
- Tests: `src/lib/dj/*.test.ts` and `e2e/dj.spec.ts`
- Local demo without Spotify: `DJ_DEMO=1 pnpm dev`, or the `dj-demo` entry in `.claude/launch.json`

## Out of scope

- An admin screen for skipping a song or resetting a round (use the Upstash console)
- Voter accounts and live push updates
