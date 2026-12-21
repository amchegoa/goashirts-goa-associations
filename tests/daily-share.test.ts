import { describe, expect, it } from 'vitest'
import {
  DAILY_EPOCH_IST,
  formatCountdown,
  getDailyPuzzle,
  getDailyPuzzleNumber,
  getISTDateString,
  msUntilNextIstMidnight,
  streakNudge,
} from '../src/game/daily'
import { getPuzzleById } from '../src/game/puzzles'
import { buildShareCardCaption, buildShareText, formatGuessGrid, resultSubtext, resultTitle } from '../src/game/share'
import { recordDailyResult, EMPTY_STATS } from '../src/game/storage'
import type { GuessRow } from '../src/game/types'

describe('IST daily puzzle selection', () => {
  it('uses Asia/Kolkata calendar dates, including the UTC evening rollover', () => {
    const utcEvening = new Date('2026-12-18T20:00:00.000Z')
    expect(getISTDateString(utcEvening)).toBe('2026-12-19')
    expect(getDailyPuzzleNumber(utcEvening)).toBe(1)
    expect(getDailyPuzzle(utcEvening).id).toBe(31)
  })

  it('is deterministic for a given IST date and advances by puzzle number', () => {
    const dayOne = new Date('2026-12-19T06:00:00.000Z')
    const dayTwo = new Date('2026-12-20T06:00:00.000Z')
    const dayThirtySeven = new Date('2027-01-24T06:00:00.000Z')
    const dayThreeSixtyOne = new Date('2027-12-14T06:00:00.000Z')

    expect(getISTDateString(dayOne)).toBe(DAILY_EPOCH_IST)
    expect(getDailyPuzzleNumber(dayOne)).toBe(1)
    expect(getDailyPuzzle(dayOne).id).toBe(getPuzzleById(31).id)

    expect(getDailyPuzzleNumber(dayTwo)).toBe(2)
    expect(getDailyPuzzle(dayTwo).id).toBe(32)

    expect(getDailyPuzzleNumber(dayThirtySeven)).toBe(37)
    expect(getDailyPuzzle(dayThirtySeven).id).toBe(67)

    expect(getDailyPuzzleNumber(dayThreeSixtyOne)).toBe(361)
    expect(getDailyPuzzle(dayThreeSixtyOne).id).toBe(61)
  })

  it('counts down to the next IST midnight and formats streak nudges', () => {
    const justAfterIstMidnight = new Date('2026-12-19T18:30:01.000Z')
    expect(getISTDateString(justAfterIstMidnight)).toBe('2026-12-20')
    expect(msUntilNextIstMidnight(justAfterIstMidnight)).toBe(86_399_000)
    expect(formatCountdown(3_661_000)).toBe('01:01:01')
    expect(streakNudge(0)).toBe('Play tomorrow to start a streak')
    expect(streakNudge(3)).toBe('🔥 3-day streak · 4 days to 7-day badge')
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
      puzzleNumber: 1,
      theme: 'Welcome to Goa',
      guesses,
      streak: 1,
      won: true,
      mistakes: 0,
      score: 840,
    })
    expect(text).toBe(
      [
        'Goa Connect #1 (Welcome to Goa) — Flawless!',
        '🟨🟨🟨🟨',
        '🟩🟩🟩🟩',
        '🟧🟧🟧🟧',
        '🟦🟦🟦🟦',
        'Score: 840 · Streak: 1 · Groups: 4/4',
        'Can you beat my board? Play today’s free Goa word puzzle 👉 https://play.goashirts.com',
      ].join('\n'),
    )
  })

  it('formats a regular win caption with score and streak', () => {
    const text = buildShareText({
      puzzleNumber: 2,
      theme: 'Goan Kitchen',
      guesses,
      streak: 3,
      won: true,
      mistakes: 1,
      score: 510,
    })
    expect(text).toContain('Goa Connect #2 (Goan Kitchen) — Sharp!')
    expect(text).toContain('Score: 510 · Streak: 3 · Groups: 4/4')
    expect(text).toContain('https://play.goashirts.com')
    expect(text).not.toContain('Goa Associations')
  })

  it('adds rank and a personal invite link for signed-in players', () => {
    const text = buildShareText({
      puzzleNumber: 2,
      theme: 'Goan Kitchen',
      guesses,
      streak: 1,
      won: true,
      mistakes: 0,
      score: 682,
      username: 'robo',
      rank: 1,
    })
    expect(text).toContain('Score: 682 · Rank #1 · Streak: 1 · Groups: 4/4')
    expect(text).toContain('https://play.goashirts.com/?ref=robo')
  })

  it('formats a loss caption without calling it solved', () => {
    const text = buildShareText({
      puzzleNumber: 2,
      theme: 'Goan Kitchen',
      guesses: guesses.slice(0, 2),
      streak: 0,
      won: false,
      mistakes: 4,
      score: 40,
    })
    expect(text).toContain('Goa Connect #2 (Goan Kitchen) — Tough Board')
    expect(text).toContain('https://play.goashirts.com')
    expect(text).not.toContain('Solved')
    expect(text).not.toContain('Goa Associations')
    expect(text).not.toContain('https://goashirts.com')
  })

  it('picks the approved hype ladder titles from mistakes', () => {
    expect(resultTitle(0, true)).toBe('Flawless!')
    expect(resultTitle(1, true)).toBe('Sharp!')
    expect(resultTitle(2, true)).toBe('Solid!')
    expect(resultTitle(3, true)).toBe('Clutch!')
    expect(resultTitle(4, false)).toBe('Tough Board')
  })

  it('picks the approved hype ladder subtexts from mistakes', () => {
    expect(resultSubtext(0, true)).toBe('Zero mistakes')
    expect(resultSubtext(1, true)).toBe('Almost untouched')
    expect(resultSubtext(2, true)).toBe('Clean finish')
    expect(resultSubtext(3, true)).toBe('Saved on the last life')
    expect(resultSubtext(4, false)).toBe('Run it back on the next one')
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

describe('image share card caption', () => {
  const squares = ['🟩', '🟨', '🟦', '🟧', '🟪', '🟥']

  it('builds one crisp line for a daily win with the link', () => {
    const caption = buildShareCardCaption({ mode: 'daily', puzzleNumber: 4, mistakes: 1, won: true })
    expect(caption).toBe('Goa Connect #4 — Sharp! Can you beat my board? 👉 https://play.goashirts.com')
    expect(caption).not.toContain('\n')
  })

  it('labels level mode and never includes the emoji grid or stats', () => {
    const caption = buildShareCardCaption({ mode: 'level', puzzleNumber: 11, mistakes: 3, won: true })
    expect(caption).toBe('Goa Connect Level #11 — Clutch! Can you beat my board? 👉 https://play.goashirts.com')
    for (const square of squares) expect(caption).not.toContain(square)
    expect(caption).not.toContain('Score:')
    expect(caption).not.toContain('Groups:')
  })

  it('keeps the personal referral link', () => {
    const caption = buildShareCardCaption({ mode: 'daily', puzzleNumber: 2, mistakes: 0, won: true, username: 'robo' })
    expect(caption).toBe('Goa Connect #2 — Flawless! Can you beat my board? 👉 https://play.goashirts.com/?ref=robo')
  })

  it('uses a challenge line for a loss', () => {
    const caption = buildShareCardCaption({ mode: 'daily', puzzleNumber: 3, mistakes: 4, won: false })
    expect(caption).toBe('Goa Connect #3 — Tough Board Can you crack today’s Goa word puzzle? 👉 https://play.goashirts.com')
  })
})
