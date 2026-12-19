import { describe, expect, it } from 'vitest'
import { PUZZLES } from '../src/game/puzzles'
import { MAX_WORD_LENGTH, MAX_WORD_TOKENS, PUZZLE_COUNT } from '../src/game/types'

const WORD_PATTERN = /^[A-Z]+(?: [A-Z]+)*$/

describe('handcrafted Goa puzzles', () => {
  it('ships exactly 30 puzzles with sequential ids', () => {
    expect(PUZZLES).toHaveLength(PUZZLE_COUNT)
    expect(PUZZLES.map((puzzle) => puzzle.id)).toEqual(
      Array.from({ length: PUZZLE_COUNT }, (_, index) => index + 1),
    )
  })

  it('gives every puzzle 4 categories of 4 unique, well-fitted words', () => {
    const names = new Set<string>()

    for (const puzzle of PUZZLES) {
      expect(puzzle.categories).toHaveLength(4)
      expect(names.has(puzzle.name)).toBe(false)
      names.add(puzzle.name)

      const difficulties = puzzle.categories.map((category) => category.difficulty).sort()
      expect(difficulties).toEqual([1, 2, 3, 4])

      const titles = puzzle.categories.map((category) => category.title)
      expect(new Set(titles).size).toBe(4)

      const words = puzzle.categories.flatMap((category) => {
        expect(category.words).toHaveLength(4)
        expect(category.title.trim().length).toBeGreaterThan(2)
        return [...category.words]
      })

      expect(words).toHaveLength(16)
      expect(new Set(words).size).toBe(16)

      for (const word of words) {
        expect(word).toBe(word.trim())
        expect(word).toMatch(WORD_PATTERN)
        expect(word.length).toBeGreaterThanOrEqual(2)
        expect(word.length).toBeLessThanOrEqual(MAX_WORD_LENGTH)
        expect(word.split(' ').length).toBeLessThanOrEqual(MAX_WORD_TOKENS)
      }
    }
  })
})
