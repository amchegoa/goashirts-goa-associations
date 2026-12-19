import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '../server/app'
import { MemoryStore } from '../server/memory'

function appWithStore() {
  const store = new MemoryStore()
  return { store, app: createApp(store, { dbMode: 'memory', serveStatic: false }) }
}

describe('auth, completions, cards, and leaderboard', () => {
  it('reports memory health when no database is configured', async () => {
    const { app } = appWithStore()
    const response = await request(app).get('/api/health')
    expect(response.body).toEqual({ ok: true, db: 'memory' })
  })

  it('registers, logs in, mints cards, and ranks the player', async () => {
    const { app, store } = appWithStore()
    const agent = request.agent(app)

    const registered = await agent.post('/api/auth/register').send({
      email: 'Player@Example.com',
      username: '@Patrao',
      password: 'susegad',
      guestProgress: [
        {
          puzzleId: 1,
          mode: 'archive',
          istDate: '2026-12-19',
          mistakes: 0,
          hintsUsed: 0,
          won: true,
        },
      ],
    })
    expect(registered.status).toBe(200)
    expect(registered.body.profile.username).toBe('patrao')
    expect(registered.body.minted[0].rarity).toBe('holo')
    expect(store.transfers).toHaveLength(1)

    await agent.post('/api/auth/logout')
    const denied = await agent.get('/api/auth/me')
    expect(denied.body.profile).toBeNull()

    const login = await agent.post('/api/auth/login').send({
      email: 'player@example.com',
      password: 'susegad',
    })
    expect(login.status).toBe(200)

    const complete = await agent.post('/api/puzzles/complete').send({
      puzzleId: 2,
      mode: 'daily',
      istDate: '2026-12-19',
      mistakes: 1,
      hintsUsed: 0,
      won: true,
    })
    expect(complete.status).toBe(200)
    expect(complete.body.minted[0].rarity).toBe('common')

    const cards = await agent.get('/api/cards/me')
    expect(cards.body.cards.length).toBeGreaterThanOrEqual(2)

    const catalog = await request(app).get('/api/cards/catalog')
    expect(catalog.body.cards).toHaveLength(41)

    const board = await agent.get('/api/leaderboard?scope=alltime')
    expect(board.body.rows[0].username).toBe('patrao')
    expect(board.body.me.rank).toBe(1)
    expect(board.body.rows[0].holoCount).toBe(1)
  })

  it('rejects a second registration with the same username', async () => {
    const { app } = appWithStore()
    await request(app).post('/api/auth/register').send({
      email: 'one@example.com',
      username: 'goaone',
      password: 'susegad',
    })
    const again = await request(app).post('/api/auth/register').send({
      email: 'two@example.com',
      username: 'goaone',
      password: 'susegad',
    })
    expect(again.status).toBe(409)
  })
})
