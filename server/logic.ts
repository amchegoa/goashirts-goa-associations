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
}): number {
  if (options.mode !== 'daily') return options.streakCurrent
  if (!options.won) return 0
  if (!options.lastDailyDate) return 1
  if (options.lastDailyDate === options.istDate) return options.streakCurrent
  const yesterday = new Date(Date.parse(`${options.istDate}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)
  return options.lastDailyDate === yesterday ? options.streakCurrent + 1 : 1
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
