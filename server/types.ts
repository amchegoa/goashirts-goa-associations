import type { CardRarity } from '../src/game/types.ts'

export interface UserRecord {
  id: string
  email: string
  username: string
  displayName: string
  passwordHash: string
  googleSub: string | null
  streakCurrent: number
  streakBest: number
  totalScore: number
  hintsBalance: number
  lastDailyDate: string | null
  createdAt: string
}

export interface CompletionRecord {
  id: string
  userId: string
  puzzleId: number
  mode: 'daily' | 'archive'
  istDate: string
  score: number
  mistakes: number
  stars: number
  completedAt: string
}

export interface UserCardRecord {
  id: string
  serialNumber: number
  cardCode: string
  rarity: CardRarity
  ownerUserId: string
  originalMinterUserId: string
  sourcePuzzleId: number | null
  mintedAt: string
  isTradeable: boolean
}

export interface TransferRecord {
  id: string
  userCardId: string
  fromUserId: string | null
  toUserId: string
  transferType: 'mint' | 'trade' | 'gift'
  note: string | null
  transferredAt: string
}

export interface PublicProfile {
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

export interface MintedCardView {
  id: string
  serialNumber: number
  serialLabel: string
  cardCode: string
  rarity: CardRarity
  mintedAt: string
  sourcePuzzleId: number | null
  name: string
  region: string
}

export interface LeaderboardRow {
  rank: number
  username: string
  displayName: string
  score: number
  streak: number
  holoCount: number
  goldCount: number
}

export interface CompleteInput {
  puzzleId: number
  mode: 'daily' | 'archive'
  istDate: string
  mistakes: number
  hintsUsed: number
  won: boolean
}

export interface GuestSyncItem {
  puzzleId: number
  mode: 'daily' | 'archive'
  istDate: string
  mistakes: number
  hintsUsed: number
  won: boolean
}
