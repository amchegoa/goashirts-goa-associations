import type { DailyStats, GameState, LevelRecord, PersistState } from './types'

const STORAGE_KEY = 'goashirts-goa-associations-v1'

export const EMPTY_STATS: DailyStats = {
  gamesPlayed: 0,
  wins: 0,
  streak: 0,
  bestStreak: 0,
  lastCompletedDate: null,
  lastWinDate: null,
}

export function defaultPersist(): PersistState {
  return {
    muted: false,
    dailyStats: { ...EMPTY_STATS },
    dailyDate: null,
    dailyGame: null,
    levels: {},
    seenHowTo: false,
  }
}

export function loadPersist(): PersistState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultPersist()
    const parsed = JSON.parse(raw) as Partial<PersistState>
    return {
      ...defaultPersist(),
      ...parsed,
      dailyStats: { ...EMPTY_STATS, ...parsed.dailyStats },
      levels: parsed.levels ?? {},
    }
  } catch {
    return defaultPersist()
  }
}

export function savePersist(state: PersistState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export function recordDailyResult(
  stats: DailyStats,
  today: string,
  won: boolean,
): DailyStats {
  if (stats.lastCompletedDate === today) {
    return stats
  }

  const gamesPlayed = stats.gamesPlayed + 1
  if (!won) {
    return {
      ...stats,
      gamesPlayed,
      streak: 0,
      lastCompletedDate: today,
    }
  }

  const continued = stats.lastWinDate === getYesterdayISTFromDate(today)
  const streak = continued ? stats.streak + 1 : 1
  return {
    gamesPlayed,
    wins: stats.wins + 1,
    streak,
    bestStreak: Math.max(stats.bestStreak, streak),
    lastCompletedDate: today,
    lastWinDate: today,
  }
}

function getYesterdayISTFromDate(today: string): string {
  const utc = Date.parse(`${today}T00:00:00Z`) - 86_400_000
  return new Date(utc).toISOString().slice(0, 10)
}

export function recordLevelResult(
  levels: Record<string, LevelRecord>,
  puzzleId: number,
  won: boolean,
  mistakes: number,
  hints: number,
  stars: number,
): Record<string, LevelRecord> {
  const key = String(puzzleId)
  const previous = levels[key]
  const next: LevelRecord = {
    completed: true,
    won: previous?.won || won,
    mistakes: previous?.won ? Math.min(previous.mistakes, mistakes) : mistakes,
    hints: previous ? Math.min(previous.hints, hints) : hints,
    stars: Math.max(previous?.stars ?? 0, stars),
  }
  return { ...levels, [key]: next }
}

export function winPercent(stats: DailyStats): number {
  if (stats.gamesPlayed === 0) return 0
  return Math.round((stats.wins / stats.gamesPlayed) * 100)
}

export function isGameState(value: unknown): value is GameState {
  if (!value || typeof value !== 'object') return false
  const game = value as GameState
  return Array.isArray(game.remaining) && typeof game.puzzleId === 'number'
}
