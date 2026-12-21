import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  DAILY_POOL_COUNT,
  STARTER_LEVEL_COUNT,
  dailyAccessError,
  dailyPuzzleIdForNumber,
  getDailyPuzzleForDate,
  isStarterLevel,
  listPastDailyDates,
  unlockedPastDailyPuzzleIds,
} from '../src/game/daily'
import { PUZZLES } from '../src/game/puzzles'

describe('30 starter levels and 330 daily puzzles', () => {
  it('keeps the two pools disjoint', () => {
    const starterIds = PUZZLES.filter((puzzle) => isStarterLevel(puzzle.id)).map((puzzle) => puzzle.id)
    const dailyIds = Array.from({ length: DAILY_POOL_COUNT }, (_, index) => dailyPuzzleIdForNumber(index + 1))
    expect(starterIds).toEqual(Array.from({ length: STARTER_LEVEL_COUNT }, (_, index) => index + 1))
    expect(dailyIds).toEqual(Array.from({ length: DAILY_POOL_COUNT }, (_, index) => index + 31))
    expect(starterIds.some((id) => dailyIds.includes(id))).toBe(false)
    expect(new Set([...starterIds, ...dailyIds]).size).toBe(360)
  })

  it('maps launch day to puzzle 31 and never exposes a future daily', () => {
    expect(getDailyPuzzleForDate('2026-12-19').id).toBe(31)
    expect(getDailyPuzzleForDate('2026-12-21').id).toBe(33)
    expect(listPastDailyDates('2026-12-21')).toEqual(['2026-12-19', '2026-12-20'])
    expect(unlockedPastDailyPuzzleIds('2026-12-21')).toEqual([31, 32])
    expect(dailyAccessError({
      puzzleId: 34,
      mode: 'daily',
      istDate: '2026-12-22',
      today: '2026-12-21',
    })?.status).toBe(403)
    expect(dailyAccessError({
      puzzleId: 33,
      mode: 'daily',
      istDate: '2026-12-21',
      today: '2026-12-21',
    })).toBeNull()
    expect(dailyAccessError({
      puzzleId: 32,
      mode: 'archive',
      istDate: '2026-12-20',
      today: '2026-12-21',
    })).toBeNull()
  })
})

describe('finished board and confetti', () => {
  it('replaces the dead action bar and paints confetti above the result card', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    const css = readFileSync('src/index.css', 'utf8')
    expect(app).toContain('View Result')
    expect(app).toContain('Next Puzzle →')
    expect(app).toContain("game.status === 'playing'")
    expect(app).toContain('burstConfetti(confettiRef.current)')
    expect(app).toContain('if (next.status === \'won\') {\n          playWin(muted)\n          if (confettiRef.current) burstConfetti(confettiRef.current)')
    expect(app).toContain('WIN_RESULT_DELAY_MS')
    expect(css).toContain('z-index: 9999')
    expect(css).toContain('pointer-events: none')
    expect(readFileSync('public/sw.js', 'utf8')).toContain('goashirts-games-v8')
  })
})
