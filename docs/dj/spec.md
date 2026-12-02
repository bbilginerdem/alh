# /dj: song voting spec

Status: draft, 2026-12-02. The items marked ❓ need the owner's answer before building (see [Open questions](#open-questions)). The page design is in [design.md](./design.md).

## Is it possible?

Yes. Every part works within Spotify's 2026 rules for apps in Development Mode:

| Need | How | Limit to know |
| --- | --- | --- |
| Add winners to a playlist | The owner's Spotify account authorizes the app once. The server keeps the refresh token and calls `POST /v1/playlists/{id}/items`. | The app owner must keep Premium (Family plan counts). If Premium lapses, the app stops working. |
| Voters | Voters never log in to Spotify, so the Development Mode cap of 5 users doesn't apply. | None |
| Song IDs | The CSV has no Spotify IDs. A one-off script searches each song and saves the matches. | Search now returns at most 10 results per call, so the script makes one call per song (~3,650 calls, throttled). |
| Song preview | The official Spotify embed player loads when the user taps "Dinle". | `preview_url` no longer works for new apps. The embed plays a 30-second clip to listeners who aren't logged in and the full song to logged-in Premium users. |
| 20:00 close | Each request checks the deadline, and a daily Vercel cron runs as a backstop. | On the Vercel Hobby plan, cron fires at a random minute within 20:00–20:59. See [Timing](#timing). |

## Terms

- **Pool**: the songs that can be drawn. It is built from `combined_fixed.csv` and holds ~3,650 unique song + artist pairs out of 3,847 rows.
- **Round**: 5 songs drawn from the pool. Rounds are numbered (#1, #2, …) and only one is open at a time.
- **Vote**: one pick in a round, from one device.
- **Winner**: the song with the most votes when its round closes.
- **Playlist**: the Spotify playlist owned by the ALH account. Winners are appended to it in the order their rounds close.
- **Daily close**: 20:00 Ankara time. Turkey has no daylight-saving time, so this is always 17:00 UTC.

## Rules

1. **One round at a time.** When a round closes, its winner is appended to the playlist and the next round opens right away. The one exception is the daily close.
2. **Drawing 5 songs.** Pick at random from the pool. Skip songs already on the playlist and songs shown in the previous round. Never put two versions of the same tune in one round. Titles are compared after removing suffixes like "- 1991 Remastered" and dates like "(07-22-41)", and after ignoring case and punctuation.
3. **One vote per device per round.** Votes can't be changed.
4. **Close at 20 votes.** When the round's total reaches 20, it closes at once. Exactly 20 votes are counted, never 21.
5. **Close at 20:00.** The open round closes and its leader is appended to the playlist if it has at least 1 vote. Voting stays closed until it reopens ❓ (default: 00:00 the next day).
6. **Ties.** The song that reached the tied count first wins.
7. **Losers go back** into the pool. **Winners leave the pool** for good.

## Spotify setup (owner, one time)

1. In the [Spotify developer dashboard](https://developer.spotify.com/dashboard), create an app with the Web API enabled. Use the Premium account. Add these redirect URIs:
   - `https://www.ankaralindyhop.org/api/dj/spotify/callback`
   - `http://127.0.0.1:3000/api/dj/spotify/callback` (Spotify rejects `localhost`, so local testing has to use `127.0.0.1`)
2. Create the playlist in Spotify and copy its ID from the share link.
3. Add these environment variables to Vercel and to your local `.env`. Never commit them or paste them into a chat.

   | Variable | What it is |
   | --- | --- |
   | `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | From the dashboard |
   | `SPOTIFY_PLAYLIST_ID` | The playlist the winners go to |
   | `DJ_ADMIN_TOKEN` | A long random string that protects the one-time login link |
   | `CRON_SECRET` | Vercel sends it to the cron route |

4. After deploying, open `/api/dj/spotify/login?token=<DJ_ADMIN_TOKEN>` once and approve. Scopes: `playlist-modify-public` and `playlist-modify-private`.

All of these variables are optional in `src/lib/env.mts`, so the rest of the site still builds without them. Without them, `/dj` shows a "not set up yet" message.

## Song data

- `scripts/dj-match-spotify.mts <path-to-csv>` reads the CSV and drops duplicate song + artist rows. For each song it searches `track:"<song>" artist:"<first artist>"` and keeps the best match, comparing normalized title, artist and album. It writes `src/data/dj-songs.json`.
- Each entry has: `id` (the CSV's ` #` row id), `spotifyId`, `title`, `artist`, `bpm` (the real BPM: a listed BPM under 100 is half-time, so it is doubled), `duration`, `coverUrl` (the 64 px album image) and `tuneKey` (the normalized title).
- Songs with no match go to `reports/dj-unmatched.csv` and are left out of the pool.
- The script runs about 1 request per second and caches results, so it can stop and resume. After the CSV changes (for example after `delete_used.py` runs), run it again.

## Timing

- **Lazy close.** Every `/api/dj/*` request first checks whether the 20:00 deadline has passed. If it has, the request closes the round before doing anything else. If anyone has the page open, the close happens within seconds.
- **Backstop.** In `vercel.json`, the cron `0 17 * * *` (UTC) calls `/api/dj/cron`. That closes the round if nobody visited, and it retries any Spotify adds that failed.
- **If the exact minute matters** even when nobody has the page open, an Upstash QStash schedule can run `CRON_TZ=Europe/Istanbul 0 20 * * *` instead. The site already uses Upstash.

## Abuse

- **Device ID**: a random ID in an httpOnly, first-party `dj_voter` cookie. It is strictly necessary for voting.
- **Per-IP rate limit**: 10 votes per 10 minutes, using the existing `@upstash/ratelimit`. It is not one vote per IP, because everyone at a venue shares the same Wi-Fi.
- **Accepted risk**: someone who clears their cookies can vote again. This is acceptable for a community page. An event code is an option ❓.

## Storage (Upstash Redis)

| Key | Type | Holds |
| --- | --- | --- |
| `dj:round:current` | string | ID of the open round, or empty when voting is closed |
| `dj:round:{id}` | hash | `number`, `songIds` (5), `status` (open or closed), `openedAt`, `closedAt`, `closedBy` (votes or deadline), `winnerId` |
| `dj:round:{id}:votes` | hash | song ID → count |
| `dj:round:{id}:first` | hash | `songId:count` → timestamp, used for tie-breaks |
| `dj:round:{id}:voters` | set | device IDs |
| `dj:played` | set | song IDs already on the playlist |
| `dj:pending` | list | winners still waiting to be added to Spotify (retried) |
| `dj:history` | list | closed rounds, newest first, capped at 50 |
| `dj:spotify:refresh` | string | the owner's refresh token |

Voting, checking for 20 and closing all happen in **one Lua script**. Two votes arriving at once therefore can't produce 21 votes or close the round twice. Closing a round pushes its winner to `dj:pending`. The request that closed it then calls Spotify. If that call fails, the next request or the cron retries it.

## API

| Route | Does |
| --- | --- |
| `GET /api/dj/round` | Returns the current round: songs, total votes, deadline and status. It also returns `myVote`, the counts (only after you have voted or the round has closed) and the last 10 winners. |
| `POST /api/dj/vote` `{roundId, songId}` | 200 with the counts. 409 if you already voted, 410 if the round has closed, 429 if rate limited. |
| `GET /api/dj/cron` | Requires `Authorization: Bearer <CRON_SECRET>`. Closes the round at the deadline and retries pending adds. |
| `GET /api/dj/spotify/login`, `/callback` | The owner's one-time authorization |

While its tab is visible, the page asks `GET /api/dj/round` for an update every 10 seconds. No websockets.

## Files

- `src/app/dj/page.tsx` (`noindex`) and `src/components/dj/*`
- `src/app/api/dj/{round,vote,cron,spotify/login,spotify/callback}/route.ts`
- `src/lib/dj/{draw,rounds,time,spotify}.ts`, with unit tests next to them
- `src/data/dj-songs.json` and `scripts/dj-match-spotify.mts`
- `vercel.json` (cron), `.env.example`, `src/lib/env.mts`
- `e2e/dj.spec.ts`
- The privacy policy page needs a line about the `dj_voter` cookie, the hashed IP and the Spotify player.

## Testing

- **Vitest**: the draw rules (no repeats, no duplicate tunes, played songs excluded), tie-breaks, the deadline in Ankara time (including around midnight UTC), the BPM doubling and title normalization.
- **Playwright**: the page renders, the vote flow works with the API mocked, the `/dj` layout holds at 375 px and 1280 px, and the preview loads only on tap.

## Out of scope (v1)

- Drawing by tempo or genre (for example the half-time rules in `create-order-lindy.txt`)
- An admin screen for skipping a song or resetting a round (use the Upstash console)
- Voter accounts and live push updates

## Open questions

Each has a default, which is used if there's no answer.

1. **Reopening**: after 20:00, when does voting open again? Every day at 00:00, or only on event days? *Default: every day at 00:00.*
2. **Playlist**: one playlist that keeps growing, or a new one each day? *Default: one playlist. You clear it by hand.*
3. **Counts before voting**: hide them until you vote, to avoid bandwagon votes? *Default: hidden.*
4. **Who votes**: anyone with the link, or only with an event code? *Default: anyone, limited by cookie and IP.*
5. **Navbar**: link `/dj` in the navbar, or share it only by link or QR code? *Default: link and QR only, `noindex`.*
6. **Order**: does "order" mean that winners are appended in the order their rounds close? *Default: yes.*
7. **Pool filter**: all 3,650 songs, or a filtered set (a BPM range, no songs from `used_songs.csv`)? *Default: all.*
