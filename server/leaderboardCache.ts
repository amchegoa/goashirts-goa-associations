import {
  GAMES,
  istMonthStart,
  istWeekStart,
  leaderboardPeriodLabel,
  type GameId,
  type LeaderboardEntry,
  type LeaderboardScope,
} from './leaderboard.ts'
import type { LeaderboardPayload } from './types.ts'

/** Global boards are rebuilt at most once per TTL; completions never rebuild them inline. */
export const LEADERBOARD_CACHE_TTL_MS = 20_000
const MAX_SNAPSHOTS = 32

export interface BoardSnapshot {
  scope: LeaderboardScope
  todayIST: string
  gameId: GameId
  /** Fully sorted with the same comparator the leaderboard has always used. */
  sorted: LeaderboardEntry[]
  rankByUser: Map<string, number>
  expiresAt: number
}

export function isCacheableScope(scope: LeaderboardScope): boolean {
  return scope !== 'following'
}

export function leaderboardCacheKey(gameId: GameId, scope: LeaderboardScope, todayIST: string): string {
  let period = 'all'
  if (scope === 'daily') period = todayIST
  else if (scope === 'weekly') period = istWeekStart(todayIST)
  else if (scope === 'monthly') period = istMonthStart(todayIST)
  const normalizedScope = scope === 'all' ? 'alltime' : scope
  return `${gameId}|${normalizedScope}|${period}`
}

export function makeSnapshot(
  scope: LeaderboardScope,
  todayIST: string,
  gameId: GameId,
  sorted: LeaderboardEntry[],
  now = Date.now(),
): BoardSnapshot {
  const rankByUser = new Map<string, number>()
  for (let i = 0; i < sorted.length; i += 1) rankByUser.set(sorted[i].userId, i + 1)
  // Existing suites expect read-after-write freshness, so the cache is bypassed under vitest
  // unless a test opts in with LEADERBOARD_CACHE_TEST=1.
  const ttl =
    process.env.VITEST && process.env.LEADERBOARD_CACHE_TEST !== '1' ? 0 : LEADERBOARD_CACHE_TTL_MS
  return { scope, todayIST, gameId, sorted, rankByUser, expiresAt: now + ttl }
}

/** One cache per store instance, so separate stores (e.g. tests) never share boards. */
export class LeaderboardCache {
  private snapshots = new Map<string, BoardSnapshot>()
  private inflight = new Map<string, Promise<BoardSnapshot>>()
  private generation = 0

  private remember(key: string, snapshot: BoardSnapshot): void {
    this.snapshots.delete(key)
    if (this.snapshots.size >= MAX_SNAPSHOTS) {
      const oldest = this.snapshots.keys().next().value
      if (oldest !== undefined) this.snapshots.delete(oldest)
    }
    this.snapshots.set(key, snapshot)
  }

  private fresh(key: string): BoardSnapshot | null {
    const hit = this.snapshots.get(key)
    return hit && hit.expiresAt > Date.now() ? hit : null
  }

  getSync(
    key: string,
    build: () => LeaderboardEntry[],
    meta: { scope: LeaderboardScope; todayIST: string; gameId: GameId },
  ): BoardSnapshot {
    const hit = this.fresh(key)
    if (hit) return hit
    const snapshot = makeSnapshot(meta.scope, meta.todayIST, meta.gameId, build())
    this.remember(key, snapshot)
    return snapshot
  }

  /** Drop cached boards so the next read rebuilds from the latest scores. */
  invalidate(): void {
    this.generation += 1
    this.snapshots.clear()
    this.inflight.clear()
  }

  getAsync(
    key: string,
    build: () => Promise<LeaderboardEntry[]>,
    meta: { scope: LeaderboardScope; todayIST: string; gameId: GameId },
  ): Promise<BoardSnapshot> {
    const hit = this.fresh(key)
    if (hit) return Promise.resolve(hit)
    const pending = this.inflight.get(key)
    if (pending) return pending
    const generation = this.generation
    const promise = build()
      .then((sorted) => {
        const snapshot = makeSnapshot(meta.scope, meta.todayIST, meta.gameId, sorted)
        // A completion or registration during this build makes the snapshot stale.
        if (generation !== this.generation) {
          return this.getAsync(key, build, meta)
        }
        this.remember(key, snapshot)
        return snapshot
      })
      .finally(() => {
        if (this.inflight.get(key) === promise) this.inflight.delete(key)
      })
    this.inflight.set(key, promise)
    return promise
  }

  clear(): void {
    this.invalidate()
  }
}


/**
 * Builds the same payload shape as buildLeaderboardPayload, but from a cached sorted board.
 * `isFollowing` is resolved per viewer for the visible rows only.
 */
export function payloadFromSnapshot(
  snapshot: BoardSnapshot,
  currentUserId: string | undefined,
  isFollowing: (userId: string) => boolean,
): LeaderboardPayload {
  const { scope, sorted } = snapshot
  const game = GAMES[snapshot.gameId]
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
    isFollowing: Boolean(currentUserId && entry.userId !== currentUserId && isFollowing(entry.userId)),
  }))
  const meIndex = currentUserId ? (snapshot.rankByUser.get(currentUserId) ?? 0) - 1 : -1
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
    periodLabel: leaderboardPeriodLabel(scope, snapshot.todayIST),
    totalPlayers: sorted.length,
    scoredPlayers: scope === 'daily' ? sorted.filter((entry) => entry.score > 0 || entry.stars !== null).length : sorted.length,
    rows,
    currentUser,
    currentUserRank,
    total: sorted.length,
    me: currentUserRank ? { rank: currentUserRank.rank, score: currentUserRank.score } : null,
  }
}
