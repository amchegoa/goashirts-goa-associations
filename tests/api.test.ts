import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '../server/app'
import { addDaysISO, istMonthStart, istWeekStart } from '../server/leaderboard'
import { MemoryStore } from '../server/memory'
import { getDailyPuzzle, getDailyPuzzleForDate, getISTDateString, shiftIstDate } from '../src/game/daily'

function appWithStore(options?: { googleVerifier?: (credential: string) => Promise<{ sub: string; email: string; emailVerified: boolean; name: string }> }) {
  const store = new MemoryStore()
  return { store, app: createApp(store, { dbMode: 'memory', serveStatic: false, googleVerifier: options?.googleVerifier }) }
}

function cookieValue(response: { headers: Record<string, unknown> }, name: string): string {
  const raw = response.headers['set-cookie']
  const cookies = Array.isArray(raw) ? raw : raw ? [String(raw)] : []
  const match = [...cookies].reverse().find((cookie) => cookie.startsWith(`${name}=`))
  return match ? match.split(';')[0] : ''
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

    // Starter #2 always has a collectible card (GS-P02). Today's daily rotates past the
    // 36 card puzzles (e.g. daily #38), so it cannot be relied on to mint a card.
    const complete = await agent.post('/api/puzzles/complete').send({
      puzzleId: 2,
      mode: 'archive',
      istDate: getISTDateString(),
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

  it('accepts a 14-character username and rejects a 15-character username', async () => {
    const { app } = appWithStore()
    const accepted = await request(app).post('/api/auth/register').send({
      email: 'fourteen@example.com',
      username: 'abcdefghijklmn',
      password: 'susegad',
    })
    expect(accepted.status).toBe(200)
    expect(accepted.body.profile.username).toBe('abcdefghijklmn')

    const rejected = await request(app).post('/api/auth/register').send({
      email: 'fifteen@example.com',
      username: 'abcdefghijklmno',
      password: 'susegad',
    })
    expect(rejected.status).toBe(400)
    expect(rejected.body.error).toContain('3–14')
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

  it('reserves brand and bestseller usernames except for the owner account', async () => {
    const { app } = appWithStore()
    const reserved = ['susegad', 'tavnas', 'malkiryad', 'goashirts']

    for (const username of reserved) {
      const denied = await request(app).post('/api/auth/register').send({
        email: `${username}fan@example.com`,
        username,
        password: 'susegad',
      })
      expect(denied.status).toBe(409)
      expect(denied.body.error).toBe('That username is reserved — please pick another!')
    }

    const owner = request.agent(app)
    const registered = await owner.post('/api/auth/register').send({
      email: 'GoAshirts@gmail.com',
      username: 'Susegad',
      password: 'susegad',
    })
    expect(registered.status).toBe(200)
    expect(registered.body.profile.username).toBe('susegad')

    for (const username of ['tavnas', 'malkiryad', 'goashirts']) {
      const claimed = await owner.patch('/api/profile/username').send({ username })
      expect(claimed.status).toBe(200)
      expect(claimed.body.profile.username).toBe(username)
    }

    const player = request.agent(app)
    await player.post('/api/auth/register').send({
      email: 'brandfan@example.com',
      username: 'brandfan',
      password: 'susegad',
    })
    const blocked = await player.patch('/api/profile/username').send({ username: 'GoaShirts' })
    expect(blocked.status).toBe(409)
    expect(blocked.body.error).toBe('That username is reserved — please pick another!')
  })

  it('frees other Goan words so players can claim them, while flagship names stay reserved', async () => {
    const { app } = appWithStore()
    const freed = ['nuste', 'moga', 'piso', 'modak', 'mankurad', 'goan', 'goemkar', 'goa']
    for (const username of freed) {
      const claimed = await request(app).post('/api/auth/register').send({
        email: `${username}player@example.com`,
        username,
        password: 'susegad',
      })
      expect(claimed.status).toBe(200)
      expect(claimed.body.profile.username).toBe(username)
    }

    for (const username of ['xacuti', 'bebdo', 'bhatkar', 'makad', 'goagrid']) {
      const denied = await request(app).post('/api/auth/register').send({
        email: `${username}fan2@example.com`,
        username,
        password: 'susegad',
      })
      expect(denied.status).toBe(409)
      expect(denied.body.error).toBe('That username is reserved — please pick another!')
    }
  })

  it('awards referral coins once on the first puzzle completion', async () => {
    const { app, store } = appWithStore()
    await request(app).post('/api/auth/register').set('X-Forwarded-For', '203.0.113.10').send({
      email: 'host@example.com',
      username: 'hostgoa',
      password: 'susegad',
    })
    const guest = request.agent(app)
    const registered = await guest.post('/api/auth/register').set('X-Forwarded-For', '203.0.113.20').send({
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
      puzzleId: getDailyPuzzle().id,
      mode: 'daily',
      istDate: getISTDateString(),
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })
    expect(complete.body.dailyRank).toBe(1)
    expect(complete.body.dailyTotal).toBe(1)
    expect(complete.body.profile.dailyRank).toBe(1)
    expect(complete.body.profile.coins).toBe(45)
  })

  it('rejects future dailies and accepts an unlocked past daily as archive', async () => {
    const { app } = appWithStore()
    const agent = request.agent(app)
    await agent.post('/api/auth/register').send({
      email: 'future@example.com',
      username: 'futuregoa',
      password: 'susegad',
    })
    const tomorrow = shiftIstDate(getISTDateString(), 1)
    const future = await agent.post('/api/completions').send({
      puzzleId: getDailyPuzzleForDate(tomorrow).id,
      mode: 'daily',
      istDate: tomorrow,
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })
    expect(future.status).toBe(403)

    const yesterday = shiftIstDate(getISTDateString(), -1)
    const past = await agent.post('/api/completions').send({
      puzzleId: getDailyPuzzleForDate(yesterday).id,
      mode: 'archive',
      istDate: yesterday,
      mistakes: 1,
      hintsUsed: 0,
      won: true,
    })
    expect(past.status).toBe(200)

    const guest = await request(app).post('/api/daily/guest-attempt').send({ istDate: tomorrow })
    expect(guest.status).toBe(403)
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
      puzzleId: getDailyPuzzle().id,
      mode: 'daily',
      istDate: getISTDateString(),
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

    const freeHintSolve = request.agent(app)
    await freeHintSolve.post('/api/auth/register').send({
      email: 'freehint@example.com',
      username: 'freehint',
      password: 'susegad',
    })
    const freeComplete = await freeHintSolve.post('/api/completions').send({
      puzzleId: 4,
      mode: 'archive',
      istDate: '2026-12-20',
      mistakes: 1,
      hintsUsed: 1,
      bankedHintsUsed: 0,
      won: true,
    })
    expect(freeComplete.status).toBe(200)
    expect(freeComplete.body.profile.hintsBalance).toBe(3)

    const freeze = await rich.post('/api/coins/spend').send({ item: 'streak_freeze' })
    expect(freeze.status).toBe(400)

    const funded = request.agent(app)
    await funded.post('/api/auth/register').send({
      email: 'freeze@example.com',
      username: 'freezegoa',
      password: 'susegad',
    })
    await funded.post('/api/completions').send({
      puzzleId: getDailyPuzzle().id,
      mode: 'daily',
      istDate: getISTDateString(),
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })
    const bought = await funded.post('/api/coins/spend').send({ item: 'streak_freeze' })
    expect(bought.status).toBe(200)
    expect(bought.body.streakFreezes).toBe(1)
    expect(bought.body.coins).toBe(5)
  })

  it('summarizes invited friends and referral coins for the signed-in host', async () => {
    const { app } = appWithStore()
    await request(app)
      .post('/api/auth/register')
      .set('X-Forwarded-For', '203.0.113.40')
      .send({ email: 'invitehost@example.com', username: 'invitehost', password: 'susegad' })
    const friend = request.agent(app)
    await friend
      .post('/api/auth/register')
      .set('X-Forwarded-For', '203.0.113.41')
      .send({
        email: 'invitefriend@example.com',
        username: 'invitefriend',
        password: 'susegad',
        ref: 'invitehost',
      })
    await friend.post('/api/completions').send({
      puzzleId: 3,
      mode: 'archive',
      istDate: '2026-12-19',
      mistakes: 1,
      hintsUsed: 0,
      won: true,
    })

    const host = request.agent(app)
    await host.post('/api/auth/login').send({ email: 'invitehost@example.com', password: 'susegad' })
    const summary = await host.get('/api/referrals/me')
    expect(summary.status).toBe(200)
    expect(summary.body.friendsInvited).toBe(1)
    expect(summary.body.coinsEarned).toBe(50)
    expect(summary.body.username).toBe('invitehost')

    const guest = await request(app).get('/api/referrals/me')
    expect(guest.status).toBe(401)
  })

  it('asks guests to sign in before spending coins', async () => {
    const { app } = appWithStore()
    const denied = await request(app).post('/api/coins/spend').send({ item: 'extra_hint' })
    expect(denied.status).toBe(401)
  })

  it('blocks referral coins for the same device or IP and awards them otherwise', async () => {
    const { app, store } = appWithStore()

    const hostSame = await request(app)
      .post('/api/auth/register')
      .set('X-Forwarded-For', '198.51.100.10')
      .send({ email: 'samehost@example.com', username: 'samehost', password: 'susegad' })
    const hostDevice = cookieValue(hostSame, 'gs_device')
    const friendSame = request.agent(app)
    await friendSame
      .post('/api/auth/register')
      .set('Cookie', hostDevice)
      .set('X-Forwarded-For', '198.51.100.11')
      .send({
        email: 'samefriend@example.com',
        username: 'samefriend',
        password: 'susegad',
        ref: 'samehost',
      })
    const blockedDevice = await friendSame.post('/api/completions').send({
      puzzleId: 5,
      mode: 'archive',
      istDate: '2026-12-19',
      mistakes: 1,
      hintsUsed: 0,
      won: true,
    })
    expect(blockedDevice.body.referralBonusAwarded).toBe(0)
    expect(store.findUserByUsername('samefriend')?.referralRewarded).toBe(true)
    expect(store.findUserByUsername('samehost')?.coins).toBe(30)
    expect(store.findUserByUsername('samefriend')?.coins).toBe(30)

    await request(app)
      .post('/api/auth/register')
      .set('X-Forwarded-For', '198.51.100.30')
      .send({ email: 'iphost@example.com', username: 'iphost', password: 'susegad' })
    const ipFriend = request.agent(app)
    await ipFriend
      .post('/api/auth/register')
      .set('X-Forwarded-For', '198.51.100.30')
      .send({
        email: 'ipfriend@example.com',
        username: 'ipfriend',
        password: 'susegad',
        ref: 'iphost',
      })
    const blockedIp = await ipFriend.post('/api/completions').send({
      puzzleId: 6,
      mode: 'archive',
      istDate: '2026-12-19',
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })
    expect(blockedIp.body.referralBonusAwarded).toBe(0)
    expect(store.findUserByUsername('iphost')?.coins).toBe(30)

    await request(app)
      .post('/api/auth/register')
      .set('X-Forwarded-For', '198.51.100.40')
      .send({ email: 'okhost@example.com', username: 'okhost', password: 'susegad' })
    const okFriend = request.agent(app)
    await okFriend
      .post('/api/auth/register')
      .set('X-Forwarded-For', '198.51.100.41')
      .send({
        email: 'okfriend@example.com',
        username: 'okfriend',
        password: 'susegad',
        ref: 'okhost',
      })
    const awarded = await okFriend.post('/api/completions').send({
      puzzleId: 7,
      mode: 'archive',
      istDate: '2026-12-19',
      mistakes: 1,
      hintsUsed: 0,
      won: true,
    })
    expect(awarded.body.referralBonusAwarded).toBe(50)
    expect(store.findUserByUsername('okhost')?.coins).toBe(80)
    expect(store.findUserByUsername('okfriend')?.coins).toBe(80)
  })

  it('records a second daily attempt on the same device as unranked practice', async () => {
    const { app, store } = appWithStore()
    const first = request.agent(app)
    const registered = await first.post('/api/auth/register').send({
      email: 'firstdaily@example.com',
      username: 'firstdaily',
      password: 'susegad',
    })
    const device = cookieValue(registered, 'gs_device')
    const ranked = await first.post('/api/completions').send({
      puzzleId: getDailyPuzzle().id,
      mode: 'daily',
      istDate: getISTDateString(),
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })
    expect(ranked.body.ranked).toBe(true)
    expect(ranked.body.profile.totalScore).toBeGreaterThan(0)

    const second = request.agent(app)
    await second
      .post('/api/auth/register')
      .set('Cookie', device)
      .send({ email: 'altdaily@example.com', username: 'altdaily', password: 'susegad' })
    const practice = await second.post('/api/completions').send({
      puzzleId: getDailyPuzzle().id,
      mode: 'daily',
      istDate: getISTDateString(),
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })
    expect(practice.body.ranked).toBe(false)
    expect(practice.body.profile.totalScore).toBe(0)
    expect(store.findUserByUsername('altdaily')?.totalScore).toBe(0)

    const board = await first.get('/api/leaderboard?scope=daily')
    const altRow = board.body.rows.find((row: { username: string }) => row.username === 'altdaily')
    expect(altRow.score).toBe(0)
    const allTime = await first.get('/api/leaderboard?scope=alltime')
    const altAllTime = allTime.body.rows.find((row: { username: string }) => row.username === 'altdaily')
    expect(altAllTime.score).toBe(0)
  })

  it('treats a later account on a guest-played device as unranked, but ranks the signup sync', async () => {
    const { app, store } = appWithStore()
    const guest = await request(app).post('/api/daily/guest-attempt').send({ istDate: getISTDateString() })
    expect(guest.status).toBe(200)
    const device = cookieValue(guest, 'gs_device')

    const synced = request.agent(app)
    const created = await synced
      .post('/api/auth/register')
      .set('Cookie', device)
      .send({
        email: 'syncdaily@example.com',
        username: 'syncdaily',
        password: 'susegad',
        guestProgress: [
          {
            puzzleId: getDailyPuzzle().id,
            mode: 'daily',
            istDate: getISTDateString(),
            mistakes: 0,
            hintsUsed: 0,
            won: true,
          },
        ],
      })
    expect(created.status).toBe(200)
    expect(store.findUserByUsername('syncdaily')?.totalScore).toBeGreaterThan(0)

    const laterGuest = await request(app)
      .post('/api/daily/guest-attempt')
      .set('Cookie', device)
      .send({ istDate: getISTDateString() })
    expect(laterGuest.status).toBe(200)

    const spoiler = request.agent(app)
    await spoiler
      .post('/api/auth/register')
      .set('Cookie', device)
      .send({ email: 'spoil@example.com', username: 'spoilgoa', password: 'susegad' })
    const spoiled = await spoiler.post('/api/completions').send({
      puzzleId: getDailyPuzzle().id,
      mode: 'daily',
      istDate: getISTDateString(),
      mistakes: 1,
      hintsUsed: 0,
      won: true,
    })
    expect(spoiled.body.ranked).toBe(false)
    expect(store.findUserByUsername('spoilgoa')?.totalScore).toBe(0)
  })

  it('links Google sign-in and finishes new Google accounts', async () => {
    const identities: Record<string, { sub: string; email: string; emailVerified: boolean; name: string }> = {
      existing: { sub: 'google-existing', email: 'linked@example.com', emailVerified: true, name: 'Linked Player' },
      newbie: { sub: 'google-new', email: 'newbie@example.com', emailVerified: true, name: 'New Player' },
      reserved: { sub: 'google-reserved', email: 'reserved@example.com', emailVerified: true, name: 'Reserved Player' },
    }
    const { app, store } = appWithStore({
      googleVerifier: async (credential) => {
        const identity = identities[credential]
        if (!identity) throw new Error('Google sign-in could not be verified.')
        return identity
      },
    })

    await request(app).post('/api/auth/register').send({
      email: 'linked@example.com',
      username: 'linkedgoa',
      password: 'susegad',
    })
    const linked = request.agent(app)
    const existing = await linked.post('/api/auth/google').send({ credential: 'existing' })
    expect(existing.status).toBe(200)
    expect(existing.body.profile.username).toBe('linkedgoa')
    expect(store.findUserByEmail('linked@example.com')?.googleSub).toBe('google-existing')
    expect(store.findUserByEmail('linked@example.com')?.emailVerified).toBe(true)

    const pending = await request(app).post('/api/auth/google').send({ credential: 'newbie' })
    expect(pending.status).toBe(200)
    expect(pending.body.needsUsername).toBe(true)
    expect(pending.body.suggestedUsername).toMatch(/^[a-z0-9_]{3,14}$/)

    const created = await request(app).post('/api/auth/google').send({
      credential: 'newbie',
      username: 'newgoogle',
      avatarId: 'turtle',
    })
    expect(created.status).toBe(200)
    expect(created.body.profile.username).toBe('newgoogle')
    expect(created.body.profile.avatarId).toBe('turtle')
    expect(store.findUserByEmail('newbie@example.com')?.emailVerified).toBe(true)

    const blocked = await request(app).post('/api/auth/google').send({
      credential: 'reserved',
      username: 'Patrao',
      avatarId: 'crab',
    })
    expect(blocked.status).toBe(409)
    expect(blocked.body.error).toBe('That username is reserved — please pick another!')
  })

  it('ranks daily, weekly, monthly, and all-time boards and pins the current user', async () => {
    const { app } = appWithStore()
    const today = getISTDateString()
    const weekStart = istWeekStart(today)
    const beforeWeek = addDaysISO(weekStart, -1)
    const monthStart = istMonthStart(today)

    const leader = request.agent(app)
    await leader.post('/api/auth/register').send({
      email: 'leader@example.com',
      username: 'leadergoa',
      password: 'susegad',
      avatarId: 'sun',
    })
    const runner = request.agent(app)
    await runner.post('/api/auth/register').send({
      email: 'runner@example.com',
      username: 'runnergoa',
      password: 'susegad',
      avatarId: 'fish',
    })
    const earlier = request.agent(app)
    await earlier.post('/api/auth/register').send({
      email: 'earlier@example.com',
      username: 'earliergoa',
      password: 'susegad',
    })

    const top = await leader.post('/api/completions').send({
      puzzleId: getDailyPuzzle().id,
      mode: 'daily',
      istDate: today,
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })
    const second = await runner.post('/api/completions').send({
      puzzleId: getDailyPuzzle().id,
      mode: 'daily',
      istDate: today,
      mistakes: 2,
      hintsUsed: 0,
      won: true,
    })
    await earlier.post('/api/completions').send({
      puzzleId: 4,
      mode: 'archive',
      istDate: beforeWeek,
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })

    const daily = await leader.get('/api/leaderboard?scope=daily')
    expect(daily.body.scope).toBe('daily')
    expect(daily.body.periodLabel).toMatch(/^Today · /)
    expect(daily.body.totalPlayers).toBe(3)
    expect(daily.body.rows[0].username).toBe('leadergoa')
    expect(daily.body.rows[0].isCurrentUser).toBe(true)
    expect(daily.body.currentUserRank.rank).toBe(1)
    expect(daily.body.currentUserRank.pointsToNext).toBeNull()
    expect(daily.body.rows.find((row: { username: string }) => row.username === 'earliergoa').score).toBe(0)

    const runnerDaily = await runner.get('/api/leaderboard?scope=daily')
    expect(runnerDaily.body.currentUserRank.rank).toBe(2)
    expect(runnerDaily.body.currentUserRank.pointsToNext).toBe(top.body.profile.totalScore - second.body.profile.totalScore)
    expect(runnerDaily.body.currentUserRank.pointsToNext).toBeGreaterThan(0)

    const weekly = await earlier.get('/api/leaderboard?scope=weekly')
    expect(weekly.body.scope).toBe('weekly')
    expect(weekly.body.periodLabel).toBe('This Week (Mon–Sun)')
    expect(weekly.body.rows.find((row: { username: string }) => row.username === 'earliergoa').score).toBe(0)
    expect(weekly.body.rows[0].username).toBe('leadergoa')

    const monthly = await earlier.get('/api/leaderboard?scope=monthly')
    expect(monthly.body.periodLabel).toMatch(/^[A-Z][a-z]+ \d{4}$/)
    const earlierMonthly = monthly.body.rows.find((row: { username: string }) => row.username === 'earliergoa')
    if (beforeWeek >= monthStart) {
      expect(earlierMonthly.score).toBeGreaterThan(0)
    } else {
      expect(earlierMonthly.score).toBe(0)
    }

    const allTime = await earlier.get('/api/leaderboard?scope=alltime')
    expect(allTime.body.periodLabel).toBe('All Time')
    expect(allTime.body.rows.find((row: { username: string }) => row.username === 'earliergoa').score).toBeGreaterThan(0)
    expect(allTime.body.currentUserRank.username).toBe('earliergoa')
  })

  it('excludes unranked completions and reports a rank outside the top 50', async () => {
    const { app, store } = appWithStore()
    const today = getISTDateString()
    const first = request.agent(app)
    const registered = await first.post('/api/auth/register').send({
      email: 'rankedone@example.com',
      username: 'rankedone',
      password: 'susegad',
    })
    const device = cookieValue(registered, 'gs_device')
    await first.post('/api/completions').send({
      puzzleId: getDailyPuzzle().id,
      mode: 'daily',
      istDate: today,
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })

    const practice = request.agent(app)
    await practice
      .post('/api/auth/register')
      .set('Cookie', device)
      .send({ email: 'practiceone@example.com', username: 'practiceone', password: 'susegad' })
    const spoiled = await practice.post('/api/completions').send({
      puzzleId: getDailyPuzzle().id,
      mode: 'daily',
      istDate: today,
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })
    expect(spoiled.body.ranked).toBe(false)

    for (let index = 0; index < 51; index += 1) {
      const username = `seat${String(index).padStart(2, '0')}`
      const agent = request.agent(app)
      await agent.post('/api/auth/register').send({
        email: `${username}@example.com`,
        username,
        password: 'susegad',
      })
      await agent.post('/api/completions').send({
        puzzleId: 8,
        mode: 'archive',
        istDate: today,
        mistakes: 1,
        hintsUsed: 0,
        won: true,
      })
    }

    const board = await practice.get('/api/leaderboard?scope=alltime')
    expect(board.body.rows).toHaveLength(50)
    expect(board.body.rows.find((row: { username: string }) => row.username === 'practiceone')).toBeUndefined()
    expect(board.body.totalPlayers).toBe(53)
    expect(board.body.currentUserRank.rank).toBe(53)
    expect(board.body.currentUserRank.totalPlayers).toBe(53)
    expect(board.body.currentUserRank.username).toBe('practiceone')
    expect(store.findUserByUsername('practiceone')?.totalScore).toBe(0)

    const daily = await practice.get('/api/leaderboard?scope=daily')
    expect(daily.body.rows.find((row: { username: string }) => row.username === 'practiceone').score).toBe(0)
    const weekly = await practice.get('/api/leaderboard?scope=weekly')
    expect(weekly.body.currentUserRank.score).toBe(0)
    const monthly = await practice.get('/api/leaderboard?scope=monthly')
    expect(monthly.body.currentUserRank.score).toBe(0)
  })
})
