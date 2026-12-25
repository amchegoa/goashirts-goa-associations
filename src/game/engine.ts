import { mulberry32, seedFromString, shuffleWithRng } from './rng'
import {
  MAX_MISTAKES,
  MAX_SELECTION,
  type Category,
  type Difficulty,
  type GameState,
  type GuessRow,
  type Puzzle,
  type SolvedCategory,
} from './types'

export function comboKey(words: string[]): string {
  return [...words].map((word) => word.toUpperCase()).sort().join('|')
}

export function allWords(puzzle: Puzzle): string[] {
  return puzzle.categories.flatMap((category) => [...category.words])
}

export function findCategoryForWord(puzzle: Puzzle, word: string): Category {
  const match = puzzle.categories.find((category) =>
    category.words.includes(word as Category['words'][number]),
  )
  if (!match) {
    throw new Error(`Word not in puzzle: ${word}`)
  }
  return match
}

export function createGame(puzzle: Puzzle, seedKey = `puzzle-${puzzle.id}`): GameState {
  const rng = mulberry32(seedFromString(seedKey))
  return {
    puzzleId: puzzle.id,
    remaining: shuffleWithRng(allWords(puzzle), rng),
    selected: [],
    solved: [],
    mistakes: 0,
    guessed: [],
    hintLevel: 0,
    hintTitle: null,
    hintWords: [],
    hintsUsed: 0,
    freeHintsLeft: 1,
    bankedHintsUsed: 0,
    status: 'playing',
    guesses: [],
    shake: false,
    toast: null,
    extraLivesUsed: 0,
  }
}

function unsolvedCategories(puzzle: Puzzle, state: GameState): Category[] {
  const solvedTitles = new Set(state.solved.map((item) => item.title))
  return puzzle.categories
    .filter((category) => !solvedTitles.has(category.title))
    .sort((a, b) => a.difficulty - b.difficulty)
}

function asGuessRow(puzzle: Puzzle, selected: string[], correct: boolean): GuessRow {
  const words = selected.slice(0, 4) as [string, string, string, string]
  const difficulties = words.map(
    (word) => findCategoryForWord(puzzle, word).difficulty,
  ) as [Difficulty, Difficulty, Difficulty, Difficulty]
  return { words, difficulties, correct }
}

function revealRemaining(puzzle: Puzzle, state: GameState): SolvedCategory[] {
  const solvedTitles = new Set(state.solved.map((item) => item.title))
  const revealed = puzzle.categories
    .filter((category) => !solvedTitles.has(category.title))
    .sort((a, b) => a.difficulty - b.difficulty)
    .map((category) => ({
      title: category.title,
      difficulty: category.difficulty,
      words: category.words,
      revealed: true,
    }))
  return [...state.solved, ...revealed]
}

export function toggleSelect(state: GameState, word: string): GameState {
  if (state.status !== 'playing') return state
  if (!state.remaining.includes(word)) return state

  if (state.selected.includes(word)) {
    return {
      ...state,
      selected: state.selected.filter((item) => item !== word),
      shake: false,
      toast: null,
    }
  }

  if (state.selected.length >= MAX_SELECTION) {
    return state
  }

  return {
    ...state,
    selected: [...state.selected, word],
    shake: false,
    toast: null,
  }
}

export function deselectAll(state: GameState): GameState {
  if (state.status !== 'playing') return state
  return { ...state, selected: [], shake: false, toast: null }
}

export function shuffleRemaining(state: GameState, rng: () => number = Math.random): GameState {
  if (state.status !== 'playing') return state
  return {
    ...state,
    remaining: shuffleWithRng(state.remaining, rng),
    shake: false,
    toast: null,
  }
}

export function clearFeedback(state: GameState): GameState {
  return { ...state, shake: false, toast: null }
}

/** True when another hint can still reveal something on this puzzle. */
export function canRevealHint(puzzle: Puzzle, state: GameState): boolean {
  if (state.status !== 'playing') return false
  const nextCategory = unsolvedCategories(puzzle, state)[0]
  if (!nextCategory) return false
  if (state.hintLevel === 0 || state.hintTitle !== nextCategory.title) return true
  return state.hintLevel === 1
}

export function applyHint(puzzle: Puzzle, state: GameState): GameState {
  if (state.status !== 'playing') return state
  const nextCategory = unsolvedCategories(puzzle, state)[0]
  if (!nextCategory) return state

  if (state.hintLevel === 0 || state.hintTitle !== nextCategory.title) {
    return {
      ...state,
      hintLevel: 1,
      hintTitle: nextCategory.title,
      hintWords: [],
      hintsUsed: state.hintsUsed + 1,
      toast: `Hint: ${nextCategory.title}`,
      shake: false,
    }
  }

  if (state.hintLevel === 1) {
    const available = nextCategory.words.filter((word) => state.remaining.includes(word))
    return {
      ...state,
      hintLevel: 2,
      hintWords: available.slice(0, 2),
      hintsUsed: state.hintsUsed + 1,
      toast: 'Two tiles from that group',
      shake: false,
    }
  }

  return {
    ...state,
    toast: 'Hint already used',
    shake: false,
  }
}

export function submitGuess(puzzle: Puzzle, state: GameState): GameState {
  if (state.status !== 'playing') return state
  if (state.selected.length !== MAX_SELECTION) {
    return { ...state, toast: 'Pick 4 tiles', shake: false }
  }

  const selected = [...state.selected]
  const key = comboKey(selected)
  if (state.guessed.includes(key)) {
    return {
      ...state,
      toast: 'Already guessed',
      shake: true,
    }
  }

  const categories = selected.map((word) => findCategoryForWord(puzzle, word))
  const first = categories[0]
  const exact = categories.every((category) => category.title === first.title)

  if (exact) {
    const solvedCategory: SolvedCategory = {
      title: first.title,
      difficulty: first.difficulty,
      words: first.words,
      revealed: false,
    }
    const remaining = state.remaining.filter((word) => !selected.includes(word))
    const solved = [...state.solved, solvedCategory]
    const won = solved.length === 4
    const hintStillValid = state.hintTitle !== first.title

    return {
      ...state,
      remaining,
      selected: [],
      solved,
      guessed: [...state.guessed, key],
      guesses: [...state.guesses, asGuessRow(puzzle, selected, true)],
      status: won ? 'won' : 'playing',
      hintLevel: hintStillValid ? state.hintLevel : 0,
      hintTitle: hintStillValid ? state.hintTitle : null,
      hintWords: hintStillValid ? state.hintWords.filter((word) => remaining.includes(word)) : [],
      shake: false,
      // No toast on solve: the solved banner on the board already shows the category.
      toast: null,
    }
  }

  const counts = new Map<string, number>()
  for (const category of categories) {
    counts.set(category.title, (counts.get(category.title) ?? 0) + 1)
  }
  const best = Math.max(...counts.values())
  const mistakes = state.mistakes + 1
  const lost = mistakes >= MAX_MISTAKES
  const oneAway = best === 3

  const next: GameState = {
    ...state,
    selected: lost ? [] : selected,
    mistakes,
    guessed: [...state.guessed, key],
    guesses: [...state.guesses, asGuessRow(puzzle, selected, false)],
    shake: true,
    toast: oneAway ? 'One away!' : 'Not quite — try again',
    status: lost ? 'lost' : 'playing',
  }

  if (!lost) return next

  return {
    ...next,
    remaining: [],
    solved: revealRemaining(puzzle, next),
    hintWords: [],
    toast: 'Tough Board',
  }
}

export function starsForResult(won: boolean, mistakes: number): number {
  if (!won) return 0
  if (mistakes === 0) return 3
  if (mistakes <= 2) return 2
  return 1
}
