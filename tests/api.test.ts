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
      username: '@GoaPlayer',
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
    expect(registered.body.profile.username).toBe('goaplayer')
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
    expect(board.body.rows[0].username).toBe('goaplayer')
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
    expect(again.body.error).toBe('That username is already taken — try another one.')
  })

  it('rejects a case-insensitive duplicate username', async () => {
    const { app } = appWithStore()
    await request(app).post('/api/auth/register').send({
      email: 'one@example.com',
      username: 'GoaOne',
      password: 'susegad',
    })
    const again = await request(app).post('/api/auth/register').send({
      email: 'two@example.com',
      username: 'goaone',
      password: 'susegad',
    })
    expect(again.status).toBe(409)
    expect(again.body.error).toBe('That username is already taken — try another one.')
  })

  it('updates the player avatar', async () => {
    const { app } = appWithStore()
    const agent = request.agent(app)
    const registered = await agent.post('/api/auth/register').send({
      email: 'avatar@example.com',
      username: 'avatarfan',
      password: 'susegad',
      avatarId: 'scooter',
    })
    expect(registered.body.profile.avatarId).toBe('bot')
    expect(registered.body.profile.coins).toBe(30)

    const updated = await agent.patch('/api/profile/avatar').send({ avatarId: 'lighthouse' })
    expect(updated.status).toBe(200)
    expect(updated.body.profile.avatarId).toBe('crab')
  })

  it('defaults new accounts to the crab avatar and maps legacy palm', async () => {
    const { app } = appWithStore()
    const created = await request(app).post('/api/auth/register').send({
      email: 'crabfan@example.com',
      username: 'crabfan',
      password: 'susegad',
    })
    expect(created.body.profile.avatarId).toBe('crab')

    const legacy = await request(app).post('/api/auth/register').send({
      email: 'legacy@example.com',
      username: 'legacyfan',
      password: 'susegad',
      avatarId: 'palm',
    })
    expect(legacy.body.profile.avatarId).toBe('patrao')

    const portrait = await request(app).post('/api/auth/register').send({
      email: 'surferfan@example.com',
      username: 'surferfan',
      password: 'susegad',
      avatarId: 'surfer',
    })
    expect(portrait.body.profile.avatarId).toBe('shades')
  })

  it('reserves character usernames except for the owner account', async () => {
    const { app, store } = appWithStore()

    for (const username of ['crab', 'Patrao', 'COCO']) {
      const denied = await request(app).post('/api/auth/register').send({
        email: `${username.toLowerCase()}fan@example.com`,
        username,
        password: 'susegad',
      })
      expect(denied.status).toBe(409)
      expect(denied.body.error).toBe('That username is reserved — please pick another!')
    }

    const owner = await request(app).post('/api/auth/register').send({
      email: 'GoAshirts@gmail.com',
      username: 'Patrao',
      password: 'susegad',
    })
    expect(owner.status).toBe(200)
    expect(owner.body.profile.username).toBe('patrao')

    const ownerAgain = request.agent(app)
    const login = await ownerAgain.post('/api/auth/login').send({
      email: 'goashirts@gmail.com',
      password: 'susegad',
    })
    expect(login.status).toBe(200)
    const keep = await ownerAgain.patch('/api/profile/username').send({ username: 'patrao' })
    expect(keep.status).toBe(200)
    expect(keep.body.profile.username).toBe('patrao')

    const player = request.agent(app)
    await player.post('/api/auth/register').send({
      email: 'keeper@example.com',
      username: 'keepergoa',
      password: 'susegad',
    })
    const existing = store.findUserByUsername('keepergoa')
    expect(existing).toBeTruthy()
    existing!.username = 'crab'
    const avatar = await player.patch('/api/profile/avatar').send({ avatarId: 'sun' })
    expect(avatar.status).toBe(200)
    expect(avatar.body.profile.username).toBe('crab')
    expect(avatar.body.profile.avatarId).toBe('sun')

    const blocked = await player.patch('/api/profile/username').send({ username: 'COCO' })
    expect(blocked.status).toBe(409)
    expect(blocked.body.error).toBe('That username is reserved — please pick another!')
  })

  it('awards referral coins once on the first puzzle completion', async () => {
    const { app, store } = appWithStore()
    await request(app).post('/api/auth/register').send({
      email: 'host@example.com',
      username: 'hostgoa',
      password: 'susegad',
    })
    const guest = request.agent(app)
    const registered = await guest.post('/api/auth/register').send({
      email: 'friend@example.com',
      username: 'friendgoa',
      password: 'susegad',
      ref: 'HostGoa',
    })
    expect(registered.status).toBe(200)

    const first = await guest.post('/api/completions').send({
      puzzleId: 3,
      mode: 'archive',
      istDate: '2026-12-19',
      mistakes: 1,
      hintsUsed: 0,
      won: true,
    })
    expect(first.status).toBe(200)
    expect(first.body.referralBonusAwarded).toBe(50)
    expect(first.body.profile.coins).toBe(80)
    expect(store.findUserByUsername('hostgoa')?.coins).toBe(80)

    const again = await guest.post('/api/completions').send({
      puzzleId: 3,
      mode: 'archive',
      istDate: '2026-12-19',
      mistakes: 1,
      hintsUsed: 0,
      won: true,
    })
    expect(again.body.duplicate).toBe(true)
    expect(again.body.referralBonusAwarded).toBe(0)
    expect(store.findUserByUsername('friendgoa')?.coins).toBe(80)
    expect(store.findUserByUsername('hostgoa')?.coins).toBe(80)

    const secondPuzzle = await guest.post('/api/completions').send({
      puzzleId: 4,
      mode: 'archive',
      istDate: '2026-12-19',
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })
    expect(secondPuzzle.body.referralBonusAwarded).toBe(0)
    expect(store.findUserByUsername('friendgoa')?.coins).toBe(80)
  })

  it('returns daily rank after a daily completion', async () => {
    const { app } = appWithStore()
    const agent = request.agent(app)
    await agent.post('/api/auth/register').send({
      email: 'rank@example.com',
      username: 'rankgoa',
      password: 'susegad',
    })
    const complete = await agent.post('/api/completions').send({
      puzzleId: 2,
      mode: 'daily',
      istDate: '2026-12-20',
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })
    expect(complete.body.dailyRank).toBe(1)
    expect(complete.body.dailyTotal).toBe(1)
    expect(complete.body.profile.dailyRank).toBe(1)
    expect(complete.body.profile.coins).toBe(45)
  })

  it('spends coins on extra life, hint, and streak freeze', async () => {
    const { app } = appWithStore()
    const agent = request.agent(app)
    await agent.post('/api/auth/register').send({
      email: 'coins@example.com',
      username: 'coingoa',
      password: 'susegad',
    })

    const life = await agent.post('/api/coins/spend').send({
      item: 'extra_life',
      puzzleId: 2,
      mode: 'daily',
      istDate: '2026-12-20',
    })
    expect(life.status).toBe(200)
    expect(life.body.coins).toBe(5)

    const broke = await agent.post('/api/coins/spend').send({ item: 'extra_hint' })
    expect(broke.status).toBe(400)

    const rich = request.agent(app)
    await rich.post('/api/auth/register').send({
      email: 'rich@example.com',
      username: 'richgoa',
      password: 'susegad',
    })
    const hint = await rich.post('/api/coins/spend').send({ item: 'extra_hint' })
    expect(hint.status).toBe(200)
    expect(hint.body.coins).toBe(15)
    expect(hint.body.hintsBalance).toBe(4)

    const freeze = await rich.post('/api/coins/spend').send({ item: 'streak_freeze' })
    expect(freeze.status).toBe(400)

    const funded = request.agent(app)
    await funded.post('/api/auth/register').send({
      email: 'freeze@example.com',
      username: 'freezegoa',
      password: 'susegad',
    })
    await funded.post('/api/completions').send({
      puzzleId: 2,
      mode: 'daily',
      istDate: '2026-12-20',
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })
    const bought = await funded.post('/api/coins/spend').send({ item: 'streak_freeze' })
    expect(bought.status).toBe(200)
    expect(bought.body.streakFreezes).toBe(1)
    expect(bought.body.coins).toBe(5)
  })

  it('asks guests to sign in before spending coins', async () => {
    const { app } = appWithStore()
    const denied = await request(app).post('/api/coins/spend').send({ item: 'extra_hint' })
    expect(denied.status).toBe(401)
  })
})
