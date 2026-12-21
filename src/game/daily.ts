import { getPuzzleById } from './puzzles'
import type { Puzzle } from './types'

export const DAILY_EPOCH_IST = '2026-12-19'
export const IST_TIME_ZONE = 'Asia/Kolkata'
export const STARTER_LEVEL_COUNT = 30
export const DAILY_POOL_COUNT = 330
export const DAILY_PUZZLE_OFFSET = 30

export function getISTDateString(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

export function daysBetweenISO(from: string, to: string): number {
  const start = Date.parse(`${from}T00:00:00Z`)
  const end = Date.parse(`${to}T00:00:00Z`)
  return Math.round((end - start) / 86_400_000)
}

export function shiftIstDate(istDate: string, days: number): string {
  return new Date(Date.parse(`${istDate}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
}

export function getDailyPuzzleNumber(now: Date = new Date()): number {
  return getDailyPuzzleNumberForDate(getISTDateString(now))
}

export function getDailyPuzzleNumberForDate(istDate: string): number {
  const delta = daysBetweenISO(DAILY_EPOCH_IST, istDate)
  return Math.max(1, delta + 1)
}

export function dailyPuzzleIdForNumber(dailyNumber: number): number {
  const wrapped = ((dailyNumber - 1) % DAILY_POOL_COUNT + DAILY_POOL_COUNT) % DAILY_POOL_COUNT
  return DAILY_PUZZLE_OFFSET + wrapped + 1
}

export function getDailyPuzzleIndex(now: Date = new Date()): number {
  return dailyPuzzleIdForNumber(getDailyPuzzleNumber(now)) - 1
}

export function getDailyPuzzle(now: Date = new Date()): Puzzle {
  return getPuzzleById(dailyPuzzleIdForNumber(getDailyPuzzleNumber(now)))
}

export function getDailyPuzzleForDate(istDate: string): Puzzle {
  return getPuzzleById(dailyPuzzleIdForNumber(getDailyPuzzleNumberForDate(istDate)))
}

export function isStarterLevel(puzzleId: number): boolean {
  return puzzleId >= 1 && puzzleId <= STARTER_LEVEL_COUNT
}

export function isDailyPuzzleId(puzzleId: number): boolean {
  return puzzleId > STARTER_LEVEL_COUNT && puzzleId <= STARTER_LEVEL_COUNT + DAILY_POOL_COUNT
}

export function listPastDailyDates(today: string = getISTDateString()): string[] {
  const dates: string[] = []
  let cursor = DAILY_EPOCH_IST
  while (cursor < today) {
    dates.push(cursor)
    cursor = shiftIstDate(cursor, 1)
  }
  return dates
}

export function unlockedPastDailyPuzzleIds(today: string = getISTDateString()): number[] {
  const todayId = getDailyPuzzleForDate(today).id
  const ids = new Set<number>()
  for (const date of listPastDailyDates(today)) {
    const id = getDailyPuzzleForDate(date).id
    if (id !== todayId) ids.add(id)
  }
  return [...ids]
}

export function isFutureDailyRequest(options: {
  puzzleId?: number
  istDate?: string
  today?: string
}): boolean {
  const today = options.today ?? getISTDateString()
  if (options.istDate && options.istDate > today) return true
  if (options.puzzleId && isDailyPuzzleId(options.puzzleId)) {
    const todayId = getDailyPuzzleForDate(today).id
    const unlocked = new Set(unlockedPastDailyPuzzleIds(today))
    if (options.puzzleId !== todayId && !unlocked.has(options.puzzleId)) return true
  }
  return false
}

export function dailyAccessError(options: {
  puzzleId: number
  mode: 'daily' | 'archive'
  istDate: string
  today?: string
  guestSync?: boolean
}): { status: number; error: string } | null {
  const today = options.today ?? getISTDateString()
  if (isFutureDailyRequest({ puzzleId: options.puzzleId, istDate: options.istDate, today })) {
    return { status: 403, error: 'That daily puzzle is not unlocked yet.' }
  }
  if (options.mode === 'daily') {
    if (options.istDate !== today && !options.guestSync) {
      return { status: 400, error: 'Only today’s daily counts for the leaderboard and streak.' }
    }
    const expected = getDailyPuzzleForDate(options.guestSync ? options.istDate : today).id
    if (options.puzzleId !== expected) {
      return { status: 400, error: 'That puzzle is not the daily for this date.' }
    }
    return null
  }
  if (isStarterLevel(options.puzzleId)) return null
  if (unlockedPastDailyPuzzleIds(today).includes(options.puzzleId)) return null
  if (options.puzzleId === getDailyPuzzleForDate(today).id) {
    return { status: 400, error: 'Today’s daily must be played as the daily puzzle.' }
  }
  return { status: 403, error: 'That daily puzzle is not unlocked yet.' }
}

export function getYesterdayIST(now: Date = new Date()): string {
  return shiftIstDate(getISTDateString(now), -1)
}

export function msUntilNextIstMidnight(now: Date = new Date()): number {
  const today = getISTDateString(now)
  const nextMidnight = Date.parse(`${today}T00:00:00+05:30`) + 86_400_000
  return Math.max(0, nextMidnight - now.getTime())
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function streakNudge(streak: number): string {
  if (streak <= 0) return 'Play tomorrow to start a streak'
  if (streak < 7) {
    const left = 7 - streak
    return `🔥 ${streak}-day streak · ${left} day${left === 1 ? '' : 's'} to 7-day badge`
  }
  if (streak === 7) return '🔥 7-day streak · 7-day badge unlocked'
  return `🔥 ${streak}-day streak · play tomorrow to keep it`
}
