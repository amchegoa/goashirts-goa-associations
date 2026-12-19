export const STARTING_COINS = 30
export const SIGNUP_COINS = 30
export const REFERRAL_COINS = 50
export const DAILY_WIN_COINS = 10
export const PERFECT_DAILY_COINS = 15
export const STREAK_MILESTONE_COINS = 25
export const EXTRA_LIFE_COST = 25
export const EXTRA_HINT_COST = 15
export const STREAK_FREEZE_COST = 40
export const MAX_EXTRA_LIVES = 2
export const PENDING_REF_KEY = 'goashirts_pending_ref'

export type CoinSpendItem = 'extra_life' | 'extra_hint' | 'streak_freeze'

export const COIN_COSTS: Record<CoinSpendItem, number> = {
  extra_life: EXTRA_LIFE_COST,
  extra_hint: EXTRA_HINT_COST,
  streak_freeze: STREAK_FREEZE_COST,
}

export function inviteUrl(username?: string | null): string {
  return username ? `https://play.goashirts.com/?ref=${username}` : 'https://play.goashirts.com'
}

export function inviteHostPath(username?: string | null): string {
  return username ? `play.goashirts.com/?ref=${username}` : 'play.goashirts.com'
}

export function puzzleSpendKey(options: { mode: string; puzzleId: number; istDate: string }): string {
  return options.mode === 'daily' ? `daily:${options.istDate}:${options.puzzleId}` : `archive:${options.puzzleId}`
}
