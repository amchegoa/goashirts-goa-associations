import { getPuzzleByIndex, PUZZLES } from './puzzles'
import type { Puzzle } from './types'

export const DAILY_EPOCH_IST = '2026-12-19'
export const IST_TIME_ZONE = 'Asia/Kolkata'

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

export function getDailyPuzzleNumber(now: Date = new Date()): number {
  const today = getISTDateString(now)
  const delta = daysBetweenISO(DAILY_EPOCH_IST, today)
  return Math.max(1, delta + 1)
}

export function getDailyPuzzleIndex(now: Date = new Date()): number {
  const number = getDailyPuzzleNumber(now)
  return (number - 1) % PUZZLES.length
}

export function getDailyPuzzle(now: Date = new Date()): Puzzle {
  return getPuzzleByIndex(getDailyPuzzleIndex(now))
}

export function getYesterdayIST(now: Date = new Date()): string {
  const today = getISTDateString(now)
  const utc = Date.parse(`${today}T00:00:00Z`) - 86_400_000
  return new Date(utc).toISOString().slice(0, 10)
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
