import type { DailyStats, GameState, GuestCard, LevelRecord, PersistState } from './types'
import { STARTING_HINTS } from './types'

const STORAGE_KEY = 'goashirts-goa-associations-v2'
export const RULES_SEEN_KEY = 'goashirts_games_seen_rules_v1'

export function hasSeenRules(): boolean {
  try {
    return localStorage.getItem(RULES_SEEN_KEY) === '1'
  } catch {
    return false
  }
}

export function markRulesSeen(): void {
  try {
    localStorage.setItem(RULES_SEEN_KEY, '1')
  } catch {
    // Ignore private-mode storage failures.
  }
}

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
    seenOnboarding: false,
    hintsBalance: STARTING_HINTS,
    totalScore: 0,
    guestCards: [],
    guestSerial: 1,
    guestLog: [],
    dailyScore: null,
    dailyScoreDate: null,
    unsavedSolves: [],
  }
}

export function normalizeGame(game: GameState): GameState {
  const hintsUsed = game.hintsUsed ?? 0
  const freeHintsLeft = game.freeHintsLeft ?? (hintsUsed > 0 ? 0 : 1)
  const bankedHintsUsed = game.bankedHintsUsed ?? (freeHintsLeft === 0 && game.freeHintsLeft == null ? hintsUsed : 0)
  return {
    ...game,
    extraLivesUsed: game.extraLivesUsed ?? 0,
    freeHintsLeft,
    bankedHintsUsed,
  }
}

export function loadPersist(): PersistState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultPersist()
    const parsed = JSON.parse(raw) as Partial<PersistState>
    const dailyGame = parsed.dailyGame ? normalizeGame(parsed.dailyGame) : null
    return {
      ...defaultPersist(),
      ...parsed,
      dailyStats: { ...EMPTY_STATS, ...parsed.dailyStats },
      dailyGame,
      levels: parsed.levels ?? {},
      guestCards: parsed.guestCards ?? [],
      guestLog: parsed.guestLog ?? [],
      dailyScore: typeof parsed.dailyScore === 'number' ? parsed.dailyScore : null,
      dailyScoreDate: typeof parsed.dailyScoreDate === 'string' ? parsed.dailyScoreDate : null,
      unsavedSolves: Array.isArray(parsed.unsavedSolves) ? parsed.unsavedSolves : [],
    }
  } catch {
    return defaultPersist()
  }
}

export function savePersist(state: PersistState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export function recordDailyResult(stats: DailyStats, today: string, won: boolean): DailyStats {
  if (stats.lastCompletedDate === today) return stats
  const gamesPlayed = stats.gamesPlayed + 1
  if (!won) {
    return { ...stats, gamesPlayed, streak: 0, lastCompletedDate: today }
  }
  const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)
  const streak = stats.lastWinDate === yesterday ? stats.streak + 1 : 1
  return {
    gamesPlayed,
    wins: stats.wins + 1,
    streak,
    bestStreak: Math.max(stats.bestStreak, streak),
    lastCompletedDate: today,
    lastWinDate: today,
  }
}

export function recordLevelResult(
  levels: Record<string, LevelRecord>,
  puzzleId: number,
  won: boolean,
  mistakes: number,
  hints: number,
  stars: number,
  score: number,
): Record<string, LevelRecord> {
  const key = String(puzzleId)
  const previous = levels[key]
  return {
    ...levels,
    [key]: {
      completed: true,
      won: previous?.won || won,
      mistakes: previous?.won ? Math.min(previous.mistakes, mistakes) : mistakes,
      hints: previous ? Math.min(previous.hints, hints) : hints,
      stars: Math.max(previous?.stars ?? 0, stars),
      score: Math.max(previous?.score ?? 0, score),
    },
  }
}

export function mintGuestCard(
  state: PersistState,
  cardCode: string,
  rarity: GuestCard['rarity'],
  sourcePuzzleId: number | null,
): { state: PersistState; card: GuestCard | null } {
  if (state.guestCards.some((card) => card.cardCode === cardCode)) {
    return { state, card: null }
  }
  const card: GuestCard = {
    serialNumber: state.guestSerial,
    cardCode,
    rarity,
    mintedAt: new Date().toISOString(),
    sourcePuzzleId,
  }
  return {
    card,
    state: {
      ...state,
      guestSerial: state.guestSerial + 1,
      guestCards: [...state.guestCards, card],
    },
  }
}

export function winPercent(stats: DailyStats): number {
  if (stats.gamesPlayed === 0) return 0
  return Math.round((stats.wins / stats.gamesPlayed) * 100)
}

// Profile bio written by the earlier local preview (kept only on this device).
// Read once so it can be moved to the player's account, then cleared.
const legacyBioKey = (userId: string) => `goashirts_profile_bio_v1:${userId}`

export function readLegacyProfileBio(userId: string): string {
  try {
    return localStorage.getItem(legacyBioKey(userId)) ?? ''
  } catch {
    return ''
  }
}

export function clearLegacyProfileBio(userId: string): void {
  try {
    localStorage.removeItem(legacyBioKey(userId))
  } catch {
    /* storage unavailable */
  }
}
