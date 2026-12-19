import type { Puzzle } from './types'
import { PUZZLE_COUNT } from './types'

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

const FORBIDDEN_WORDS = new Set(['KANKON', 'ROZ OMELETTE'])

export function puzzleBankIssues(puzzles: Puzzle[]): string[] {
  const issues: string[] = []
  const titles = new Map<string, number>()

  if (puzzles.length !== PUZZLE_COUNT) issues.push(`expected ${PUZZLE_COUNT} puzzles, got ${puzzles.length}`)

  const grades = { Easy: 0, Moderate: 0, Difficult: 0 }
  for (const puzzle of puzzles) {
    if (puzzle.difficulty_grade in grades) grades[puzzle.difficulty_grade] += 1
    else issues.push(`puzzle ${puzzle.id} has unknown grade ${puzzle.difficulty_grade}`)

    const expectedGrade =
      puzzle.id <= 120 ? 'Easy' : puzzle.id <= 250 ? 'Moderate' : 'Difficult'
    if (puzzle.difficulty_grade !== expectedGrade) {
      issues.push(`puzzle ${puzzle.id} grade ${puzzle.difficulty_grade} should be ${expectedGrade}`)
    }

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
      if (FORBIDDEN_WORDS.has(words[i]) || words[i].includes('KANKON')) {
        issues.push(`puzzle ${puzzle.id} uses forbidden word ${words[i]}`)
      }
      for (let j = i + 1; j < words.length; j += 1) {
        if (tilesOverlap(words[i], words[j])) {
          issues.push(`puzzle ${puzzle.id} overlapping tiles ${words[i]} / ${words[j]}`)
        }
      }
    }
  }

  if (grades.Easy !== 120) issues.push(`expected 120 Easy puzzles, got ${grades.Easy}`)
  if (grades.Moderate !== 130) issues.push(`expected 130 Moderate puzzles, got ${grades.Moderate}`)
  if (grades.Difficult !== 110) issues.push(`expected 110 Difficult puzzles, got ${grades.Difficult}`)

  const corpus = new Set(puzzles.flatMap((puzzle) => puzzle.categories.flatMap((category) => [...category.words])))
  if (!corpus.has('KAKON') && !corpus.has('KAKAN')) issues.push('missing KAKON/KAKAN spelling')
  if (corpus.has('KANKON')) issues.push('bank contains KANKON')

  return issues
}
