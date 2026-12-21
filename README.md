# goashirts · Goa Associations

A mobile-first Goa word-association puzzle with serialized collectible cards, accounts, a card binder, and daily plus all-time leaderboards.

## Play

- Guests can jump straight into Puzzle #1 or the Daily Puzzle.
- Daily puzzles follow the `Asia/Kolkata` calendar.
- 36 archive boards cover beaches, kitchens, festivals, Konkani, hinterlands, and goashirts tees.
- Wins mint Common or Holo Rare cards. Chapter clears, a 7-day streak, and all 36 boards mint Gold Cards.

## Full-stack

```bash
npm install
npm test
npm run build
npm start
```

`npm start` serves the API and the built frontend on `PORT` (default 3000).

Set `DATABASE_URL` or `NEON_DATABASE_URL` for Neon Postgres. Without a database URL, the server uses an in-memory store. Set `SESSION_SECRET` in production.

Optional later: `GOOGLE_CLIENT_ID` shows the Google sign-in hook.

## Render

Create one Web Service:

- Build: `npm install && npm run build`
- Start: `npm start`
- Env: `DATABASE_URL`, `SESSION_SECRET`

## VPS (Docker)

`deploy/` runs the game and its own Postgres on a server that already has Docker and a Caddy web server.

1. Create the network once: `docker network create goashirts-web`, and connect Caddy to it.
2. Copy `deploy/env.example` to `/opt/goashirts/.env` (mode 600) and fill it in.
3. Add `deploy/Caddyfile.goashirts` to the server's Caddyfile and reload Caddy.
4. Copy `deploy/compose.yml` to `/opt/goashirts/` and install `deploy/goa-deploy` as `/usr/local/bin/goa-deploy`. Later changes to these two files are also copied by hand; a deploy only changes the image.

Every push to `v2` is tested, built and deployed by `.github/workflows/deploy.yml`. If the new version is not healthy, the server returns to the previous one. The secrets it needs are listed in that file. To deploy by hand: `GOA_SSH="ssh -i KEYFILE user@server" deploy/deploy.sh`.

`deploy/goa-backup.*` is a nightly encrypted database backup (needs `age` and `rclone` on the server, settings in `/etc/goashirts/backup.env`).
