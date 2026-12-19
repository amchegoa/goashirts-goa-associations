import type { Puzzle } from './types'

export function wordTokens(word: string): string[] {
  return word.split(' ')
}

export function tilesOverlap(a: string, b: string): boolean {
  if (a === b) return true
  const left = wordTokens(a)
  const right = wordTokens(b)
  if (left.length === 1 && right.includes(a) && right.length > 1) return true
  if (right.length === 1 && left.includes(b) && left.length > 1) return true
  return left.some((token) => right.includes(token) && token.length >= 4)
}

export function puzzleBankIssues(puzzles: Puzzle[]): string[] {
  const issues: string[] = []
  const titles = new Map<string, number>()
  const freq = new Map<string, number>()

  if (puzzles.length !== 36) issues.push(`expected 36 puzzles, got ${puzzles.length}`)

  for (const puzzle of puzzles) {
    const words = puzzle.categories.flatMap((category) => [...category.words])
    if (new Set(words).size !== 16) issues.push(`puzzle ${puzzle.id} has duplicate tiles`)

    const labels = [puzzle.name, ...puzzle.categories.map((category) => category.title)]
    for (const label of labels) {
      if (/saraswat|hindu|catholic|brahmin|caste/i.test(label)) {
        issues.push(`puzzle ${puzzle.id} uses community label "${label}"`)
      }
    }

    for (const category of puzzle.categories) {
      const previous = titles.get(category.title)
      if (previous) issues.push(`duplicate category "${category.title}" in puzzles ${previous} and ${puzzle.id}`)
      titles.set(category.title, puzzle.id)
    }

    for (let i = 0; i < words.length; i += 1) {
      freq.set(words[i], (freq.get(words[i]) ?? 0) + 1)
      if (words[i].includes('KANKON')) issues.push(`puzzle ${puzzle.id} uses KANKON`)
      for (let j = i + 1; j < words.length; j += 1) {
        if (tilesOverlap(words[i], words[j])) {
          issues.push(`puzzle ${puzzle.id} overlapping tiles ${words[i]} / ${words[j]}`)
        }
      }
    }
  }

  for (const [word, count] of freq) {
    if (count > 4) issues.push(`word ${word} repeats ${count} times`)
  }

  const corpus = new Set(freq.keys())
  if (!corpus.has('KAKON') && !corpus.has('KAKAN')) issues.push('missing KAKON/KAKAN spelling')
  if (corpus.has('KANKON')) issues.push('bank contains KANKON')

  return issues
}
