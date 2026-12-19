import { getAvatar, isAvatarId, type AvatarId } from '../src/game/avatars.ts'
import type { PublicProfile, UserRecord } from './types.ts'

export function normalizeAvatarId(value: string | undefined | null): AvatarId {
  return value && isAvatarId(value) ? value : 'palm'
}

export function publicProfile(user: UserRecord): PublicProfile {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.displayName,
    streakCurrent: user.streakCurrent,
    streakBest: user.streakBest,
    totalScore: user.totalScore,
    hintsBalance: user.hintsBalance,
    lastDailyDate: user.lastDailyDate,
    avatarId: normalizeAvatarId(user.avatarId),
    coins: user.coins,
    streakFreezes: user.streakFreezes,
    dailyRank: null,
    dailyTotal: 0,
    allTimeRank: null,
    allTimeTotal: 0,
  }
}

export function withRanks(profile: PublicProfile, ranks: {
  dailyRank: number | null
  dailyTotal: number
  allTimeRank: number | null
  allTimeTotal: number
}): PublicProfile {
  return { ...profile, ...ranks }
}

export function avatarOrPalm(value: string | undefined | null): AvatarId {
  return getAvatar(value).id
}
