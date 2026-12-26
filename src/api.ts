export interface Profile {
  id: string
  email: string
  username: string
  displayName: string
  streakCurrent: number
  streakBest: number
  totalScore: number
  hintsBalance: number
  lastDailyDate: string | null
  avatarId: string
  coins: number
  streakFreezes: number
  dailyRank: number | null
  dailyTotal: number
  allTimeRank: number | null
  allTimeTotal: number
}

export interface MintedCard {
  id: string
  serialNumber: number
  serialLabel: string
  cardCode: string
  rarity: 'common' | 'holo' | 'gold'
  mintedAt: string
  sourcePuzzleId: number | null
  name: string
  region: string
}

class ApiError extends Error {
  status: number
  retryable: boolean
  constructor(message: string, status: number, retryable: boolean) {
    super(message)
    this.status = status
    this.retryable = retryable
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function isTransientStatus(status: number): boolean {
  return status === 502 || status === 503 || status === 504 || status >= 500
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
      ...init,
    })
  } catch (error) {
    throw new ApiError(error instanceof Error ? error.message : 'Network error', 0, true)
  }
  const text = await response.text()
  let data: (T & { error?: string }) | null = null
  try {
    data = JSON.parse(text) as T & { error?: string }
  } catch {
    throw new ApiError('Unexpected response', response.status, true)
  }
  if (!response.ok) {
    throw new ApiError(data.error || 'Request failed', response.status, isTransientStatus(response.status))
  }
  return data
}

async function requestWithRetry<T>(path: string, init: RequestInit | undefined, delays: number[]): Promise<T> {
  let lastError: unknown
  for (let attempt = 0; attempt <= delays.length; attempt += 1) {
    if (attempt > 0) await sleep(delays[attempt - 1])
    try {
      return await request<T>(path, init)
    } catch (error) {
      lastError = error
      const retryable = error instanceof ApiError ? error.retryable : true
      if (!retryable || attempt === delays.length) throw error
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Request failed')
}

export function fetchMe() {
  // 3 attempts: immediate, then ~800ms, then ~1800ms. A cold start must not look signed out.
  return requestWithRetry<{ profile: Profile | null; googleEnabled: boolean; googleClientId: string | null }>(
    '/api/auth/me',
    undefined,
    // 5 attempts spread over ~9s of delays (plus request time) so a slow Render cold start
    // does not look signed out. Normal 200/401 responses return on the first attempt.
    [800, 1500, 2500, 4000],
  )
}

export function fetchAuthConfig() {
  return request<{ googleEnabled: boolean; googleClientId: string | null }>('/api/auth/config')
}

export function googleSignIn(body: {
  credential: string
  username?: string
  avatarId?: string
  ref?: string | null
  guestProgress?: unknown[]
}) {
  return request<{
    needsUsername?: boolean
    email?: string
    displayName?: string
    suggestedUsername?: string
    profile?: Profile
    minted?: MintedCard[]
    referralBonusAwarded?: number
  }>('/api/auth/google', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function recordGuestDailyAttempt(istDate: string) {
  return request<{ ok: true; istDate: string }>('/api/daily/guest-attempt', {
    method: 'POST',
    body: JSON.stringify({ istDate }),
  })
}

export function registerAccount(body: {
  email: string
  username: string
  password: string
  displayName: string
  guestProgress: unknown[]
  avatarId?: string
  ref?: string | null
}) {
  return request<{ profile: Profile; minted: MintedCard[]; referralBonusAwarded: number }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function loginAccount(body: { email: string; password: string; guestProgress?: unknown[] }) {
  return request<{ profile: Profile; minted?: MintedCard[]; referralBonusAwarded?: number }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function logoutAccount() {
  return request<{ ok: true }>('/api/auth/logout', { method: 'POST' })
}

export function updateAvatar(avatarId: string) {
  return request<{ profile: Profile }>('/api/profile/avatar', {
    method: 'PATCH',
    body: JSON.stringify({ avatarId }),
  })
}

export function updateUsername(username: string) {
  return request<{ profile: Profile }>('/api/profile/username', {
    method: 'PATCH',
    body: JSON.stringify({ username }),
  })
}

export function completePuzzle(body: {
  puzzleId: number
  mode: 'daily' | 'archive'
  istDate: string
  mistakes: number
  hintsUsed: number
  bankedHintsUsed?: number
  won: boolean
}) {
  return request<{
    profile: Profile
    minted: MintedCard[]
    duplicate: boolean
    referralBonusAwarded: number
    coinsAwarded: number
    dailyRank: number | null
    dailyTotal: number
    allTimeRank: number | null
    allTimeTotal: number
    ranked: boolean
  }>('/api/completions', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function completePuzzleWithRetry(body: Parameters<typeof completePuzzle>[0]) {
  // Initial try plus 2 retries on network errors, 5xx, or a non-JSON response.
  return requestWithRetry<Awaited<ReturnType<typeof completePuzzle>>>(
    '/api/completions',
    { method: 'POST', body: JSON.stringify(body) },
    [400, 1200],
  )
}

export function spendCoins(body: {
  item: 'extra_life' | 'extra_hint' | 'streak_freeze'
  puzzleId?: number
  mode?: 'daily' | 'archive'
  istDate?: string
}) {
  return request<{
    profile: Profile
    coins: number
    streakFreezes: number
    hintsBalance: number
  }>('/api/coins/spend', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function fetchReferralSummary() {
  return request<{ friendsInvited: number; coinsEarned: number; username: string }>('/api/referrals/me')
}

export interface ProfileDetails {
  bio: string
  showcase: { featuredCards: string[] }
}

export function fetchProfileDetails() {
  return request<{ details: ProfileDetails; followersCount: number; followingCount: number }>('/api/profile/details')
}

export function updateProfileDetails(body: { bio?: string; featuredCards?: string[] }) {
  return request<{ details: ProfileDetails }>('/api/profile/details', {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

export function fetchMyCards() {
  return request<{ cards: MintedCard[] }>('/api/cards/me')
}

export type GameId = 'goa-connect'
export type LeaderboardScope = 'daily' | 'all' | 'following' | 'weekly' | 'monthly' | 'alltime'

export interface LeaderboardRow {
  rank: number
  username: string
  displayName: string
  score: number
  streak: number
  solvedCount: number
  stars: number | null
  mistakes: number | null
  avatarId: string
  isCurrentUser: boolean
  isFollowing: boolean
}

export interface LeaderboardCurrentUser {
  rank: number
  score: number
  streak: number
  solvedCount: number
  pointsToNextRank: number | null
  nextRankUsername: string | null
}

export interface LeaderboardResponse {
  gameId: GameId
  gameName: string
  scope: LeaderboardScope
  periodLabel: string
  totalPlayers: number
  scoredPlayers?: number
  rows: LeaderboardRow[]
  currentUser: LeaderboardCurrentUser | null
  currentUserRank: {
    rank: number
    totalPlayers: number
    score: number
    pointsToNext: number | null
    pointsToNextRank: number | null
    nextRankUsername: string | null
    solvedCount: number
    username: string
    avatarId: string
    streak: number
  } | null
}

export function fetchLeaderboard(scope: LeaderboardScope, game: GameId = 'goa-connect') {
  return request<LeaderboardResponse>(`/api/leaderboard?game=${encodeURIComponent(game)}&scope=${encodeURIComponent(scope)}`)
}

export interface PlayerSearchResult {
  username: string
  avatarId: string
  totalScore: number
  streak: number
  solvedCount: number
  isFollowing: boolean
  followsYou: boolean
  isCurrentUser: boolean
}

export interface FollowListPlayer {
  username: string
  avatarId: string
  totalScore: number
  streak: number
  isFollowing: boolean
  followsYou: boolean
  isCurrentUser: boolean
}

export interface PublicPlayerGameStats {
  gameId: GameId
  gameName: string
  totalScore: number
  dailyStreak: number
  solvedCount: number
  dailyRank: number | null
  allTimeRank: number | null
}

export interface PublicPlayerProfile {
  username: string
  avatarId: string
  bio: string
  followersCount: number
  followingCount: number
  isFollowing: boolean
  followsYou: boolean
  isMutual: boolean
  isCurrentUser: boolean
  games: PublicPlayerGameStats[]
}

export interface FollowMutationResponse {
  isFollowing: boolean
  followsYou: boolean
  isMutual: boolean
  followersCount: number
  followingCount: number
}

export function searchPlayers(query: string, limit = 15) {
  return request<{ players: PlayerSearchResult[] }>(
    `/api/players/search?q=${encodeURIComponent(query)}&limit=${limit}`,
  )
}

export function fetchPlayerProfile(username: string) {
  return request<{ player: PublicPlayerProfile }>(`/api/players/${encodeURIComponent(username)}`)
}

export function followPlayer(username: string) {
  return request<FollowMutationResponse>(`/api/players/${encodeURIComponent(username)}/follow`, {
    method: 'POST',
  })
}

export function unfollowPlayer(username: string) {
  return request<FollowMutationResponse>(`/api/players/${encodeURIComponent(username)}/follow`, {
    method: 'DELETE',
  })
}

export function fetchPlayerFollowers(username: string) {
  return request<{ players: FollowListPlayer[] }>(`/api/players/${encodeURIComponent(username)}/followers`)
}

export function fetchPlayerFollowing(username: string) {
  return request<{ players: FollowListPlayer[] }>(`/api/players/${encodeURIComponent(username)}/following`)
}

export function reportPlayer(username: string, reason: 'bio' | 'username' | 'other' = 'bio') {
  return request<{ ok: boolean }>(`/api/players/${encodeURIComponent(username)}/report`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}
