import { describe, expect, it } from 'vitest'
import {
  DAILY_EPOCH_IST,
  getDailyPuzzle,
  getDailyPuzzleNumber,
  getISTDateString,
} from '../src/game/daily'
import { getPuzzleById } from '../src/game/puzzles'
import { buildShareText, formatGuessGrid, resultTitle } from '../src/game/share'
import { recordDailyResult, EMPTY_STATS } from '../src/game/storage'
import type { GuessRow } from '../src/game/types'

describe('IST daily puzzle selection', () => {
  it('uses Asia/Kolkata calendar dates, including the UTC evening rollover', () => {
    const utcEvening = new Date('2026-12-18T20:00:00.000Z')
    expect(getISTDateString(utcEvening)).toBe('2026-12-19')
    expect(getDailyPuzzleNumber(utcEvening)).toBe(1)
    expect(getDailyPuzzle(utcEvening).id).toBe(1)
  })

  it('is deterministic for a given IST date and advances by puzzle number', () => {
    const dayOne = new Date('2026-12-19T06:00:00.000Z')
    const dayTwo = new Date('2026-12-20T06:00:00.000Z')
    const dayThirtySeven = new Date('2027-01-24T06:00:00.000Z')
    const dayThreeSixtyOne = new Date('2027-12-14T06:00:00.000Z')

    expect(getISTDateString(dayOne)).toBe(DAILY_EPOCH_IST)
    expect(getDailyPuzzleNumber(dayOne)).toBe(1)
    expect(getDailyPuzzle(dayOne).id).toBe(getPuzzleById(1).id)

    expect(getDailyPuzzleNumber(dayTwo)).toBe(2)
    expect(getDailyPuzzle(dayTwo).id).toBe(2)

    expect(getDailyPuzzleNumber(dayThirtySeven)).toBe(37)
    expect(getDailyPuzzle(dayThirtySeven).id).toBe(37)

    expect(getDailyPuzzleNumber(dayThreeSixtyOne)).toBe(361)
    expect(getDailyPuzzle(dayThreeSixtyOne).id).toBe(1)
  })
})

describe('share text and results copy', () => {
  const guesses: GuessRow[] = [
    { words: ['PALOLEM', 'ANJUNA', 'CALANGUTE', 'MORJIM'], difficulties: [1, 1, 1, 1], correct: true },
    { words: ['FISH THALI', 'SOLKADI', 'KHATKHATE', 'BHAJI PAV'], difficulties: [2, 2, 2, 2], correct: true },
    { words: ['SHIGMO', 'NARKASUR', 'SAO JOAO', 'CARNAVAL'], difficulties: [3, 3, 3, 3], correct: true },
    { words: ['SUSEGAD', 'SCOOTER', 'PAACH MINTAN', 'SHACK'], difficulties: [4, 4, 4, 4], correct: true },
  ]

  it('builds the emoji grid from guess difficulties', () => {
    expect(formatGuessGrid(guesses)).toBe(['🟨🟨🟨🟨', '🟩🟩🟩🟩', '🟧🟧🟧🟧', '🟦🟦🟦🟦'].join('\n'))
  })

  it('formats the daily WhatsApp share card', () => {
    const text = buildShareText({
      mode: 'daily',
      puzzleNumber: 1,
      guesses,
      streak: 1,
      won: true,
    })
    expect(text).toBe(
      ['goashirts · Goa Associations #1', '🟨🟨🟨🟨', '🟩🟩🟩🟩', '🟧🟧🟧🟧', '🟦🟦🟦🟦', 'Streak: 1 🔥 · goashirts.com'].join(
        '\n',
      ),
    )
  })

  it('picks result titles from mistakes', () => {
    expect(resultTitle(0, true)).toBe('Proper Susegad!')
    expect(resultTitle(1, true)).toBe('Pure Patrao!')
    expect(resultTitle(2, false)).toBe('The tide turned…')
  })
})

describe('daily stats', () => {
  it('starts a streak on the first win and continues the next IST day', () => {
    const first = recordDailyResult(EMPTY_STATS, '2026-12-19', true)
    expect(first.streak).toBe(1)
    expect(first.wins).toBe(1)
    expect(first.gamesPlayed).toBe(1)

    const second = recordDailyResult(first, '2026-12-20', true)
    expect(second.streak).toBe(2)
    expect(second.bestStreak).toBe(2)

    const missed = recordDailyResult(second, '2026-12-22', true)
    expect(missed.streak).toBe(1)
    expect(missed.bestStreak).toBe(2)
  })
})
