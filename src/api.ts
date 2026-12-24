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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  })
  const data = (await response.json()) as T & { error?: string }
  if (!response.ok) {
    throw new Error(data.error || 'Request failed')
  }
  return data
}

export function fetchMe() {
  return request<{ profile: Profile | null; googleEnabled: boolean; googleClientId: string | null }>('/api/auth/me')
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

export function loginAccount(body: { email: string; password: string }) {
  return request<{ profile: Profile }>('/api/auth/login', {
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
  return request<{ details: ProfileDetails }>('/api/profile/details')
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

export type LeaderboardScope = 'daily' | 'weekly' | 'monthly' | 'alltime'

export interface LeaderboardRow {
  rank: number
  username: string
  displayName: string
  score: number
  streak: number
  avatarId: string
  isCurrentUser: boolean
}

export interface LeaderboardResponse {
  scope: LeaderboardScope
  periodLabel: string
  totalPlayers: number
  rows: LeaderboardRow[]
  currentUserRank: {
    rank: number
    totalPlayers: number
    score: number
    pointsToNext: number | null
    username: string
    avatarId: string
    streak: number
  } | null
}

export function fetchLeaderboard(scope: LeaderboardScope) {
  return request<LeaderboardResponse>(`/api/leaderboard?scope=${scope}`)
}
