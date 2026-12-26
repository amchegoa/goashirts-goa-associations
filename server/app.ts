import { randomBytes } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import cookieParser from 'cookie-parser'
import express from 'express'
import { isKnownAvatarId, resolveAvatarId } from '../src/game/avatars.ts'
import { dailyAccessError, getISTDateString } from '../src/game/daily.ts'
import {
  hashPassword,
  canClaimUsername,
  isValidEmail,
  isValidUsername,
  normalizeEmail,
  normalizeUsername,
  readSession,
  signSession,
  USERNAME_RESERVED,
  verifyPassword,
} from './auth.ts'
import { ensureDevice } from './device.ts'
import { parseGameId, parseLeaderboardScope } from './leaderboard.ts'
import { suggestUsername, verifyGoogleIdToken, type GoogleVerifier } from './google.ts'
import { LoginLimiter } from './loginLimit.ts'
import { SignupLimiter, SIGNUP_RATE_LIMIT_MESSAGE } from './signupLimit.ts'
import { validateBio, validateFeaturedCards } from '../src/game/profileDetails.ts'
import { MemoryStore } from './memory.ts'
import type { PgStore } from './pg.ts'
import type { CoinSpendItem } from '../src/game/coins.ts'
import type { GuestSyncItem, PublicProfile } from './types.ts'

const COOKIE = 'gs_session'
// 180 days; refreshed on every /api/auth/me so returning players stay signed in.
const SESSION_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 180
const USERNAME_TAKEN = 'That username is already taken — try another one.'
const __dirname = path.dirname(fileURLToPath(import.meta.url))

type Store = MemoryStore | PgStore

async function maybe<T>(value: T | Promise<T>): Promise<T> {
  return await value
}

function isUniqueViolation(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && 'code' in error && (error as { code?: string }).code === '23505')
}

export function createApp(
  store: Store,
  options?: { dbMode?: 'connected' | 'memory'; serveStatic?: boolean; googleVerifier?: GoogleVerifier },
) {
  const app = express()
  const loginLimiter = new LoginLimiter()
  const signupLimiter = new SignupLimiter()
  app.set('trust proxy', 1)
  app.use(express.json({ limit: '1mb' }))
  app.use(cookieParser())
  app.use((req, res, next) => {
    ensureDevice(req, res)
    next()
  })

  const setSession = (res: express.Response, userId: string) => {
    res.cookie(COOKIE, signSession(userId), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: SESSION_MAX_AGE_MS,
    })
  }

  const currentUserId = (req: express.Request) => readSession(req.cookies?.[COOKIE])
  const googleClientId = () => process.env.GOOGLE_CLIENT_ID || null
  const deviceOf = (req: express.Request, res: express.Response) => ensureDevice(req, res)

  const syncGuestProgress = async (
    userId: string,
    guestProgress: GuestSyncItem[],
    deviceId: string,
  ): Promise<{ profile: PublicProfile; minted: unknown[]; referralBonusAwarded: number }> => {
    if (guestProgress.length) store.invalidateLeaderboardCache()

    let minted: unknown[] = []
    let profile = (await profileWithRanks(userId))!
    let referralBonusAwarded = 0
    for (const item of guestProgress) {
      const access = dailyAccessError({
        puzzleId: Number(item.puzzleId),
        mode: item.mode === 'daily' ? 'daily' : 'archive',
        istDate: String(item.istDate || getISTDateString()),
        guestSync: true,
      })
      if (access) {
        const error = new Error(access.error) as Error & { status: number }
        error.status = access.status
        throw error
      }
      const result = await maybe(
        store.complete(userId, {
          ...item,
          deviceId,
          guestSync: true,
        }),
      )
      profile = result.profile
      minted = minted.concat(result.minted)
      referralBonusAwarded = Math.max(referralBonusAwarded, result.referralBonusAwarded)
    }
    if (guestProgress.length) {
      // store.complete() reads ranks from the cached board, which predates the merged solves.
      // Clear the cache first, then recompute so the returned ranks match the live leaderboard.
      store.invalidateLeaderboardCache()
      const fresh = await profileWithRanks(userId)
      if (fresh) profile = fresh
    }
    return { profile, minted, referralBonusAwarded }
  }

  const profileWithRanks = async (userId: string): Promise<PublicProfile | null> => {
    const user = await maybe(store.getUser(userId))
    if (!user) return null
    const ranks = await maybe(store.playerRanks(userId, getISTDateString()))
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      displayName: user.displayName,
      streakCurrent: user.streakCurrent,
      streakBest: user.streakBest,
      totalScore: user.totalScore,
      hintsBalance: user.hintsBalance,
      lastDailyDate: user.lastDailyDate,
      avatarId: user.avatarId,
      coins: user.coins,
      streakFreezes: user.streakFreezes,
      ...ranks,
    }
  }

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, db: options?.dbMode ?? 'memory' })
  })

  app.post('/api/auth/register', async (req, res) => {
    // Existing suites register 50+ players from one address; the limit is exercised over real HTTP instead.
    if (!process.env.VITEST && !signupLimiter.allow(req.ip)) {
      res.status(429).json({ error: SIGNUP_RATE_LIMIT_MESSAGE })
      return
    }
    try {
      const email = normalizeEmail(String(req.body.email ?? ''))
      const username = normalizeUsername(String(req.body.username ?? ''))
      const password = String(req.body.password ?? '')
      const displayName = String(req.body.displayName ?? username)
      const avatarId = String(req.body.avatarId ?? 'crab')
      if (!isValidEmail(email) || !isValidUsername(username) || password.length < 6) {
        res.status(400).json({ error: 'Check email, a 3–14 character username (a-z, 0-9, _), and a password of 6+ characters.' })
        return
      }
      if (!canClaimUsername(username, email)) {
        res.status(409).json({ error: USERNAME_RESERVED })
        return
      }
      if (await maybe(store.findUserByUsername(username))) {
        res.status(409).json({ error: USERNAME_TAKEN })
        return
      }
      if (await maybe(store.findUserByEmail(email))) {
        res.status(409).json({ error: 'That email is already registered.' })
        return
      }

      let referredByUserId: string | null = null
      const ref = normalizeUsername(String(req.body.ref ?? ''))
      if (ref && ref !== username) {
        const referrer = await maybe(store.findUserByUsername(ref))
        if (referrer) referredByUserId = referrer.id
      }

      const device = deviceOf(req, res)
      const user = await maybe(
        store.createUser({
          email,
          username,
          displayName,
          passwordHash: await hashPassword(password),
          avatarId: resolveAvatarId(avatarId),
          referredByUserId,
          signupDeviceId: device.deviceId,
          signupIpHash: device.ipHash,
        }),
      )
      const guestProgress = Array.isArray(req.body.guestProgress) ? (req.body.guestProgress as GuestSyncItem[]) : []
      const synced = await syncGuestProgress(user.id, guestProgress, device.deviceId)
      store.invalidateLeaderboardCache()
      setSession(res, user.id)
      res.json({
        profile: synced.profile,
        minted: synced.minted,
        referralBonusAwarded: synced.referralBonusAwarded,
        googleEnabled: Boolean(googleClientId()),
        googleClientId: googleClientId(),
      })
    } catch (error) {
      if (isUniqueViolation(error)) {
        res.status(409).json({ error: USERNAME_TAKEN })
        return
      }
      const status = error && typeof error === 'object' && 'status' in error ? Number((error as { status: number }).status) : 500
      res.status(status || 500).json({ error: error instanceof Error ? error.message : 'Register failed' })
    }
  })

  app.post('/api/auth/login', async (req, res) => {
    const email = normalizeEmail(String(req.body.email ?? ''))
    const password = String(req.body.password ?? '')
    if (loginLimiter.isBlocked(req.ip, email)) {
      res.status(429).json({ error: 'Too many wrong passwords. Please try again in 15 minutes.' })
      return
    }
    const user = await maybe(store.findUserByEmail(email))
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      loginLimiter.fail(req.ip, email)
      res.status(401).json({ error: 'Email or password is wrong.' })
      return
    }
    loginLimiter.clear(req.ip, email)
    try {
      const guestProgress = Array.isArray(req.body.guestProgress) ? (req.body.guestProgress as GuestSyncItem[]) : []
      const device = deviceOf(req, res)
      const synced = guestProgress.length
        ? await syncGuestProgress(user.id, guestProgress, device.deviceId)
        : { profile: (await profileWithRanks(user.id))!, minted: [], referralBonusAwarded: 0 }
      if (guestProgress.length) store.invalidateLeaderboardCache()
      setSession(res, user.id)
      res.json({
        profile: synced.profile,
        minted: synced.minted,
        referralBonusAwarded: synced.referralBonusAwarded,
      })
    } catch (error) {
      const status = error && typeof error === 'object' && 'status' in error ? Number((error as { status: number }).status) : 500
      res.status(status || 500).json({ error: error instanceof Error ? error.message : 'Sign in failed' })
    }
  })

  app.post('/api/auth/logout', (_req, res) => {
    res.clearCookie(COOKIE)
    res.json({ ok: true })
  })

  app.get('/api/auth/me', async (req, res) => {
    const userId = currentUserId(req)
    if (!userId) {
      res.json({
        profile: null,
        googleEnabled: Boolean(googleClientId()),
        googleClientId: googleClientId(),
      })
      return
    }
    const profile = await profileWithRanks(userId)
    if (profile) setSession(res, userId)
    res.json({
      profile,
      googleEnabled: Boolean(googleClientId()),
      googleClientId: googleClientId(),
    })
  })

  app.get('/api/auth/config', (_req, res) => {
    res.json({
      googleEnabled: Boolean(googleClientId()),
      googleClientId: googleClientId(),
    })
  })

  app.post('/api/auth/google', async (req, res) => {
    try {
      const credential = String(req.body.credential ?? '')
      if (!credential) {
        res.status(400).json({ error: 'Google sign-in could not be verified.' })
        return
      }
      const verifier = options?.googleVerifier ?? verifyGoogleIdToken
      const identity = await verifier(credential)
      const email = normalizeEmail(identity.email)
      if (!identity.sub || !isValidEmail(email) || !identity.emailVerified) {
        res.status(401).json({ error: 'Google sign-in could not be verified.' })
        return
      }

      const device = deviceOf(req, res)
      const existing =
        (await maybe(store.findUserByGoogleSub(identity.sub))) ?? (await maybe(store.findUserByEmail(email)))
      const guestProgress = Array.isArray(req.body.guestProgress) ? (req.body.guestProgress as GuestSyncItem[]) : []

      if (existing) {
        if (existing.googleSub && existing.googleSub !== identity.sub) {
          res.status(409).json({ error: 'That email is already registered.' })
          return
        }
        await maybe(store.linkGoogle(existing.id, identity.sub))
        const synced = await syncGuestProgress(existing.id, guestProgress, device.deviceId)
        store.invalidateLeaderboardCache()
        setSession(res, existing.id)
        res.json({
          profile: synced.profile,
          minted: synced.minted,
          referralBonusAwarded: synced.referralBonusAwarded,
        })
        return
      }

      const usernameRaw = String(req.body.username ?? '').trim()
      if (!usernameRaw) {
        let suggestedUsername = suggestUsername(identity.name, email, () => false)
        for (let attempt = 0; attempt < 50; attempt += 1) {
          const taken = await maybe(store.findUserByUsername(suggestedUsername))
          if (!taken) break
          suggestedUsername = suggestUsername(`${identity.name}${attempt + 1}`, email, () => false)
        }
        res.json({
          needsUsername: true,
          email,
          displayName: identity.name,
          suggestedUsername,
        })
        return
      }

      const username = normalizeUsername(usernameRaw)
      if (!isValidUsername(username)) {
        res.status(400).json({ error: 'Pick a username of 3–14 lowercase characters (a-z, 0-9, _).' })
        return
      }
      if (!canClaimUsername(username, email)) {
        res.status(409).json({ error: USERNAME_RESERVED })
        return
      }
      if (await maybe(store.findUserByUsername(username))) {
        res.status(409).json({ error: USERNAME_TAKEN })
        return
      }

      let referredByUserId: string | null = null
      const ref = normalizeUsername(String(req.body.ref ?? ''))
      if (ref && ref !== username) {
        const referrer = await maybe(store.findUserByUsername(ref))
        if (referrer) referredByUserId = referrer.id
      }

      const user = await maybe(
        store.createUser({
          email,
          username,
          displayName: identity.name || username,
          passwordHash: await hashPassword(randomBytes(24).toString('hex')),
          avatarId: resolveAvatarId(String(req.body.avatarId ?? 'crab')),
          referredByUserId,
          googleSub: identity.sub,
          emailVerified: true,
          signupDeviceId: device.deviceId,
          signupIpHash: device.ipHash,
        }),
      )
      const synced = await syncGuestProgress(user.id, guestProgress, device.deviceId)
      store.invalidateLeaderboardCache()
      setSession(res, user.id)
      res.json({
        profile: synced.profile,
        minted: synced.minted,
        referralBonusAwarded: synced.referralBonusAwarded,
      })
    } catch (error) {
      if (isUniqueViolation(error)) {
        res.status(409).json({ error: USERNAME_TAKEN })
        return
      }
      const message = error instanceof Error ? error.message : 'Google sign-in failed'
      const status = message.includes('not configured') ? 503 : 401
      res.status(status).json({ error: message })
    }
  })

  app.patch('/api/profile/username', async (req, res) => {
    const userId = currentUserId(req)
    if (!userId) {
      res.status(401).json({ error: 'Sign in to change your username.' })
      return
    }
    const user = await maybe(store.getUser(userId))
    if (!user) {
      res.status(401).json({ error: 'Sign in to change your username.' })
      return
    }
    const username = normalizeUsername(String(req.body.username ?? ''))
    if (username === user.username.toLowerCase()) {
      res.json({ profile: await profileWithRanks(userId) })
      return
    }
    if (!isValidUsername(username)) {
      res.status(400).json({ error: 'Pick a username of 3–14 lowercase characters (a-z, 0-9, _).' })
      return
    }
    if (!canClaimUsername(username, user.email)) {
      res.status(409).json({ error: USERNAME_RESERVED })
      return
    }
    const taken = await maybe(store.findUserByUsername(username))
    if (taken && taken.id !== userId) {
      res.status(409).json({ error: USERNAME_TAKEN })
      return
    }
    try {
      await maybe(store.updateUsername(userId, username))
      res.json({ profile: await profileWithRanks(userId) })
    } catch (error) {
      if (isUniqueViolation(error)) {
        res.status(409).json({ error: USERNAME_TAKEN })
        return
      }
      res.status(500).json({ error: error instanceof Error ? error.message : 'Could not update username' })
    }
  })

  app.patch('/api/profile/avatar', async (req, res) => {
    const userId = currentUserId(req)
    if (!userId) {
      res.status(401).json({ error: 'Sign in to change your avatar.' })
      return
    }
    const avatarId = String(req.body.avatarId ?? '')
    if (!isKnownAvatarId(avatarId)) {
      res.status(400).json({ error: 'Pick one of the Goan avatars.' })
      return
    }
    await maybe(store.updateAvatar(userId, resolveAvatarId(avatarId)))
    res.json({ profile: await profileWithRanks(userId) })
  })

  // Profile curation (bio + showcase). Saved on the account so it follows the player across devices
  // and can later be shown on public profiles.
  const ownedCardCodes = async (userId: string): Promise<Set<string>> => {
    const cards = (await maybe(store.cardsFor(userId))) as Array<{ cardCode: string }>
    return new Set(cards.map((card) => card.cardCode))
  }

  const detailsForOwner = async (userId: string) => {
    const details = await maybe(store.getProfileDetails(userId))
    const owned = await ownedCardCodes(userId)
    // Drop featured cards the player no longer owns (e.g. traded away later).
    return {
      bio: details.bio,
      showcase: { featuredCards: details.showcase.featuredCards.filter((code) => owned.has(code)) },
    }
  }

  app.get('/api/profile/details', async (req, res) => {
    const userId = currentUserId(req)
    if (!userId || !(await maybe(store.getUser(userId)))) {
      res.status(401).json({ error: 'Sign in to see your profile details.' })
      return
    }
    const [details, counts] = await Promise.all([
      detailsForOwner(userId),
      maybe(store.followCounts(userId)),
    ])
    res.json({
      details,
      followersCount: counts.followersCount,
      followingCount: counts.followingCount,
    })
  })

  app.patch('/api/profile/details', async (req, res) => {
    const userId = currentUserId(req)
    if (!userId || !(await maybe(store.getUser(userId)))) {
      res.status(401).json({ error: 'Sign in to edit your profile.' })
      return
    }
    const body = (req.body ?? {}) as { bio?: unknown; featuredCards?: unknown }
    const patch: { bio?: string; featuredCards?: string[] } = {}
    if ('bio' in body) {
      const bio = validateBio(body.bio)
      if (!bio.ok) {
        res.status(400).json({ error: bio.error })
        return
      }
      patch.bio = bio.bio
    }
    if ('featuredCards' in body) {
      const featured = validateFeaturedCards(body.featuredCards)
      if (!featured.ok) {
        res.status(400).json({ error: featured.error })
        return
      }
      const owned = await ownedCardCodes(userId)
      if (featured.featuredCards.some((code) => !owned.has(code))) {
        res.status(400).json({ error: 'You can only feature cards you own.' })
        return
      }
      patch.featuredCards = featured.featuredCards
    }
    await maybe(store.saveProfileDetails(userId, patch))
    res.json({ details: await detailsForOwner(userId) })
  })

  const completeHandler = async (req: express.Request, res: express.Response) => {
    const userId = currentUserId(req)
    if (!userId) {
      res.status(401).json({ error: 'Sign in to record this solve on the ledger.' })
      return
    }
    try {
      const device = deviceOf(req, res)
      const puzzleId = Number(req.body.puzzleId)
      const mode = req.body.mode === 'daily' ? 'daily' : 'archive'
      const istDate = String(req.body.istDate || getISTDateString())
      const access = dailyAccessError({ puzzleId, mode, istDate })
      if (access) {
        res.status(access.status).json({ error: access.error })
        return
      }
      const result = await maybe(
        store.complete(userId, {
          puzzleId,
          mode,
          istDate,
          mistakes: Number(req.body.mistakes ?? 0),
          hintsUsed: Number(req.body.hintsUsed ?? 0),
          bankedHintsUsed:
            req.body.bankedHintsUsed == null || req.body.bankedHintsUsed === ''
              ? undefined
              : Number(req.body.bankedHintsUsed),
          won: Boolean(req.body.won),
          deviceId: device.deviceId,
        }),
      )
      // store.complete() reads ranks from the cached board, which predates this solve.
      // Clear the cache first, then recompute so the returned ranks match the live leaderboard.
      store.invalidateLeaderboardCache()
      const freshRanks = await maybe(store.playerRanks(userId, istDate))
      res.json({
        ...result,
        ...freshRanks,
        profile: { ...result.profile, ...freshRanks },
      })
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Could not record solve' })
    }
  }

  app.post('/api/puzzles/complete', completeHandler)
  app.post('/api/completions', completeHandler)

  app.post('/api/daily/guest-attempt', async (req, res) => {
    const device = deviceOf(req, res)
    const istDate = String(req.body.istDate || getISTDateString())
    const today = getISTDateString()
    if (istDate > today) {
      res.status(403).json({ error: 'That daily puzzle is not unlocked yet.' })
      return
    }
    if (istDate !== today) {
      res.status(400).json({ error: 'Guest daily attempts are only recorded for today.' })
      return
    }
    await maybe(store.recordGuestDailyAttempt(device.deviceId, istDate))
    res.json({ ok: true, istDate })
  })

  app.post('/api/coins/spend', async (req, res) => {
    const userId = currentUserId(req)
    if (!userId) {
      res.status(401).json({ error: 'Sign in to use coins. New accounts get 30 free coins.' })
      return
    }
    const item = String(req.body.item ?? '') as CoinSpendItem
    if (item !== 'extra_life' && item !== 'extra_hint' && item !== 'streak_freeze') {
      res.status(400).json({ error: 'Choose extra life, extra hint, or streak freeze.' })
      return
    }
    try {
      const puzzleId = Number(req.body.puzzleId)
      const mode = req.body.mode === 'daily' ? 'daily' : 'archive'
      const istDate = String(req.body.istDate || getISTDateString())
      if (item === 'extra_life') {
        const access = dailyAccessError({ puzzleId, mode, istDate })
        if (access) {
          res.status(access.status).json({ error: access.error })
          return
        }
      }
      const result = await maybe(
        store.spend(userId, {
          item,
          puzzleId,
          mode,
          istDate,
        }),
      )
      res.json({
        ...result,
        profile: await profileWithRanks(userId),
      })
    } catch (error) {
      const status = error && typeof error === 'object' && 'status' in error ? Number((error as { status: number }).status) : 500
      res.status(status || 500).json({ error: error instanceof Error ? error.message : 'Could not spend coins' })
    }
  })

  app.get('/api/cards/catalog', (_req, res) => {
    res.json({ cards: store.catalog() })
  })

  app.get('/api/cards/me', async (req, res) => {
    const userId = currentUserId(req)
    if (!userId) {
      res.json({ cards: [] })
      return
    }
    res.json({ cards: await maybe(store.cardsFor(userId)) })
  })

  app.get('/api/referrals/me', async (req, res) => {
    const userId = currentUserId(req)
    if (!userId) {
      res.status(401).json({ error: 'Sign in to see your invite rewards.' })
      return
    }
    const user = await maybe(store.getUser(userId))
    if (!user) {
      res.status(401).json({ error: 'Sign in to see your invite rewards.' })
      return
    }
    const summary = await maybe(store.referralSummary(userId))
    res.json({
      friendsInvited: summary.friendsInvited,
      coinsEarned: summary.coinsEarned,
      username: user.username,
    })
  })

  app.get('/api/leaderboard', async (req, res) => {
    const parsedGame = parseGameId(req.query.game)
    if (!parsedGame.ok) {
      res.status(400).json({ error: parsedGame.error })
      return
    }
    const scope = parseLeaderboardScope(req.query.scope)
    const board = await maybe(
      store.leaderboard(scope, getISTDateString(), currentUserId(req) ?? undefined, parsedGame.gameId),
    )
    res.json(board)
  })

  app.get('/api/players/search', async (req, res) => {
    const raw = String(req.query.q ?? '').trim().replace(/^@+/, '')
    if (!raw || raw.length > 14) {
      res.json({ players: [] })
      return
    }
    const parsedLimit = Number(req.query.limit ?? 15)
    const limit = Number.isFinite(parsedLimit) ? Math.max(1, Math.min(25, Math.floor(parsedLimit))) : 15
    const players = await maybe(store.searchPlayers(raw, limit, currentUserId(req) ?? undefined))
    res.json({ players })
  })

  app.get('/api/players/:username', async (req, res) => {
    const targetUsername = String(req.params.username ?? '').trim().replace(/^@+/, '')
    if (!targetUsername) {
      res.status(404).json({ error: 'Player not found.' })
      return
    }
    const player = await maybe(
      store.publicPlayerProfile(targetUsername, getISTDateString(), currentUserId(req) ?? undefined),
    )
    if (!player) {
      res.status(404).json({ error: 'Player not found.' })
      return
    }
    res.json({ player })
  })

  app.post('/api/players/:username/follow', async (req, res) => {
    const viewerId = currentUserId(req)
    if (!viewerId || !(await maybe(store.getUser(viewerId)))) {
      res.status(401).json({ error: 'Sign in to follow players.' })
      return
    }
    const target = await maybe(store.findUserByUsername(String(req.params.username ?? '').replace(/^@+/, '')))
    if (!target) {
      res.status(404).json({ error: 'Player not found.' })
      return
    }
    if (target.id === viewerId) {
      res.status(400).json({ error: 'You cannot follow yourself.' })
      return
    }
    const result = await maybe(store.followUser(viewerId, target.id))
    res.json(result)
  })

  app.delete('/api/players/:username/follow', async (req, res) => {
    const viewerId = currentUserId(req)
    if (!viewerId || !(await maybe(store.getUser(viewerId)))) {
      res.status(401).json({ error: 'Sign in to unfollow players.' })
      return
    }
    const target = await maybe(store.findUserByUsername(String(req.params.username ?? '').replace(/^@+/, '')))
    if (!target) {
      res.status(404).json({ error: 'Player not found.' })
      return
    }
    if (target.id === viewerId) {
      res.status(400).json({ error: 'You cannot unfollow yourself.' })
      return
    }
    const result = await maybe(store.unfollowUser(viewerId, target.id))
    res.json(result)
  })

  app.get('/api/players/:username/followers', async (req, res) => {
    const target = await maybe(store.findUserByUsername(String(req.params.username ?? '').replace(/^@+/, '')))
    if (!target) {
      res.status(404).json({ error: 'Player not found.' })
      return
    }
    const players = await maybe(store.listFollowers(target.id, currentUserId(req) ?? undefined))
    res.json({ players })
  })

  app.get('/api/players/:username/following', async (req, res) => {
    const target = await maybe(store.findUserByUsername(String(req.params.username ?? '').replace(/^@+/, '')))
    if (!target) {
      res.status(404).json({ error: 'Player not found.' })
      return
    }
    const players = await maybe(store.listFollowing(target.id, currentUserId(req) ?? undefined))
    res.json({ players })
  })

  app.post('/api/players/:username/report', async (req, res) => {
    const viewerId = currentUserId(req)
    if (!viewerId || !(await maybe(store.getUser(viewerId)))) {
      res.status(401).json({ error: 'Sign in to report a player.' })
      return
    }
    const target = await maybe(store.findUserByUsername(String(req.params.username ?? '').replace(/^@+/, '')))
    if (!target) {
      res.status(404).json({ error: 'Player not found.' })
      return
    }
    if (target.id === viewerId) {
      res.status(400).json({ error: 'You cannot report yourself.' })
      return
    }
    const rawReason = req.body?.reason
    const reason = rawReason == null || rawReason === '' ? 'bio' : String(rawReason).trim().toLowerCase()
    if (reason !== 'bio' && reason !== 'username' && reason !== 'other') {
      res.status(400).json({ error: 'Choose bio, username, or other.' })
      return
    }
    await maybe(store.reportUser(viewerId, target.id, reason))
    res.json({ ok: true })
  })

  if (options?.serveStatic !== false) {
    const dist = path.resolve(__dirname, '../dist')
    app.use(express.static(dist))
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(dist, 'index.html'))
    })
  }

  return app
}
