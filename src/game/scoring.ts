export function scorePuzzle(options: {
  mistakes: number
  hintsUsed: number
  streak: number
  won: boolean
}): number {
  if (!options.won) return 40
  const base = 400
  const mistakePenalty = options.mistakes * 45
  const hintPenalty = options.hintsUsed * 20
  const perfectBonus = options.mistakes === 0 ? 220 : 0
  const multiplier = 1 + Math.min(Math.max(options.streak, 0), 7) * 0.1
  return Math.max(80, Math.round((base - mistakePenalty - hintPenalty + perfectBonus) * multiplier))
}

export function rarityForWin(mistakes: number): 'common' | 'holo' {
  return mistakes === 0 ? 'holo' : 'common'
}
