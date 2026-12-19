import rawPuzzles from './puzzles360.json'
import type { Puzzle } from './types'

export const PUZZLES = rawPuzzles as Puzzle[]

export function getPuzzleById(id: number): Puzzle {
  const puzzle = PUZZLES.find((item) => item.id === id)
  if (!puzzle) {
    throw new Error(`Unknown puzzle id: ${id}`)
  }
  return puzzle
}

export function getPuzzleByIndex(index: number): Puzzle {
  const wrapped = ((index % PUZZLES.length) + PUZZLES.length) % PUZZLES.length
  return PUZZLES[wrapped]
}
