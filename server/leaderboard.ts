import type { AvatarId } from '../src/game/avatars.ts'
import type { GameId, LeaderboardPayload, LeaderboardScope } from './types.ts'

export type { GameId, LeaderboardScope }

export const GAMES: Record<GameId, { gameId: GameId; gameName: string }> = {
  'goa-connect': { gameId: 'goa-connect', gameName: 'Goa Connect' },
}

export function parseGameId(value: unknown): { ok: true; gameId: GameId } | { ok: false; error: string } {
  if (value == null || value === '') return { ok: true, gameId: 'goa-connect' }
  const raw = String(value).trim().toLowerCase()
  if (raw === 'goa-connect') return { ok: true, gameId: 'goa-connect' }
  return { ok: false, error: `Unknown game "${raw}".` }
}

export interface LeaderboardEntry {
  userId: string
  username: string
  displayName: string
  score: number
  streak: number
  solvedCount: number
  stars: number | null
  mistakes: number | null
  completedAt: string | null
  holoCount: number
  goldCount: number
  avatarId: AvatarId
  isFollowing: boolean
}

export function parseLeaderboardScope(value: unknown): LeaderboardScope {
  if (
    value === 'weekly' ||
    value === 'monthly' ||
    value === 'alltime' ||
    value === 'all' ||
    value === 'following'
  ) {
    return value
  }
  return 'daily'
}

export function addDaysISO(isoDate: string, days: number): string {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
}

export function istWeekStart(todayIST: string): string {
  const weekday = new Date(`${todayIST}T00:00:00Z`).getUTCDay()
  const offset = weekday === 0 ? 6 : weekday - 1
  return addDaysISO(todayIST, -offset)
}

export function istMonthStart(todayIST: string): string {
  return `${todayIST.slice(0, 7)}-01`
}

export function leaderboardPeriodLabel(scope: LeaderboardScope, todayIST: string): string {
  if (scope === 'daily') {
    const label = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${todayIST}T00:00:00Z`))
    return `Today · ${label}`
  }
  if (scope === 'weekly') return 'This Week (Mon–Sun)'
  if (scope === 'monthly') {
    return new Intl.DateTimeFormat('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${todayIST}T00:00:00Z`))
  }
  if (scope === 'following') return 'Following'
  return 'All Time'
}

export function completionInScope(
  scope: LeaderboardScope,
  completion: { mode: 'daily' | 'archive'; istDate: string; ranked: boolean },
  todayIST: string,
): boolean {
  if (!completion.ranked) return false
  if (scope === 'alltime' || scope === 'all' || scope === 'following') return true
  if (scope === 'daily') return completion.mode === 'daily' && completion.istDate === todayIST
  const start = scope === 'weekly' ? istWeekStart(todayIST) : istMonthStart(todayIST)
  return completion.istDate >= start && completion.istDate <= todayIST
}

export function compareEntries(scope: LeaderboardScope, a: LeaderboardEntry, b: LeaderboardEntry): number {
  if (b.score !== a.score) return b.score - a.score
  if (scope === 'daily') {
    const aMistakes = a.mistakes ?? 99
    const bMistakes = b.mistakes ?? 99
    if (aMistakes !== bMistakes) return aMistakes - bMistakes
    if (a.completedAt && b.completedAt && a.completedAt !== b.completedAt) {
      return a.completedAt.localeCompare(b.completedAt)
    }
    if (b.streak !== a.streak) return b.streak - a.streak
  }
  return a.username.localeCompare(b.username)
}

export function buildLeaderboardPayload(
  scope: LeaderboardScope,
  todayIST: string,
  entries: LeaderboardEntry[],
  currentUserId?: string,
  gameId: GameId = 'goa-connect',
): LeaderboardPayload {
  const game = GAMES[gameId]
  const sorted = [...entries].sort((a, b) => compareEntries(scope, a, b))
  const rows = sorted.slice(0, 50).map((entry, index) => ({
    rank: index + 1,
    username: entry.username,
    displayName: entry.displayName,
    score: entry.score,
    streak: entry.streak,
    solvedCount: entry.solvedCount,
    stars: scope === 'daily' ? entry.stars : null,
    mistakes: scope === 'daily' ? entry.mistakes : null,
    holoCount: entry.holoCount,
    goldCount: entry.goldCount,
    avatarId: entry.avatarId,
    isCurrentUser: Boolean(currentUserId && entry.userId === currentUserId),
    isFollowing: entry.isFollowing,
  }))
  const meIndex = currentUserId ? sorted.findIndex((entry) => entry.userId === currentUserId) : -1
  const me = meIndex >= 0 ? sorted[meIndex] : null
  const above = meIndex > 0 ? sorted[meIndex - 1] : null
  const pointsToNext = me && meIndex > 0 ? Math.max(1, (above?.score ?? me.score) - me.score) : null
  const nextRankUsername = me && meIndex > 0 ? (above?.username ?? null) : null

  const currentUser = me
    ? {
        rank: meIndex + 1,
        score: me.score,
        streak: me.streak,
        solvedCount: me.solvedCount,
        pointsToNextRank: pointsToNext,
        nextRankUsername,
      }
    : null

  const currentUserRank = me
    ? {
        rank: meIndex + 1,
        totalPlayers: sorted.length,
        score: me.score,
        pointsToNext,
        pointsToNextRank: pointsToNext,
        nextRankUsername,
        solvedCount: me.solvedCount,
        username: me.username,
        avatarId: me.avatarId,
        streak: me.streak,
      }
    : null

  return {
    gameId: game.gameId,
    gameName: game.gameName,
    scope,
    periodLabel: leaderboardPeriodLabel(scope, todayIST),
    totalPlayers: sorted.length,
    // Today: only players who actually scored on today's daily (0-point players are not on the board).
    scoredPlayers: scope === 'daily' ? sorted.filter((entry) => entry.score > 0 || entry.stars !== null).length : sorted.length,
    rows,
    currentUser,
    currentUserRank,
    total: sorted.length,
    me: currentUserRank ? { rank: currentUserRank.rank, score: currentUserRank.score } : null,
  }
}
