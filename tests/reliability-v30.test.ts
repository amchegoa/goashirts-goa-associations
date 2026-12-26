import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '../server/app'
import { MemoryStore } from '../server/memory'
import { dailyPuzzleIdForNumber, getDailyPuzzleNumber, getISTDateString } from '../src/game/daily'

function appWithStore() {
  const store = new MemoryStore()
  return { store, app: createApp(store, { dbMode: 'memory', serveStatic: false }) }
}

async function register(app: ReturnType<typeof createApp>, username: string) {
  const agent = request.agent(app)
  const res = await agent.post('/api/auth/register').send({
    email: username + '@example.com',
    username,
    password: 'susegad',
  })
  expect(res.status).toBe(200)
  return agent
}

describe('v30 reliability', () => {
  it('returns the fresh all-time rank after a guest-solve password login merge', async () => {
    process.env.LEADERBOARD_CACHE_TEST = '1'
    try {
      const { app } = appWithStore()
      await register(app, 'rankother')
      const me = await register(app, 'rankme')
      await me.post('/api/auth/logout')
      // Warm the cached All-Time board while both players have 0 points.
      await request(app).get('/api/leaderboard?game=goa-connect&scope=all')

      const login = await me.post('/api/auth/login').send({
        email: 'rankme@example.com',
        password: 'susegad',
        guestProgress: [{ puzzleId: 1, mode: 'archive', istDate: getISTDateString(), mistakes: 0, hintsUsed: 0, won: true }],
      })
      expect(login.status).toBe(200)
      expect(login.body.profile.totalScore).toBe(620)
      const board = await me.get('/api/leaderboard?game=goa-connect&scope=all')
      expect(board.body.currentUser.rank).toBe(1)
      expect(login.body.profile.allTimeRank).toBe(board.body.currentUser.rank)
    } finally {
      delete process.env.LEADERBOARD_CACHE_TEST
    }
  })

  it('returns fresh ranks in the completion response', async () => {
    process.env.LEADERBOARD_CACHE_TEST = '1'
    try {
      const { app } = appWithStore()
      await register(app, 'warmother')
      const me = await register(app, 'warmme')
      await me.get('/api/leaderboard?game=goa-connect&scope=all')
      await me.get('/api/leaderboard?game=goa-connect&scope=daily')

      const starter = await me.post('/api/completions').send({
        puzzleId: 1,
        mode: 'archive',
        istDate: getISTDateString(),
        mistakes: 0,
        hintsUsed: 0,
        won: true,
      })
      expect(starter.status).toBe(200)
      let board = await me.get('/api/leaderboard?game=goa-connect&scope=all')
      expect(board.body.currentUser.rank).toBe(1)
      expect(starter.body.profile.allTimeRank).toBe(1)
      expect(starter.body.allTimeRank).toBe(1)

      const daily = await me.post('/api/completions').send({
        puzzleId: dailyPuzzleIdForNumber(getDailyPuzzleNumber()),
        mode: 'daily',
        istDate: getISTDateString(),
        mistakes: 0,
        hintsUsed: 0,
        won: true,
      })
      expect(daily.status).toBe(200)
      const today = await me.get('/api/leaderboard?game=goa-connect&scope=daily')
      expect(today.body.currentUser.rank).toBe(1)
      expect(daily.body.profile.dailyRank).toBe(1)
      expect(daily.body.dailyRank).toBe(1)
      board = await me.get('/api/leaderboard?game=goa-connect&scope=all')
      expect(daily.body.profile.allTimeRank).toBe(board.body.currentUser.rank)
    } finally {
      delete process.env.LEADERBOARD_CACHE_TEST
    }
  })

  it('counts only players who scored today in scoredPlayers', async () => {
    const { app } = appWithStore()
    await register(app, 'noscore')
    const scorer = await register(app, 'scorer')
    const daily = await scorer.post('/api/completions').send({
      puzzleId: dailyPuzzleIdForNumber(getDailyPuzzleNumber()),
      mode: 'daily',
      istDate: getISTDateString(),
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })
    expect(daily.status).toBe(200)
    const today = await request(app).get('/api/leaderboard?game=goa-connect&scope=daily')
    expect(today.status).toBe(200)
    expect(today.body.totalPlayers).toBe(2)
    expect(today.body.scoredPlayers).toBe(1)
    const all = await request(app).get('/api/leaderboard?game=goa-connect&scope=all')
    expect(all.body.scoredPlayers).toBe(2)
  })
})
