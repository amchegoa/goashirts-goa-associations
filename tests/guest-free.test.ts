import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  GUEST_FREE_STARTER_LEVELS,
  guestCanAdvance,
  guestNextPlay,
  isGuestFreeLevel,
} from '../src/game/progress'

describe('guest free puzzles', () => {
  it('gives guests 3 free puzzles: today\'s daily plus Levels 1 and 2', () => {
    expect(GUEST_FREE_STARTER_LEVELS).toBe(2)
    expect(isGuestFreeLevel(1)).toBe(true)
    expect(isGuestFreeLevel(2)).toBe(true)
  })

  it('requires sign-in for Level 3 and beyond', () => {
    expect(isGuestFreeLevel(3)).toBe(false)
    expect(isGuestFreeLevel(4)).toBe(false)
    expect(isGuestFreeLevel(30)).toBe(false)
    expect(isGuestFreeLevel(0)).toBe(false)
    expect(isGuestFreeLevel(31)).toBe(false)
  })

  it('moves guests Daily -> Level 1 -> Level 2 -> sign in', () => {
    expect(guestNextPlay('daily', 34)).toEqual({ kind: 'starter', puzzleId: 1 })
    expect(guestNextPlay('level', 1)).toEqual({ kind: 'starter', puzzleId: 2 })
    expect(guestNextPlay('level', 2)).toEqual({ kind: 'signin' })
    expect(guestNextPlay('level', 3)).toEqual({ kind: 'signin' })
    expect(guestNextPlay('archive', 31)).toEqual({ kind: 'signin' })
    expect(guestCanAdvance('daily', 34)).toBe(true)
    expect(guestCanAdvance('level', 1)).toBe(true)
    expect(guestCanAdvance('level', 2)).toBe(false)
  })

  it('keeps the sign-in prompt dismissible and the games tab games-first', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    expect(app).toContain('aria-label="Close sign in"')
    expect(app).toContain('Loved those 3 puzzles?')
    const hub = app.slice(app.indexOf('games-hub'), app.indexOf("{tab === 'profile' && ("))
    expect(hub.indexOf('game-card live')).toBeGreaterThan(-1)
    expect(hub.indexOf('game-card live')).toBeLessThan(hub.indexOf('install-card'))
    // The player profile card now lives on the Profile page, not the Games tab.
    expect(hub).not.toContain('hub-player')
  })
})
