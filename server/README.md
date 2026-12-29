# Sittuyin online server

Two-player rooms over WebSocket. One player creates a room and sends the link or six-character code; the other joins. Red arranges first, then Black, as in the app. The server checks every arrangement and move with the app's own `sittuyin/js/engine.js`.

A player who loses the connection or reloads returns to the same seat. **Rooms are kept in memory: restarting or redeploying the server ends the games in progress, and it must run as a single instance.**

## Accounts, matching and XP

Signing in with Google is needed only to play random opponents. The database holds four tables about players (`store.js`):

- `players`: a random id, a one-way hash of the Google account id, the chosen nickname, XP
- `sessions`: a hash of each sign-in token, the player and an expiry date 60 days ahead
- `progress`: the lessons finished and puzzles solved
- `saved_games`: the finished games of each player (at most 20,000, `GAMES_KEPT` in `saved.js`), with an online opponent's nickname

A fifth table, `daily_totals`, holds plain counts per day for the stats page (`totals.js`), not linked to any player.

The app sends progress and games to `POST /sync` (`accounts.js`, `saved.js`; the device's side is `sittuyin/js/sync.js`). Lessons and puzzles from all devices are added together. New tables are made when the server starts.

Email addresses, real names, photos and IP addresses are not stored. **Delete account** in the app removes the player and everything of theirs in these tables at once. `sittuyin/privacy.html` tells players the same; keep the two in step.

Random opponents are matched by level, which comes from XP. The nearest player within one level is chosen at once; the accepted distance grows by one level for every 5 seconds of waiting, and after 30 seconds anyone will do (`MATCH` in `server.js`).

Matched games give each player 10 minutes plus 5 seconds per move, and 3 minutes to arrange (`TIMES` in `room.js`). A player who is disconnected for 90 seconds loses. The creator of a friend game chooses 5, 10 or 30 minutes, or no clock. A win gives 30 XP, a draw 15, a loss 10 (`XP`). A game under 10 moves in total gives none, and leaving a game gives the leaver none. Friend games give no XP, so XP cannot be collected with a second device.

## Run locally

```
cd server && npm install && npm start      # game server on port 8787
npx http-server sittuyin -p 8080 -c-1      # the app, from the repository root
```

Open http://localhost:8080 in two different browsers, or one normal and one private window: two tabs of one browser share a seat. Tests: `cd server && npm test`; set `TEST_DATABASE_URL` to an empty Postgres database to test that too.

For accounts, start the server with `DATABASE_URL=memory` and `GOOGLE_CLIENT_ID=<your client id>`, and add `http://localhost` and `http://localhost:8080` to the client's JavaScript origins.

## Deploy the server on Railway

1. New project, deploy from this GitHub repository. In the service's settings choose the branch `staging` and leave the root directory empty, so the `Dockerfile` at the top of the repository is used.
2. Healthcheck path: `/health`. Replicas: 1.
3. Watch paths, so that app-only changes do not restart the server: `/server/**`, `/sittuyin/js/engine.js`, `/Dockerfile`.
4. Variable `ALLOWED_ORIGINS`: the sites that may connect, separated by commas, for example `https://staging.sittuyin.org,https://*.vercel.app`.
5. Networking: generate a domain.
6. For accounts, add a PostgreSQL database to the same project, then give the server two more variables: `DATABASE_URL` = `${{Postgres.DATABASE_URL}}` (use the database service's name) and `GOOGLE_CLIENT_ID` from the next section. The tables are made on the first start. Without both variables, sign-in and random matching stay hidden.

## Stats page

`/stats.html` in the app shows the daily totals: games started and finished, how they ended, Red and Black wins, busiest hours, waiting times and accounts. It also shows games against the computer, lessons and puzzles, which the app counts on the device and sends to `POST /count` without an account (`sittuyin/js/counts.js`). Each message has a random id of its own, so that one sent twice is counted once; the ids are kept only in memory. Days are in Myanmar time. It opens only with the key in the server variable `STATS_KEY`: 20 to 100 letters, digits, `-` or `_`, for example from `openssl rand -hex 24`. Without the variable the totals are still counted, but the page cannot be opened. To lock out everyone who has the key, change it.

Visits, countries and devices come from Vercel Web Analytics. Turn it on in the Vercel project under Analytics, then redeploy. `tools/write-config.js` adds it to the live site only, and leaves out everything after `?` or `#` in the address, as room codes are there.

## Google Sign-In

1. In Google Cloud Console, open Google Auth Platform and create a project. On Branding, fill in the app name and support email. Once the domain is ready, add the homepage and `/privacy.html` links.
2. Clients, Create client, type **Web application**. Under Authorized JavaScript origins add each address players use, without a path: the fixed Vercel address of the `staging` branch and later `https://sittuyin.org`. Google does not accept `*`, so the changing per-deployment Vercel links cannot sign in.
3. Copy the client ID to `GOOGLE_CLIENT_ID` on Railway. The client secret is not used.
4. While the app is in testing, only the test users listed under Audience can sign in. Publish it there before launch.

Google refuses to sign people in inside the built-in browsers of apps such as Facebook and Messenger. Friend games work there, as they need no account.

## Deploy the app on Vercel

1. Import this GitHub repository. `vercel.json` sets the build and the output folder.
2. Environment variable `SITTUYIN_SERVER`, for Preview: `wss://` followed by the Railway domain. Without it the app hides online play. Redeploy after changing it.
3. Preview links ask for a Vercel login by default. To let a friend test, turn off Vercel Authentication under Deployment Protection, or send a shareable link.

## The old address on GitHub Pages

https://theananda.github.io/myanmar-chess/sittuyin/ is published from the branch `github-pages`, which holds the same files as `main`. There `config.js` turns on the message that the app is moving, and its button takes the player's progress to www.sittuyin.org in the link (`move.js`). Invitation links made there already use the new address. `https://theananda.github.io` must be in `ALLOWED_ORIGINS`, and in the Google client's JavaScript origins for sign-in.

## Releasing the app

Files on `staging` use version tags from `v=100` up, to keep them apart from the numbers used on `main`.
