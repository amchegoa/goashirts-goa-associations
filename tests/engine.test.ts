import { describe, expect, it } from 'vitest'
import {
  applyHint,
  comboKey,
  createGame,
  deselectAll,
  shuffleRemaining,
  submitGuess,
  toggleSelect,
} from '../src/game/engine'
import { getPuzzleById } from '../src/game/puzzles'
import type { GameState } from '../src/game/types'

const puzzle = getPuzzleById(1)
const beaches = [...puzzle.categories[0].words]
const food = [...puzzle.categories[1].words]
const festivals = [...puzzle.categories[2].words]
const everyday = [...puzzle.categories[3].words]

function selectWords(state: GameState, words: string[]): GameState {
  return words.reduce((current, word) => toggleSelect(current, word), state)
}

describe('game engine', () => {
  it('starts with 16 shuffled tiles and no selection', () => {
    const game = createGame(puzzle, 'test-seed')
    expect(game.remaining).toHaveLength(16)
    expect(new Set(game.remaining).size).toBe(16)
    expect(game.selected).toEqual([])
    expect(game.status).toBe('playing')
    expect(game.mistakes).toBe(0)
    expect(game.freeHintsLeft).toBe(1)
    expect(game.bankedHintsUsed).toBe(0)
  })

  it('caps selection at 4 and allows deselect', () => {
    let game = createGame(puzzle, 'select')
    game = selectWords(game, game.remaining.slice(0, 5))
    expect(game.selected).toHaveLength(4)

    const first = game.selected[0]
    game = toggleSelect(game, first)
    expect(game.selected).toHaveLength(3)
    expect(game.selected).not.toContain(first)

    game = deselectAll(game)
    expect(game.selected).toEqual([])
  })

  it('accepts an exact category match and solves it', () => {
    let game = createGame(puzzle, 'exact')
    game = selectWords(game, beaches)
    game = submitGuess(puzzle, game)
    expect(game.solved).toHaveLength(1)
    expect(game.solved[0].title).toBe('North Shore')
    expect(game.remaining).toHaveLength(12)
    expect(game.mistakes).toBe(0)
    expect(game.guesses[0].correct).toBe(true)
    expect(game.guesses[0].difficulties).toEqual([1, 1, 1, 1])
  })

  it('reports one away on a 3/4 guess and costs a mistake', () => {
    let game = createGame(puzzle, 'one-away')
    game = selectWords(game, [beaches[0], beaches[1], beaches[2], food[0]])
    game = submitGuess(puzzle, game)
    expect(game.toast).toBe('One away!')
    expect(game.mistakes).toBe(1)
    expect(game.shake).toBe(true)
    expect(game.solved).toHaveLength(0)
  })

  it('asks the player to try again after a miss that is not one away', () => {
    let game = createGame(puzzle, 'miss')
    game = selectWords(game, [beaches[0], food[0], festivals[0], everyday[0]])
    game = submitGuess(puzzle, game)
    expect(game.toast).toBe('Not quite — try again')
    expect(game.shake).toBe(true)
    expect(game.selected).toHaveLength(4)
  })

  it('does not cost a mistake for a repeated guess', () => {
    let game = createGame(puzzle, 'dup')
    const miss = [beaches[0], food[0], festivals[0], everyday[0]]
    game = selectWords(game, miss)
    game = submitGuess(puzzle, game)
    expect(game.mistakes).toBe(1)
    expect(game.guessed).toContain(comboKey(miss))

    game = deselectAll(game)
    game = selectWords(game, [...miss].reverse())
    game = submitGuess(puzzle, game)
    expect(game.toast).toBe('Already guessed')
    expect(game.mistakes).toBe(1)
    expect(game.guesses).toHaveLength(1)
  })

  it('progresses hints from title to two tiles and then caps', () => {
    let game = createGame(puzzle, 'hint')
    game = applyHint(puzzle, game)
    expect(game.hintLevel).toBe(1)
    expect(game.hintTitle).toBe('North Shore')
    expect(game.hintWords).toEqual([])
    expect(game.hintsUsed).toBe(1)

    game = applyHint(puzzle, game)
    expect(game.hintLevel).toBe(2)
    expect(game.hintWords).toHaveLength(2)
    expect(game.hintWords.every((word) => beaches.includes(word))).toBe(true)
    expect(game.hintsUsed).toBe(2)

    game = applyHint(puzzle, game)
    expect(game.toast).toBe('Hint already used')
    expect(game.hintsUsed).toBe(2)
  })

  it('wins after four correct groups', () => {
    let game = createGame(puzzle, 'win')
    for (const group of [beaches, food, festivals, everyday]) {
      game = selectWords(game, group)
      game = submitGuess(puzzle, game)
    }
    expect(game.status).toBe('won')
    expect(game.solved).toHaveLength(4)
    expect(game.remaining).toHaveLength(0)
    expect(game.mistakes).toBe(0)
  })

  it('loses after four mistakes and reveals remaining categories', () => {
    let game = createGame(puzzle, 'loss')
    const misses = [
      [beaches[0], food[0], festivals[0], everyday[0]],
      [beaches[1], food[1], festivals[1], everyday[1]],
      [beaches[2], food[2], festivals[2], everyday[2]],
      [beaches[3], food[3], festivals[3], everyday[3]],
    ]
    for (const miss of misses) {
      game = deselectAll(game)
      game = selectWords(game, miss)
      game = submitGuess(puzzle, game)
    }
    expect(game.status).toBe('lost')
    expect(game.mistakes).toBe(4)
    expect(game.solved).toHaveLength(4)
    expect(game.solved.every((category) => category.revealed)).toBe(true)
    expect(game.remaining).toHaveLength(0)
  })

  it('shuffles remaining tiles without dropping any', () => {
    const game = createGame(puzzle, 'shuffle')
    const shuffled = shuffleRemaining(game, () => 0.99)
    expect(shuffled.remaining).toHaveLength(16)
    expect(new Set(shuffled.remaining)).toEqual(new Set(game.remaining))
  })
})
