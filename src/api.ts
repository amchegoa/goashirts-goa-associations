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
  return request<{ profile: Profile | null; googleEnabled: boolean }>('/api/auth/me')
}

export function registerAccount(body: {
  email: string
  username: string
  password: string
  displayName: string
  guestProgress: unknown[]
}) {
  return request<{ profile: Profile; minted: MintedCard[] }>('/api/auth/register', {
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

export function completePuzzle(body: {
  puzzleId: number
  mode: 'daily' | 'archive'
  istDate: string
  mistakes: number
  hintsUsed: number
  won: boolean
}) {
  return request<{ profile: Profile; minted: MintedCard[]; duplicate: boolean }>('/api/puzzles/complete', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function fetchMyCards() {
  return request<{ cards: MintedCard[] }>('/api/cards/me')
}

export function fetchLeaderboard(scope: 'daily' | 'alltime') {
  return request<{
    scope: string
    rows: Array<{
      rank: number
      username: string
      displayName: string
      score: number
      streak: number
      holoCount: number
      goldCount: number
    }>
    me: { rank: number; score: number } | null
  }>(`/api/leaderboard?scope=${scope}`)
}
