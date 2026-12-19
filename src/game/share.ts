import { TIER_EMOJI, type GuessRow, type PlayMode } from './types'

export function formatGuessGrid(guesses: GuessRow[]): string {
  return guesses
    .map((guess) => guess.difficulties.map((tier) => TIER_EMOJI[tier]).join(''))
    .join('\n')
}

export function buildShareText(options: {
  mode: PlayMode
  puzzleNumber: number
  guesses: GuessRow[]
  streak: number
  won: boolean
  score?: number
  rarity?: string
}): string {
  const heading =
    options.mode === 'daily'
      ? `goashirts · Goa Associations #${options.puzzleNumber}`
      : `goashirts · Goa Associations Level ${options.puzzleNumber}`

  const grid = formatGuessGrid(options.guesses)
  const extras = [
    options.score != null ? `Score: ${options.score}` : null,
    options.rarity ? `Card: ${options.rarity}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
  const streakLine =
    options.mode === 'daily'
      ? `Streak: ${options.streak}${options.won && options.streak > 0 ? ' 🔥' : ''} · goashirts.com`
      : `goashirts.com`

  return [heading, grid, extras, streakLine].filter(Boolean).join('\n')
}

export function resultTitle(mistakes: number, won: boolean): string {
  if (!won) return 'The tide turned…'
  if (mistakes === 0) return 'Proper Susegad!'
  if (mistakes === 1) return 'Pure Patrao!'
  if (mistakes === 2) return 'Shack Smart!'
  if (mistakes === 3) return 'Almost Amche!'
  return 'Just in time, re!'
}
