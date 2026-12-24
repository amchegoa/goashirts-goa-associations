import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '../server/app'
import { MemoryStore } from '../server/memory'
import { getDailyPuzzle, getISTDateString } from '../src/game/daily'

function makeApp() {
  const store = new MemoryStore()
  const app = createApp(store, { dbMode: 'memory', serveStatic: false })
  return { store, app }
}

async function registerPlayer(
  app: ReturnType<typeof createApp>,
  username: string,
  email = `${username}@example.com`,
) {
  const agent = request.agent(app)
  const res = await agent.post('/api/auth/register').send({
    email,
    username,
    password: 'susegad123',
  })
  expect(res.status).toBe(200)
  return { agent, profile: res.body.profile }
}

describe('social profiles, follows, search, reports, and per-game leaderboard', () => {
  it('supports follow, unfollow, idempotency, self-follow rejection, mutuals, and follow lists', async () => {
    const { app } = makeApp()
    const { agent: a } = await registerPlayer(app, 'panjim_ace')
    const { agent: b } = await registerPlayer(app, 'anjuna_fox')
    const { agent: c } = await registerPlayer(app, 'margao_owl')

    // Guest cannot follow
    expect((await request(app).post('/api/players/panjim_ace/follow')).status).toBe(401)

    // Self-follow rejected
    expect((await a.post('/api/players/panjim_ace/follow')).status).toBe(400)
    expect((await a.delete('/api/players/panjim_ace/follow')).status).toBe(400)

    // Unknown user -> 404
    expect((await a.post('/api/players/nobody_here/follow')).status).toBe(404)

    // A follows B
    const f1 = await a.post('/api/players/anjuna_fox/follow')
    expect(f1.status).toBe(200)
    expect(f1.body).toEqual({
      isFollowing: true,
      followsYou: false,
      isMutual: false,
      followersCount: 1,
      followingCount: 0,
    })

    // Idempotent repeat follow
    const f1Again = await a.post('/api/players/anjuna_fox/follow')
    expect(f1Again.status).toBe(200)
    expect(f1Again.body.followersCount).toBe(1)

    // B follows A -> mutual!
    const f2 = await b.post('/api/players/panjim_ace/follow')
    expect(f2.status).toBe(200)
    expect(f2.body).toEqual({
      isFollowing: true,
      followsYou: true,
      isMutual: true,
      followersCount: 1,
      followingCount: 1,
    })

    // C follows B
    await c.post('/api/players/anjuna_fox/follow')

    // Own profile/details returns follower and following counts
    const detailsA = await a.get('/api/profile/details')
    expect(detailsA.status).toBe(200)
    expect(detailsA.body.followersCount).toBe(1)
    expect(detailsA.body.followingCount).toBe(1)

    // Followers & following lists
    const bFollowers = await a.get('/api/players/anjuna_fox/followers')
    expect(bFollowers.status).toBe(200)
    expect(bFollowers.body.players.map((p: { username: string }) => p.username).sort()).toEqual([
      'margao_owl',
      'panjim_ace',
    ])
    const meInBFollowers = bFollowers.body.players.find((p: { username: string }) => p.username === 'panjim_ace')
    expect(meInBFollowers.isCurrentUser).toBe(true)

    const aFollowing = await a.get('/api/players/panjim_ace/following')
    expect(aFollowing.status).toBe(200)
    expect(aFollowing.body.players).toHaveLength(1)
    expect(aFollowing.body.players[0].username).toBe('anjuna_fox')
    expect(aFollowing.body.players[0].isFollowing).toBe(true)
    expect(aFollowing.body.players[0].followsYou).toBe(true)

    // Unfollow is idempotent and clears mutual
    const u1 = await a.delete('/api/players/anjuna_fox/follow')
    expect(u1.status).toBe(200)
    expect(u1.body).toEqual({
      isFollowing: false,
      followsYou: true,
      isMutual: false,
      followersCount: 1,
      followingCount: 1,
    })
    const u1Again = await a.delete('/api/players/anjuna_fox/follow')
    expect(u1Again.status).toBe(200)
    expect(u1Again.body.followersCount).toBe(1)
  })

  it('searches players case-insensitively with @ trimming and prefix ranking before substring', async () => {
    const { app, store } = makeApp()
    const { agent: viewer } = await registerPlayer(app, 'mapusa_fan')
    await registerPlayer(app, 'goa_star')
    await registerPlayer(app, 'super_goa')
    await registerPlayer(app, 'goan_chef')

    // Give super_goa higher score to prove prefix still beats substring
    const superGoa = store.findUserByUsername('super_goa')!
    superGoa.totalScore = 9000
    const goaStar = store.findUserByUsername('goa_star')!
    goaStar.totalScore = 500
    const goanChef = store.findUserByUsername('goan_chef')!
    goanChef.totalScore = 1200

    await viewer.post('/api/players/goan_chef/follow')

    const res = await viewer.get('/api/players/search?q=@GOA&limit=10')
    expect(res.status).toBe(200)
    expect(res.body.players.map((p: { username: string }) => p.username)).toEqual([
      'goan_chef',
      'goa_star',
      'super_goa',
    ])
    expect(res.body.players[0].isFollowing).toBe(true)
    expect(res.body.players[1].isFollowing).toBe(false)

    // Empty query returns empty array
    const empty = await viewer.get('/api/players/search?q=%20@')
    expect(empty.status).toBe(200)
    expect(empty.body.players).toEqual([])
  })

  it('returns clean per-game stats and bio on public player profiles', async () => {
    const { app } = makeApp()
    const { agent: a } = await registerPlayer(app, 'assagao_kid')
    const { agent: b } = await registerPlayer(app, 'siolim_surf')

    await a.patch('/api/profile/details').send({ bio: 'North Goa daily solver' })
    await a.post('/api/completions').send({
      puzzleId: 1,
      mode: 'archive',
      istDate: getISTDateString(),
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })

    await b.post('/api/players/assagao_kid/follow')

    const profileRes = await b.get('/api/players/ASSAGAO_KID')
    expect(profileRes.status).toBe(200)
    expect(profileRes.body.player.username).toBe('assagao_kid')
    expect(profileRes.body.player.bio).toBe('North Goa daily solver')
    expect(profileRes.body.player.followersCount).toBe(1)
    expect(profileRes.body.player.isFollowing).toBe(true)
    expect(profileRes.body.player.isMutual).toBe(false)
    expect(profileRes.body.player.games).toHaveLength(1)
    expect(profileRes.body.player.games[0]).toMatchObject({
      gameId: 'goa-connect',
      gameName: 'Goa Connect',
      solvedCount: 1,
    })
    expect(profileRes.body.player.games[0].totalScore).toBeGreaterThan(0)

    expect((await b.get('/api/players/missing_player')).status).toBe(404)
  })

  it('serves per-game leaderboard for daily, all, and following scopes and rejects unknown games', async () => {
    const { app } = makeApp()
    const today = getISTDateString()
    const dailyId = getDailyPuzzle().id

    const { agent: a } = await registerPlayer(app, 'morjim_pro')
    const { agent: b } = await registerPlayer(app, 'calangute_kid')
    const { agent: c } = await registerPlayer(app, 'colva_wave')

    // Reject unknown game
    const badGame = await a.get('/api/leaderboard?game=crossword&scope=daily')
    expect(badGame.status).toBe(400)

    // Complete daily with different mistakes
    await a.post('/api/completions').send({
      puzzleId: dailyId,
      mode: 'daily',
      istDate: today,
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })
    await b.post('/api/completions').send({
      puzzleId: dailyId,
      mode: 'daily',
      istDate: today,
      mistakes: 2,
      hintsUsed: 0,
      won: true,
    })
    await c.post('/api/completions').send({
      puzzleId: 1,
      mode: 'archive',
      istDate: today,
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })

    // B follows A
    await b.post('/api/players/morjim_pro/follow')

    // Daily board
    const daily = await b.get('/api/leaderboard?game=goa-connect&scope=daily')
    expect(daily.status).toBe(200)
    expect(daily.body.gameId).toBe('goa-connect')
    expect(daily.body.gameName).toBe('Goa Connect')
    expect(daily.body.scope).toBe('daily')
    expect(daily.body.rows[0]).toMatchObject({
      rank: 1,
      username: 'morjim_pro',
      stars: 3,
      mistakes: 0,
      solvedCount: 1,
      isFollowing: true,
    })
    expect(daily.body.rows[1]).toMatchObject({
      rank: 2,
      username: 'calangute_kid',
      mistakes: 2,
      isCurrentUser: true,
    })
    expect(daily.body.currentUser).toMatchObject({
      rank: 2,
      nextRankUsername: 'morjim_pro',
    })
    expect(daily.body.currentUser.pointsToNextRank).toBeGreaterThan(0)

    // All-time board with scope=all
    const all = await b.get('/api/leaderboard?game=goa-connect&scope=all')
    expect(all.status).toBe(200)
    expect(all.body.scope).toBe('all')
    expect(all.body.rows.length).toBe(3)

    // Following board includes followed players + self only (excludes C)
    const following = await b.get('/api/leaderboard?game=goa-connect&scope=following')
    expect(following.status).toBe(200)
    expect(following.body.scope).toBe('following')
    expect(following.body.rows.map((r: { username: string }) => r.username)).toEqual([
      'morjim_pro',
      'calangute_kid',
    ])

    // Following board for user following nobody is cleanly empty
    const emptyFollowing = await c.get('/api/leaderboard?game=goa-connect&scope=following')
    expect(emptyFollowing.status).toBe(200)
    expect(emptyFollowing.body.rows).toEqual([])
    expect(emptyFollowing.body.currentUser).toBeNull()

    // Following board for guest is cleanly empty
    const guestFollowing = await request(app).get('/api/leaderboard?game=goa-connect&scope=following')
    expect(guestFollowing.status).toBe(200)
    expect(guestFollowing.body.rows).toEqual([])
  })

  it('validates and stores player reports', async () => {
    const { app, store } = makeApp()
    const { agent: a } = await registerPlayer(app, 'vasco_one')
    await registerPlayer(app, 'ponda_two')

    expect((await request(app).post('/api/players/ponda_two/report').send({ reason: 'bio' })).status).toBe(401)
    expect((await a.post('/api/players/vasco_one/report').send({ reason: 'bio' })).status).toBe(400)
    expect((await a.post('/api/players/ponda_two/report').send({ reason: 'spam' })).status).toBe(400)

    const ok = await a.post('/api/players/ponda_two/report').send({ reason: 'bio' })
    expect(ok.status).toBe(200)
    expect(ok.body).toEqual({ ok: true })
    expect(store.reports).toHaveLength(1)
    expect(store.reports[0].reason).toBe('bio')
  })
})
