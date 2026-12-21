import type { GameState } from './types'

export const SWOOP_MS = 420
export const BANNER_LOCK_MS = 300
export const RESULT_AFTER_BANNER_MS = 750

export function holdBoardForSwoop(game: GameState): GameState {
  return game
}

export function swoopWindowMs(reducedMotion: boolean): number {
  return reducedMotion ? 0 : SWOOP_MS
}
