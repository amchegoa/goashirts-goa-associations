import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '../server/app'
import { LoginLimiter } from '../server/loginLimit'
import { MemoryStore } from '../server/memory'

describe('login limit', () => {
  it('blocks after 10 wrong passwords, only for that visitor and email', async () => {
    const app = createApp(new MemoryStore(), { serveStatic: false })
    const register = await request(app)
      .post('/api/auth/register')
      .send({ email: 'p@example.com', username: 'player_one', password: 'susegad' })
    expect(register.status).toBe(200)
    const login = (password: string, ip = '203.0.113.1') =>
      request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ email: 'p@example.com', password })
    for (let i = 0; i < 10; i += 1) expect((await login('wrong-one')).status).toBe(401)
    expect((await login('susegad')).status).toBe(429)
    expect((await login('susegad', '203.0.113.2')).status).toBe(200)
  })

  it('opens again after 15 minutes', () => {
    const limiter = new LoginLimiter()
    for (let i = 0; i < 10; i += 1) limiter.fail('a', 'e', 0)
    expect(limiter.isBlocked('a', 'e', 1)).toBe(true)
    expect(limiter.isBlocked('a', 'e', 15 * 60 * 1000)).toBe(false)
  })
})
