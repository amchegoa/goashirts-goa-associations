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
