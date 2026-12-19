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
