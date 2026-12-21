import { describe, expect, it } from 'vitest'
import { CAUGHT_UP_MESSAGE, nextPlayTarget, nextUnsolvedLevelId, solvedPuzzleIds, WIN_RESULT_DELAY_MS } from '../src/game/progress'
import { getDailyPuzzleForDate, STARTER_LEVEL_COUNT } from '../src/game/daily'
import { normalizeGame } from '../src/game/storage'
import { createGame } from '../src/game/engine'
import { getPuzzleById } from '../src/game/puzzles'

describe('next puzzle selection', () => {
  it('skips the puzzle just finished and any already solved board', () => {
    expect(nextUnsolvedLevelId(2, [2])).toBe(3)
    expect(nextUnsolvedLevelId(2, [2, 3, 4])).toBe(5)
    expect(nextUnsolvedLevelId(2, [1, 2, 3])).toBe(4)
  })

  it('wraps to the first unsolved puzzle instead of replaying the daily', () => {
    const solved = Array.from({ length: 358 }, (_, index) => index + 3)
    expect(nextUnsolvedLevelId(2, [2, ...solved])).toBe(1)
  })

  it('reads completed level records', () => {
    expect(
      solvedPuzzleIds({
        '2': { completed: true, won: true, mistakes: 0, hints: 0, stars: 3, score: 400 },
        '8': { completed: true, won: false, mistakes: 4, hints: 1, stars: 0, score: 0 },
      }),
    ).toEqual([2, 8])
  })
})

describe('starter and daily next puzzle', () => {
  it('jumps from today’s daily to the first unsolved starter level', () => {
    const next = nextPlayTarget({
      currentPuzzleId: 33,
      currentMode: 'daily',
      solvedIds: [33],
      today: '2026-12-21',
    })
    expect(next).toEqual({ kind: 'starter', puzzleId: 1 })
  })

  it('continues through unsolved starter levels and then past dailies', () => {
    const starters = Array.from({ length: STARTER_LEVEL_COUNT }, (_, index) => index + 1)
    const next = nextPlayTarget({
      currentPuzzleId: 12,
      currentMode: 'level',
      solvedIds: starters,
      today: '2026-12-21',
    })
    expect(next).toEqual({
      kind: 'past',
      puzzleId: getDailyPuzzleForDate('2026-12-19').id,
      istDate: '2026-12-19',
      dailyNumber: 1,
    })
  })

  it('shows the midnight message when starters and past dailies are solved', () => {
    const starters = Array.from({ length: STARTER_LEVEL_COUNT }, (_, index) => index + 1)
    const past = [getDailyPuzzleForDate('2026-12-19').id, getDailyPuzzleForDate('2026-12-20').id]
    const next = nextPlayTarget({
      currentPuzzleId: 30,
      currentMode: 'level',
      solvedIds: [...starters, ...past],
      today: '2026-12-21',
    })
    expect(next.kind).toBe('caught-up')
    expect(CAUGHT_UP_MESSAGE).toBe('All caught up — next Daily at midnight IST')
    expect(WIN_RESULT_DELAY_MS).toBeGreaterThanOrEqual(750)
    expect(WIN_RESULT_DELAY_MS).toBeLessThanOrEqual(800)
  })
})

describe('free hint reset', () => {
  it('gives a fresh puzzle one free hint', () => {
    const game = createGame(getPuzzleById(2), 'daily')
    expect(game.freeHintsLeft).toBe(1)
  })

  it('restores a used free hint as spent on a saved board', () => {
    const game = createGame(getPuzzleById(2), 'saved')
    const legacy = { ...game, hintsUsed: 1 } as Partial<typeof game>
    delete legacy.freeHintsLeft
    delete legacy.bankedHintsUsed
    const restored = normalizeGame(legacy as typeof game)
    expect(restored.freeHintsLeft).toBe(0)
    expect(restored.bankedHintsUsed).toBe(1)
  })
})
