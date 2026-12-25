# Sittuyin online server

Two-player rooms over WebSocket. One player creates a room and sends the link or six-character code; the other joins. Red arranges first, then Black, as in the app. The server checks every arrangement and move with the app's own `sittuyin/js/engine.js`.

A player who loses the connection or reloads returns to the same seat. **Rooms are kept in memory: restarting or redeploying the server ends the games in progress, and it must run as a single instance.** There are no clocks, accounts or saved games yet.

## Run locally

```
cd server && npm install && npm start      # game server on port 8787
npx http-server sittuyin -p 8080 -c-1      # the app, from the repository root
```

Open http://localhost:8080 in two different browsers, or one normal and one private window: two tabs of one browser share a seat. Tests: `cd server && npm test`.

## Deploy the server on Railway

1. New project, deploy from this GitHub repository. In the service's settings choose the branch `staging` and leave the root directory empty, so the `Dockerfile` at the top of the repository is used.
2. Healthcheck path: `/health`. Replicas: 1.
3. Watch paths, so that app-only changes do not restart the server: `/server/**`, `/sittuyin/js/engine.js`, `/Dockerfile`.
4. Variable `ALLOWED_ORIGINS`: the sites that may connect, separated by commas, for example `https://staging.sittuyin.org,https://*.vercel.app`.
5. Networking: generate a domain.

## Deploy the app on Vercel

1. Import this GitHub repository. `vercel.json` sets the build and the output folder.
2. Environment variable `SITTUYIN_SERVER`, for Preview: `wss://` followed by the Railway domain. Without it the app hides online play. Redeploy after changing it.
3. Preview links ask for a Vercel login by default. To let a friend test, turn off Vercel Authentication under Deployment Protection, or send a shareable link.

GitHub Pages has no server address, so online play stays hidden there.

## Releasing the app

Files on `staging` use version tags from `v=100` up, to keep them apart from the numbers used on `main`.
