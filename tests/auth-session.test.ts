import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '../server/app'
import { MemoryStore } from '../server/memory'

const DAY_SECONDS = 60 * 60 * 24
const SESSION_SECONDS_180_DAYS = DAY_SECONDS * 180

function sessionCookies(res: { headers: Record<string, unknown> }): string[] {
  const raw = res.headers['set-cookie']
  const list = Array.isArray(raw) ? (raw as string[]) : raw ? [String(raw)] : []
  return list.filter((cookie) => cookie.startsWith('gs_session='))
}

describe('180-day sliding session', () => {
  it('uses 180 days', () => {
    expect(SESSION_SECONDS_180_DAYS).toBe(15552000)
  })

  it('register and login set a 180-day session cookie', async () => {
    const app = createApp(new MemoryStore(), { serveStatic: false })
    const register = await request(app)
      .post('/api/auth/register')
      .send({ email: 'sess@example.com', username: 'sess_user', password: 'susegad' })
    expect(register.status).toBe(200)
    const registered = sessionCookies(register)
    expect(registered).toHaveLength(1)
    expect(registered[0]).toContain('Max-Age=15552000')
    expect(registered[0]).toContain('HttpOnly')

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'sess@example.com', password: 'susegad' })
    expect(login.status).toBe(200)
    const loggedIn = sessionCookies(login)
    expect(loggedIn).toHaveLength(1)
    expect(loggedIn[0]).toContain('Max-Age=15552000')
  })

  it('refreshes the session cookie on /api/auth/me when signed in', async () => {
    const app = createApp(new MemoryStore(), { serveStatic: false })
    const login = await request(app)
      .post('/api/auth/register')
      .send({ email: 'slide@example.com', username: 'slide_user', password: 'susegad' })
    const cookie = sessionCookies(login)[0].split(';')[0]

    const me = await request(app).get('/api/auth/me').set('Cookie', cookie)
    expect(me.status).toBe(200)
    expect(me.body.profile?.username).toBe('slide_user')
    const refreshed = sessionCookies(me)
    expect(refreshed).toHaveLength(1)
    expect(refreshed[0]).toContain('Max-Age=15552000')
    expect(refreshed[0].split(';')[0]).toBe(cookie)
  })

  it('does not set a session cookie on /api/auth/me when signed out', async () => {
    const app = createApp(new MemoryStore(), { serveStatic: false })
    const me = await request(app).get('/api/auth/me')
    expect(me.status).toBe(200)
    expect(me.body.profile).toBeNull()
    expect(sessionCookies(me)).toHaveLength(0)

    const bad = await request(app).get('/api/auth/me').set('Cookie', 'gs_session=not-a-real-session.deadbeef')
    expect(bad.status).toBe(200)
    expect(bad.body.profile).toBeNull()
    expect(sessionCookies(bad)).toHaveLength(0)
  })
})
