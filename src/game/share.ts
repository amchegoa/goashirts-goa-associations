import { TIER_EMOJI, type GuessRow } from './types'

export function formatGuessGrid(guesses: GuessRow[]): string {
  return guesses
    .map((guess) => guess.difficulties.map((tier) => TIER_EMOJI[tier]).join(''))
    .join('\n')
}

export function groupsFound(guesses: GuessRow[]): number {
  return guesses.filter((guess) => guess.correct).length
}

export function buildShareText(options: {
  puzzleNumber: number
  theme: string
  guesses: GuessRow[]
  streak: number
  won: boolean
  mistakes: number
  score?: number
}): string {
  const label = `Goa Grid #${options.puzzleNumber} (${options.theme})`
  const grid = formatGuessGrid(options.guesses)
  const found = groupsFound(options.guesses)

  if (!options.won) {
    return [
      `${label} — ${found}/4 Groups! This one got me 😅`,
      grid,
      `Can you crack today’s Goa word puzzle? 👉 https://play.goashirts.com`,
    ].join('\n')
  }

  const result = options.mistakes === 0 ? 'Perfect Solve! 🏆' : 'Solved! 🔥'
  return [
    `${label} — ${result}`,
    grid,
    `Score: ${options.score ?? 0} · Streak: ${options.streak}`,
    `Can you beat my board? Play today’s free Goa word puzzle 👉 https://play.goashirts.com`,
  ].join('\n')
}

export function resultTitle(mistakes: number, won: boolean): string {
  if (!won) return 'The tide turned…'
  if (mistakes === 0) return 'Proper Susegad!'
  if (mistakes === 1) return 'Pure Patrao!'
  if (mistakes === 2) return 'Shack Smart!'
  if (mistakes === 3) return 'Almost Amche!'
  return 'Just in time, re!'
}
