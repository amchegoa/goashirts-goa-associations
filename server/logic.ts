import { goldMilestonesForProgress, puzzleCardCode, GOLD_CARDS } from '../src/game/cards.ts'
import { rarityForWin, scorePuzzle } from '../src/game/scoring.ts'
import { starsForResult } from '../src/game/engine.ts'
import type { CardRarity } from '../src/game/types.ts'

export function nextStreak(options: {
  lastDailyDate: string | null
  streakCurrent: number
  istDate: string
  won: boolean
  mode: 'daily' | 'archive'
  streakFreezes?: number
}): number {
  return nextStreakDetailed(options).streak
}

export function nextStreakDetailed(options: {
  lastDailyDate: string | null
  streakCurrent: number
  istDate: string
  won: boolean
  mode: 'daily' | 'archive'
  streakFreezes?: number
}): { streak: number; freezeUsed: boolean } {
  if (options.mode !== 'daily') return { streak: options.streakCurrent, freezeUsed: false }
  if (!options.won) return { streak: 0, freezeUsed: false }
  if (!options.lastDailyDate) return { streak: 1, freezeUsed: false }
  if (options.lastDailyDate === options.istDate) return { streak: options.streakCurrent, freezeUsed: false }
  const yesterday = shiftIstDate(options.istDate, -1)
  if (options.lastDailyDate === yesterday) return { streak: options.streakCurrent + 1, freezeUsed: false }
  const twoDaysAgo = shiftIstDate(options.istDate, -2)
  if (options.lastDailyDate === twoDaysAgo && (options.streakFreezes ?? 0) > 0) {
    return { streak: options.streakCurrent + 1, freezeUsed: true }
  }
  return { streak: 1, freezeUsed: false }
}

function shiftIstDate(istDate: string, days: number): string {
  return new Date(Date.parse(`${istDate}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
}

export function completionScore(options: {
  mistakes: number
  hintsUsed: number
  streak: number
  won: boolean
}): number {
  return scorePuzzle(options)
}

export function starsFor(won: boolean, mistakes: number): number {
  return starsForResult(won, mistakes)
}

export function cardRarityForWin(mistakes: number): CardRarity {
  return rarityForWin(mistakes)
}

export function puzzleCardFor(puzzleId: number): string {
  return puzzleCardCode(puzzleId)
}

export function earnedGoldCodes(completedPuzzleIds: number[], streak: number): string[] {
  const keys = new Set(goldMilestonesForProgress({ completedPuzzleIds, streak }))
  return GOLD_CARDS.filter((card) => card.milestoneKey && keys.has(card.milestoneKey)).map((card) => card.cardCode)
}
