import type { CardRarity } from '../src/game/types.ts'
import type { AvatarId } from '../src/game/avatars.ts'
import type { CoinSpendItem } from '../src/game/coins.ts'

export type GameId = 'goa-connect'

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
  avatarId: AvatarId
  coins: number
  streakFreezes: number
  referredByUserId: string | null
  referralRewarded: boolean
  signupDeviceId: string | null
  signupIpHash: string | null
  emailVerified: boolean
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
  ranked: boolean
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

export interface CoinTransaction {
  id: string
  userId: string
  delta: number
  reason: string
  meta: Record<string, unknown>
  createdAt: string
}

export interface FollowRecord {
  followerUserId: string
  followedUserId: string
  createdAt: string
}

export type ReportReason = 'bio' | 'username' | 'other'

export interface ReportRecord {
  id: string
  reporterUserId: string
  reportedUserId: string
  reason: ReportReason
  createdAt: string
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
  avatarId: AvatarId
  coins: number
  streakFreezes: number
  dailyRank: number | null
  dailyTotal: number
  allTimeRank: number | null
  allTimeTotal: number
}

export interface PlayerGameStats {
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
  avatarId: AvatarId
  bio: string
  followersCount: number
  followingCount: number
  isFollowing: boolean
  followsYou: boolean
  isMutual: boolean
  isCurrentUser: boolean
  games: PlayerGameStats[]
}

export interface PlayerSearchItem {
  username: string
  avatarId: AvatarId
  totalScore: number
  streak: number
  solvedCount: number
  isFollowing: boolean
  followsYou: boolean
  isCurrentUser: boolean
}

export interface FollowListItem {
  username: string
  avatarId: AvatarId
  totalScore: number
  streak: number
  isFollowing: boolean
  followsYou: boolean
  isCurrentUser: boolean
}

export interface FollowMutationResult {
  isFollowing: boolean
  followsYou: boolean
  isMutual: boolean
  followersCount: number
  followingCount: number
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

export type LeaderboardScope = 'daily' | 'weekly' | 'monthly' | 'alltime' | 'all' | 'following'

export interface LeaderboardRow {
  rank: number
  username: string
  displayName: string
  score: number
  streak: number
  solvedCount: number
  stars: number | null
  mistakes: number | null
  holoCount: number
  goldCount: number
  avatarId: AvatarId
  isCurrentUser: boolean
  isFollowing: boolean
}

export interface CurrentUserSummary {
  rank: number
  score: number
  streak: number
  solvedCount: number
  pointsToNextRank: number | null
  nextRankUsername: string | null
}

export interface CurrentUserRank {
  rank: number
  totalPlayers: number
  score: number
  pointsToNext: number | null
  pointsToNextRank: number | null
  nextRankUsername: string | null
  solvedCount: number
  username: string
  avatarId: AvatarId
  streak: number
}

export interface LeaderboardPayload {
  gameId: GameId
  gameName: string
  scope: LeaderboardScope
  periodLabel: string
  totalPlayers: number
  /** Players who scored in this scope (Today excludes players with no daily score). */
  scoredPlayers?: number
  rows: LeaderboardRow[]
  currentUser: CurrentUserSummary | null
  currentUserRank: CurrentUserRank | null
  total: number
  me: { rank: number; score: number } | null
}

export interface CompleteInput {
  puzzleId: number
  mode: 'daily' | 'archive'
  istDate: string
  mistakes: number
  hintsUsed: number
  bankedHintsUsed?: number
  won: boolean
  deviceId?: string | null
  guestSync?: boolean
}

export interface CompleteResult {
  profile: PublicProfile
  minted: MintedCardView[]
  duplicate: boolean
  referralBonusAwarded: number
  coinsAwarded: number
  ranked: boolean
  dailyRank: number | null
  dailyTotal: number
  allTimeRank: number | null
  allTimeTotal: number
}

export interface PlayerRanks {
  dailyRank: number | null
  dailyTotal: number
  allTimeRank: number | null
  allTimeTotal: number
}

export interface GuestSyncItem {
  puzzleId: number
  mode: 'daily' | 'archive'
  istDate: string
  mistakes: number
  hintsUsed: number
  bankedHintsUsed?: number
  won: boolean
}

export interface CreateUserInput {
  email: string
  username: string
  displayName: string
  passwordHash: string
  avatarId?: string
  referredByUserId?: string | null
  googleSub?: string | null
  emailVerified?: boolean
  signupDeviceId?: string | null
  signupIpHash?: string | null
}

export interface SpendInput {
  item: CoinSpendItem
  puzzleId?: number
  mode?: 'daily' | 'archive'
  istDate?: string
}

export interface SpendResult {
  profile: PublicProfile
  coins: number
  streakFreezes: number
  hintsBalance: number
}
