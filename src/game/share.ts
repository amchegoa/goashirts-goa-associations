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
      `${label} — ${resultTitle(options.mistakes, false)}`,
      grid,
      stats,
      `Can you crack today’s Goa word puzzle? 👉 ${url}`,
    ].join('\n')
  }

  const result = resultTitle(options.mistakes, true)
  return [
    `${label} — ${result}`,
    grid,
    stats,
    `Can you beat my board? Play today’s free Goa word puzzle 👉 ${url}`,
  ].join('\n')
}

export function buildShareCardCaption(options: {
  mode?: 'daily' | 'level' | string
  puzzleNumber: number
  mistakes: number
  won: boolean
  username?: string | null
  url?: string | null
}): string {
  const title =
    options.mode === 'level' ? `Goa Connect Level #${options.puzzleNumber}` : `Goa Connect #${options.puzzleNumber}`
  const url = options.url || inviteUrl(options.username)
  const cta = options.won ? 'Can you beat my board?' : 'Can you crack today’s Goa word puzzle?'
  return `${title} — ${resultTitle(options.mistakes, options.won)} ${cta} 👉 ${url}`
}

export function resultTitle(mistakes: number, won: boolean): string {
  if (!won) return 'Tough Board'
  if (mistakes === 0) return 'Flawless!'
  if (mistakes === 1) return 'Sharp!'
  if (mistakes === 2) return 'Solid!'
  return 'Clutch!'
}

export function resultStars(mistakes: number, won: boolean): number {
  if (!won) return 0
  if (mistakes === 0) return 3
  if (mistakes <= 2) return 2
  return 1
}

export function resultSubtext(mistakes: number, won: boolean): string {
  if (!won) return 'Run it back on the next one'
  if (mistakes === 0) return 'Zero mistakes'
  if (mistakes === 1) return 'Almost untouched'
  if (mistakes === 2) return 'Clean finish'
  return 'Saved on the last life'
}
