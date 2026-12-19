import { describe, expect, it } from 'vitest'
import { puzzleBankIssues } from '../src/game/integrity'
import { PUZZLES } from '../src/game/puzzles'
import { MAX_WORD_LENGTH, MAX_WORD_TOKENS, PUZZLE_COUNT } from '../src/game/types'

const WORD_PATTERN = /^[A-Z]+(?: [A-Z]+)*$/

describe('handcrafted Goa puzzles', () => {
  it('ships exactly 36 puzzles with sequential ids', () => {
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
        expect(word).not.toBe('KANKON')
        expect(word).not.toBe('ROZ OMELETTE')
      }
    }
  })

  it('keeps the bank free of duplicate categories, overlapping tiles, and KANKON', () => {
    expect(puzzleBankIssues(PUZZLES)).toEqual([])
    const corpus = new Set(PUZZLES.flatMap((puzzle) => puzzle.categories.flatMap((category) => [...category.words])))
    expect(corpus.has('KAKON') || corpus.has('KAKAN')).toBe(true)
    expect(corpus.has('KANKON')).toBe(false)
  })

  it('opens with an all-of-Goa Puzzle #1 and covers kitchen, hinterland, and market Goa', () => {
    const opener = PUZZLES[0]
    expect(PUZZLES[1].name).toBe('Goan Kitchen')
    expect(opener.name).toBe('Welcome to Goa')
    expect(opener.categories.map((category) => category.title)).toEqual([
      'North Shore',
      'Goan Plate',
      'Festival Lights',
      'Everyday Vibes',
    ])

    const corpus = new Set(PUZZLES.flatMap((puzzle) => puzzle.categories.flatMap((category) => [...category.words])))
    for (const word of [
      'KHATKHATE',
      'PATOLEO',
      'HOOMAN',
      'BHAJI PAV',
      'SOLKADI',
      'AMBADE',
      'FISH THALI',
      'MODAK',
      'NEVRI',
      'SHEERA',
      'POHA',
      'MANGESHI',
      'SHANTADURGA',
      'CHAVATH',
      'NARKASUR',
      'SHIGMO',
      'ZATRA',
      'SAO JOAO',
      'CARNAVAL',
      'PONDA',
      'DUDHSAGAR',
      'CHORLA',
      'SPICE FARM',
      'DIVAR',
      'CHORAO',
      'SALIM ALI',
      'NETRAVALI',
      'COTIGAO',
      'MAPUSA MARKET',
      'ANJUNA FLEA',
      'PANJIM',
      'MARGAO',
      'VASCO',
      'BICHOLIM',
      'CANACONA',
      'ROSS OMELETTE',
      'CHORIS PAV',
      'POLI',
      'SANNA',
    ]) {
      expect(corpus.has(word)).toBe(true)
    }
  })
})
