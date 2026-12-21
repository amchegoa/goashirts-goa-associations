import { inviteUrl } from './coins'
import { TIER_EMOJI, type GuessRow } from './types'

export function formatGuessGrid(guesses: GuessRow[]): string {
  return guesses
    .map((guess) => guess.difficulties.map((tier) => TIER_EMOJI[tier]).join(''))
    .join('\n')
}

export function groupsFound(guesses: GuessRow[]): number {
  return guesses.filter((guess) => guess.correct).length
}

export function formatRankLabel(rank?: number | null): string | null {
  return rank && rank > 0 ? `Rank #${rank}` : null
}

export function buildShareText(options: {
  puzzleNumber: number
  theme: string
  guesses: GuessRow[]
  streak: number
  won: boolean
  mistakes: number
  score?: number
  username?: string | null
  rank?: number | null
}): string {
  const label = `Goa Connect #${options.puzzleNumber} (${options.theme})`
  const grid = formatGuessGrid(options.guesses)
  const found = groupsFound(options.guesses)
  const url = inviteUrl(options.username)
  const rank = formatRankLabel(options.rank)
  const stats = [`Score: ${options.score ?? 0}`, rank, `Streak: ${options.streak}`, `Groups: ${found}/4`]
    .filter(Boolean)
    .join(' · ')

  if (!options.won) {
    return [
      `${label} — ${found}/4 Groups! This one got me 😅`,
      grid,
      stats,
      `Can you crack today’s Goa word puzzle? 👉 ${url}`,
    ].join('\n')
  }

  const result = options.mistakes === 0 ? 'Perfect Solve! 🏆' : 'Solved! 🔥'
  return [
    `${label} — ${result}`,
    grid,
    stats,
    `Can you beat my board? Play today’s free Goa word puzzle 👉 ${url}`,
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
