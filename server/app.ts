import path from 'node:path'
import { fileURLToPath } from 'node:url'
import cookieParser from 'cookie-parser'
import express from 'express'
import { getISTDateString } from '../src/game/daily.ts'
import {
  hashPassword,
  isValidEmail,
  isValidUsername,
  normalizeEmail,
  normalizeUsername,
  readSession,
  signSession,
  verifyPassword,
} from './auth.ts'
import { MemoryStore } from './memory.ts'
import type { PgStore } from './pg.ts'
import type { GuestSyncItem } from './types.ts'

const COOKIE = 'gs_session'
const __dirname = path.dirname(fileURLToPath(import.meta.url))

type Store = MemoryStore | PgStore

async function maybe<T>(value: T | Promise<T>): Promise<T> {
  return await value
}

export function createApp(store: Store, options?: { dbMode?: 'connected' | 'memory'; serveStatic?: boolean }) {
  const app = express()
  app.use(express.json({ limit: '1mb' }))
  app.use(cookieParser())

  const setSession = (res: express.Response, userId: string) => {
    res.cookie(COOKIE, signSession(userId), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 1000 * 60 * 60 * 24 * 30,
    })
  }

  const currentUserId = (req: express.Request) => readSession(req.cookies?.[COOKIE])

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, db: options?.dbMode ?? 'memory' })
  })

  app.post('/api/auth/register', async (req, res) => {
    try {
      const email = normalizeEmail(String(req.body.email ?? ''))
      const username = normalizeUsername(String(req.body.username ?? ''))
      const password = String(req.body.password ?? '')
      const displayName = String(req.body.displayName ?? username)
      if (!isValidEmail(email) || !isValidUsername(username) || password.length < 6) {
        res.status(400).json({ error: 'Check email, @username, and a password of 6+ characters.' })
        return
      }
      if ((await maybe(store.findUserByEmail(email))) || (await maybe(store.findUserByUsername(username)))) {
        res.status(409).json({ error: 'That email or @username is already taken.' })
        return
      }
      const user = await maybe(
        store.createUser({
          email,
          username,
          displayName,
          passwordHash: hashPassword(password),
        }),
      )
      const guestProgress = Array.isArray(req.body.guestProgress) ? (req.body.guestProgress as GuestSyncItem[]) : []
      let minted: unknown[] = []
      let profile = {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        streakCurrent: user.streakCurrent,
        streakBest: user.streakBest,
        totalScore: user.totalScore,
        hintsBalance: user.hintsBalance,
        lastDailyDate: user.lastDailyDate,
      }
      for (const item of guestProgress) {
        const result = await maybe(store.complete(user.id, item))
        profile = result.profile
        minted = minted.concat(result.minted)
      }
      setSession(res, user.id)
      res.json({ profile, minted, googleEnabled: Boolean(process.env.GOOGLE_CLIENT_ID) })
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Register failed' })
    }
  })

  app.post('/api/auth/login', async (req, res) => {
    const email = normalizeEmail(String(req.body.email ?? ''))
    const password = String(req.body.password ?? '')
    const user = await maybe(store.findUserByEmail(email))
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Email or password is wrong.' })
      return
    }
    setSession(res, user.id)
    res.json({
      profile: {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        streakCurrent: user.streakCurrent,
        streakBest: user.streakBest,
        totalScore: user.totalScore,
        hintsBalance: user.hintsBalance,
        lastDailyDate: user.lastDailyDate,
      },
    })
  })

  app.post('/api/auth/logout', (_req, res) => {
    res.clearCookie(COOKIE)
    res.json({ ok: true })
  })

  app.get('/api/auth/me', async (req, res) => {
    const userId = currentUserId(req)
    if (!userId) {
      res.json({ profile: null, googleEnabled: Boolean(process.env.GOOGLE_CLIENT_ID) })
      return
    }
    const user = await maybe(store.getUser(userId))
    if (!user) {
      res.json({ profile: null, googleEnabled: Boolean(process.env.GOOGLE_CLIENT_ID) })
      return
    }
    res.json({
      profile: {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        streakCurrent: user.streakCurrent,
        streakBest: user.streakBest,
        totalScore: user.totalScore,
        hintsBalance: user.hintsBalance,
        lastDailyDate: user.lastDailyDate,
      },
      googleEnabled: Boolean(process.env.GOOGLE_CLIENT_ID),
    })
  })

  app.post('/api/puzzles/complete', async (req, res) => {
    const userId = currentUserId(req)
    if (!userId) {
      res.status(401).json({ error: 'Sign in to record this solve on the ledger.' })
      return
    }
    try {
      const result = await maybe(
        store.complete(userId, {
          puzzleId: Number(req.body.puzzleId),
          mode: req.body.mode === 'daily' ? 'daily' : 'archive',
          istDate: String(req.body.istDate || getISTDateString()),
          mistakes: Number(req.body.mistakes ?? 0),
          hintsUsed: Number(req.body.hintsUsed ?? 0),
          won: Boolean(req.body.won),
        }),
      )
      res.json(result)
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Could not record solve' })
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

  app.get('/api/leaderboard', async (req, res) => {
    const scope = req.query.scope === 'daily' ? 'daily' : 'alltime'
    const board = await maybe(store.leaderboard(scope, getISTDateString(), currentUserId(req) ?? undefined))
    res.json(board)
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
