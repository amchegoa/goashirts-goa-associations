import { readFileSync } from 'node:fs'
import request from 'supertest'
import { afterEach, describe, expect, it } from 'vitest'
import { createApp } from '../server/app'
import { MemoryStore } from '../server/memory'
import { getISTDateString } from '../src/game/daily'

function appWithStore() {
  const store = new MemoryStore()
  return { store, app: createApp(store, { dbMode: 'memory', serveStatic: false }) }
}

describe('v29 reliability', () => {
  afterEach(() => {
    delete process.env.LEADERBOARD_CACHE_TEST
  })

  it('syncs guest solves on password login and ignores duplicates', async () => {
    const { app } = appWithStore()
    const agent = request.agent(app)
    const registered = await agent.post('/api/auth/register').send({
      email: 'guestsync@example.com',
      username: 'guestsync',
      password: 'susegad',
    })
    expect(registered.status).toBe(200)
    expect(registered.body.profile.totalScore).toBe(0)
    await agent.post('/api/auth/logout')

    const guestSolve = {
      puzzleId: 1,
      mode: 'archive',
      istDate: getISTDateString(),
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    }
    const login = await agent.post('/api/auth/login').send({
      email: 'guestsync@example.com',
      password: 'susegad',
      guestProgress: [guestSolve],
    })
    expect(login.status).toBe(200)
    expect(login.body.profile.totalScore).toBe(620)

    await agent.post('/api/auth/logout')
    const again = await agent.post('/api/auth/login').send({
      email: 'guestsync@example.com',
      password: 'susegad',
      guestProgress: [guestSolve],
    })
    expect(again.status).toBe(200)
    expect(again.body.profile.totalScore).toBe(620)
  })

  it('shows a newly registered player and a new score immediately', async () => {
    process.env.LEADERBOARD_CACHE_TEST = '1'
    const { app } = appWithStore()
    const first = request.agent(app)
    const registered = await first.post('/api/auth/register').send({
      email: 'cacheone@example.com',
      username: 'cacheone',
      password: 'susegad',
    })
    expect(registered.status).toBe(200)

    const before = await request(app).get('/api/leaderboard?game=goa-connect&scope=all')
    expect(before.status).toBe(200)
    expect(before.body.rows.some((row: { username: string }) => row.username === 'cacheone')).toBe(true)

    const second = await request(app).post('/api/auth/register').send({
      email: 'cachetwo@example.com',
      username: 'cachetwo',
      password: 'susegad',
    })
    expect(second.status).toBe(200)

    const afterRegister = await request(app).get('/api/leaderboard?game=goa-connect&scope=all')
    expect(afterRegister.body.rows.some((row: { username: string }) => row.username === 'cachetwo')).toBe(true)

    const complete = await first.post('/api/completions').send({
      puzzleId: 1,
      mode: 'archive',
      istDate: getISTDateString(),
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })
    expect(complete.status).toBe(200)
    expect(complete.body.profile.totalScore).toBe(620)

    const afterComplete = await request(app).get('/api/leaderboard?game=goa-connect&scope=all')
    const row = afterComplete.body.rows.find((item: { username: string }) => item.username === 'cacheone')
    expect(row?.score).toBe(620)
  })

  it('ships service worker v29 and does not fall back to HTML for API requests', () => {
    const sw = readFileSync('public/sw.js', 'utf8')
    expect(sw).toContain('goashirts-games-v30')
    expect(sw).toContain('skipWaiting')
    expect(sw).toContain('clients.claim')
    const apiBlock = sw.slice(sw.indexOf('if (isApi(url))'), sw.indexOf('if (isHtml(request, url))'))
    expect(apiBlock).toContain('status: 503')
    expect(apiBlock).toContain('application/json')
    expect(apiBlock).not.toContain("caches.match('/')")
    expect(apiBlock).not.toContain('caches.match(request)')
  })
})
