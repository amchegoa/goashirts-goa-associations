export type LeaderboardScope = 'daily' | 'weekly' | 'monthly' | 'alltime'

export interface LeaderboardEntry {
  userId: string
  username: string
  displayName: string
  score: number
  streak: number
  holoCount: number
  goldCount: number
  avatarId: string
}

export interface CurrentUserRank {
  rank: number
  totalPlayers: number
  score: number
  pointsToNext: number | null
  username: string
  avatarId: string
  streak: number
}

export function parseLeaderboardScope(value: unknown): LeaderboardScope {
  return value === 'weekly' || value === 'monthly' || value === 'alltime' ? value : 'daily'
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
  return 'All Time'
}

export function completionInScope(
  scope: LeaderboardScope,
  completion: { mode: 'daily' | 'archive'; istDate: string; ranked: boolean },
  todayIST: string,
): boolean {
  if (!completion.ranked) return false
  if (scope === 'alltime') return true
  if (scope === 'daily') return completion.mode === 'daily' && completion.istDate === todayIST
  const start = scope === 'weekly' ? istWeekStart(todayIST) : istMonthStart(todayIST)
  return completion.istDate >= start && completion.istDate <= todayIST
}

export function buildLeaderboardPayload(
  scope: LeaderboardScope,
  todayIST: string,
  entries: LeaderboardEntry[],
  currentUserId?: string,
) {
  const sorted = [...entries].sort((a, b) => b.score - a.score || a.username.localeCompare(b.username))
  const rows = sorted.slice(0, 50).map((entry, index) => ({
    rank: index + 1,
    username: entry.username,
    displayName: entry.displayName,
    score: entry.score,
    streak: entry.streak,
    holoCount: entry.holoCount,
    goldCount: entry.goldCount,
    avatarId: entry.avatarId,
    isCurrentUser: Boolean(currentUserId && entry.userId === currentUserId),
  }))
  const meIndex = currentUserId ? sorted.findIndex((entry) => entry.userId === currentUserId) : -1
  const me = meIndex >= 0 ? sorted[meIndex] : null
  const above = meIndex > 0 ? sorted[meIndex - 1] : null
  const currentUserRank: CurrentUserRank | null = me
    ? {
        rank: meIndex + 1,
        totalPlayers: sorted.length,
        score: me.score,
        pointsToNext: meIndex === 0 ? null : Math.max(1, (above?.score ?? me.score) - me.score),
        username: me.username,
        avatarId: me.avatarId,
        streak: me.streak,
      }
    : null

  return {
    scope,
    periodLabel: leaderboardPeriodLabel(scope, todayIST),
    totalPlayers: sorted.length,
    rows,
    currentUserRank,
    total: sorted.length,
    me: currentUserRank ? { rank: currentUserRank.rank, score: currentUserRank.score } : null,
  }
}
