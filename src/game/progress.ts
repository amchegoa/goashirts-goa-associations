import {
  getDailyPuzzleForDate,
  isStarterLevel,
  listPastDailyDates,
  STARTER_LEVEL_COUNT,
} from './daily'
import type { LevelRecord } from './types'

export const CAUGHT_UP_MESSAGE = 'All caught up — next Daily at midnight IST'
export const WIN_RESULT_DELAY_MS = 750

export function solvedPuzzleIds(levels: Record<string, LevelRecord>): number[] {
  return Object.entries(levels)
    .filter(([, record]) => record.completed || record.won)
    .map(([id]) => Number(id))
}

export type NextPlay =
  | { kind: 'starter'; puzzleId: number }
  | { kind: 'past'; puzzleId: number; istDate: string; dailyNumber: number }
  | { kind: 'caught-up' }

export function nextUnsolvedStarterId(currentId: number, solvedIds: Iterable<number>): number | null {
  const solved = new Set(solvedIds)
  const start = isStarterLevel(currentId) ? currentId : 0
  for (let step = 1; step <= STARTER_LEVEL_COUNT; step += 1) {
    const id = ((start + step - 1) % STARTER_LEVEL_COUNT) + 1
    if (!solved.has(id)) return id
  }
  return null
}

export function nextPlayTarget(options: {
  currentPuzzleId: number
  currentMode: 'daily' | 'level' | 'archive'
  solvedIds: Iterable<number>
  today: string
}): NextPlay {
  const solved = new Set(options.solvedIds)
  solved.add(options.currentPuzzleId)

  if (options.currentMode === 'daily' || options.currentMode === 'archive') {
    const starter = nextUnsolvedStarterId(0, solved)
    if (starter) return { kind: 'starter', puzzleId: starter }
  } else {
    const starter = nextUnsolvedStarterId(options.currentPuzzleId, solved)
    if (starter) return { kind: 'starter', puzzleId: starter }
  }

  for (const istDate of listPastDailyDates(options.today)) {
    const puzzle = getDailyPuzzleForDate(istDate)
    if (!solved.has(puzzle.id)) {
      return {
        kind: 'past',
        puzzleId: puzzle.id,
        istDate,
        dailyNumber: listPastDailyDates(options.today).indexOf(istDate) + 1,
      }
    }
  }

  return { kind: 'caught-up' }
}

export function nextUnsolvedLevelId(currentId: number, solvedIds: Iterable<number>): number {
  return nextUnsolvedStarterId(currentId, solvedIds) ?? (isStarterLevel(currentId) ? currentId : 1)
}

/** Guests can play today's Daily plus Starter Levels 1 and 2 (3 free puzzles) before signing in. */
export const GUEST_FREE_STARTER_LEVELS = 2

export function isGuestFreeLevel(levelId: number): boolean {
  return Number.isInteger(levelId) && levelId >= 1 && levelId <= GUEST_FREE_STARTER_LEVELS
}

export type GuestNext = { kind: 'starter'; puzzleId: number } | { kind: 'signin' }

/**
 * Guest Next Puzzle flow: Daily -> Level 1 -> Level 2 -> sign-in prompt.
 * Past dailies and Level 3+ always ask the guest to sign in.
 */
export function guestNextPlay(currentMode: 'daily' | 'level' | 'archive', currentPuzzleId: number): GuestNext {
  if (currentMode === 'daily') return { kind: 'starter', puzzleId: 1 }
  if (currentMode === 'level' && currentPuzzleId === 1) return { kind: 'starter', puzzleId: 2 }
  return { kind: 'signin' }
}

export function guestCanAdvance(currentMode: 'daily' | 'level' | 'archive', currentPuzzleId: number): boolean {
  return guestNextPlay(currentMode, currentPuzzleId).kind === 'starter'
}
