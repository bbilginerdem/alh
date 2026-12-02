# /dj: song voting spec

Status: built, 2026-12-02. The page design is in [design.md](./design.md).

## What it does

Dancers pick the next songs for a Spotify playlist. Each round shows 5 songs drawn at random from one of the owner's playlists, called the **source playlist**. The winner of each round is appended to another playlist, the **target playlist**.

## Terms

- **Source playlist**: the Spotify playlist songs are drawn from. The site re-reads it at most every 6 hours.
- **Target playlist**: the Spotify playlist winners are appended to, in the order their rounds close.
- **Round**: 5 songs. Rounds are numbered (#1, #2, …) and only one is open at a time.
- **Vote**: one pick in a round, from one device.
- **Winner**: the song with the most votes when its round closes.
- **Daily close**: 20:00 Ankara time. Turkey has no daylight-saving time, so this is always 17:00 UTC.

## Rules

1. **One round at a time.** When a round closes, its winner is appended to the target playlist and the next round opens right away. The one exception is the daily close.
2. **Drawing.** Songs are picked at random from the source playlist. The draw skips songs that already won, songs shown in the previous round, and local files and podcast episodes. It never puts two versions of the same tune in one round: titles are compared after removing "- 1991 Remastered"-style suffixes and "(07-22-41)"-style dates, and after ignoring case and punctuation.
3. **One vote per device per round.** Votes can't be changed.
4. **Close at 20 votes.** When the round's total reaches 20, it closes at once. Exactly 20 votes are counted: a 21st vote sent at the same moment is turned away.
5. **Close at 20:00.** The open round closes and its leader is appended if it has at least 1 vote. Voting reopens at 00:00.
6. **Ties.** The song that reached the tied count first wins.
7. **Losers go back** into the pool. **Winners never come back.**

## Spotify

- The app runs in Development Mode and is owned by a Premium account. If Premium lapses, the app stops working.
- Only the owner logs in, once. Voters never log in, so the Development Mode limit of 5 users doesn't apply.
- Scopes: `playlist-read-private`, `playlist-read-collaborative`, `playlist-modify-public`, `playlist-modify-private`.
- Reading songs: `GET /v1/playlists/{source}/items`, 50 per page. Since February 2026 this works only for playlists the owner owns or collaborates on. The code accepts both the old (`track`) and the new (`item`) entry shape.
- Adding winners: `POST /v1/playlists/{target}/items` with `{"uris": [...]}`. The old `/tracks` endpoint was removed in February 2026.
- Preview: the official embed player (`open.spotify.com/embed/track/{id}`), loaded only when the visitor taps ▶. It plays 30 seconds, or the full song for someone logged in to Spotify Premium. `preview_url` no longer works for new apps.
- No BPM: Spotify no longer gives audio features (tempo) to new apps.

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

Until all of this is set up, `/dj` shows "DJ oylaması yakında." The rest of the site doesn't need these variables. They are read in `src/lib/dj/config.ts` rather than in `env.mts`, because `env.mts` fails without the contact-form keys.

## Timing

- **Every request** to `/api/dj/round` or `/api/dj/vote` first closes a round whose deadline has passed and opens one if none is open and voting is open.
- **Backstop**: a cron in `vercel.json` (`0 17 * * *`, UTC) calls `/api/dj/cron`. It closes the round even if nobody has the page open, and it retries Spotify adds that failed. On the Hobby plan Vercel runs it at some minute between 20:00 and 20:59.
- **Spotify failures**: winners wait in a queue (`dj:pending`) and are sent in order on the next request. Nothing is lost.

## Abuse

- **Device ID**: a random UUID in an httpOnly `dj_voter` cookie, limited to `/api/dj`.
- **Rate limit**: 10 votes per 10 minutes per IP, counted on a hash of the IP. It is not one vote per IP, because a venue shares one Wi-Fi address.
- **Accepted risk**: clearing cookies gives another vote.

## Storage (Upstash Redis, `dj:` keys)

| Key                                                         | Holds                                                     |
| ----------------------------------------------------------- | --------------------------------------------------------- |
| `dj:round:current` / `dj:round:seq`                         | The open round's ID / the last round number               |
| `dj:round:{id}`                                             | Number, the 5 songs (JSON), status, deadline, winner      |
| `dj:round:{id}:votes` / `:voters` / `:reached` / `:tickets` | Counts, device → song, tie-break order, the 20-vote cap   |
| `dj:played`                                                 | Songs that already won                                    |
| `dj:pending`                                                | Winners waiting to be added to Spotify                    |
| `dj:history`                                                | The last 50 winners (title, artist, round, how it closed) |
| `dj:pool`                                                   | Cached source playlist, kept 6 hours                      |
| `dj:spotify:refresh` / `:access`                            | The owner's tokens                                        |

A closed round's keys expire after 7 days. Locally without Upstash keys, and with `DJ_DEMO=1`, an in-memory store is used instead.

## Load

`GET /api/dj/round` returns the same data for everyone, because each browser keeps its own vote in `localStorage`. Vercel's CDN caches it for 4 seconds (`Vercel-CDN-Cache-Control`), so Redis sees about one read every 4 seconds however many people are watching. Browsers never cache it.

## API

| Route                                            | Does                                                                                                                           |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `GET /api/dj/round`                              | State: status, round with songs, counts and deadline, the last 10 winners, the playlist link                                   |
| `POST /api/dj/vote` `{roundId, songId}`          | 200 with the new state. 409 if this device already voted (includes `myVote`), 410 if the round has closed, 429 if rate limited |
| `GET /api/dj/cron`                               | `Authorization: Bearer <CRON_SECRET>`                                                                                          |
| `GET /api/dj/spotify/login?token=…`, `/callback` | Owner login                                                                                                                    |

## Code

- `src/app/dj/page.tsx` has a title and `noindex` only: no SEO, and it isn't in the sitemap or the navbar.
- `src/components/dj/`: `DjVoting`, `RoundHeader`, `SongCard`, `HowItWorks`, `RecentWinners`
- `src/lib/dj/`: `rounds` (rules), `draw`, `time`, `store`, `spotify`, `config`, `server` (wiring), `demo-songs`
- Tests: `src/lib/dj/*.test.ts` and `e2e/dj.spec.ts`
- Local demo without Spotify: `DJ_DEMO=1 pnpm dev`, or the `dj-demo` entry in `.claude/launch.json`

## Out of scope

- An admin screen for skipping a song or resetting a round (use the Upstash console)
- Voter accounts and live push updates
