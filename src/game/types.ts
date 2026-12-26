export type Difficulty = 1 | 2 | 3 | 4

export type GameStatus = 'playing' | 'won' | 'lost'

export type PlayMode = 'daily' | 'level' | 'archive'

export type CardRarity = 'common' | 'holo' | 'gold'

export type AppTab = 'play' | 'levels' | 'ranks' | 'invite' | 'profile' | 'games'

export type DifficultyGrade = 'Easy' | 'Moderate' | 'Difficult'

export interface Category {
  title: string
  difficulty: Difficulty
  words: [string, string, string, string]
}

export interface Puzzle {
  id: number
  name: string
  categories: [Category, Category, Category, Category]
  bucket: string
  difficulty_grade: DifficultyGrade
}

export interface SolvedCategory {
  title: string
  difficulty: Difficulty
  words: [string, string, string, string]
  revealed: boolean
}

export interface GuessRow {
  words: [string, string, string, string]
  difficulties: [Difficulty, Difficulty, Difficulty, Difficulty]
  correct: boolean
}

export interface GameState {
  puzzleId: number
  remaining: string[]
  selected: string[]
  solved: SolvedCategory[]
  mistakes: number
  guessed: string[]
  hintLevel: 0 | 1 | 2
  hintTitle: string | null
  hintWords: string[]
  hintsUsed: number
  freeHintsLeft: number
  bankedHintsUsed: number
  status: GameStatus
  guesses: GuessRow[]
  shake: boolean
  toast: string | null
  extraLivesUsed: number
}

export interface DailyStats {
  gamesPlayed: number
  wins: number
  streak: number
  bestStreak: number
  lastCompletedDate: string | null
  lastWinDate: string | null
}

export interface LevelRecord {
  completed: boolean
  won: boolean
  mistakes: number
  hints: number
  stars: number
  score: number
}

export interface GuestCard {
  serialNumber: number
  cardCode: string
  rarity: CardRarity
  mintedAt: string
  sourcePuzzleId: number | null
}

export interface GuestCompletion {
  puzzleId: number
  mode: 'daily' | 'archive'
  istDate: string
  mistakes: number
  hintsUsed: number
  bankedHintsUsed?: number
  won: boolean
}

export interface PersistState {
  muted: boolean
  dailyStats: DailyStats
  dailyDate: string | null
  dailyGame: GameState | null
  levels: Record<string, LevelRecord>
  seenOnboarding: boolean
  hintsBalance: number
  totalScore: number
  guestCards: GuestCard[]
  guestSerial: number
  guestLog: GuestCompletion[]
  /** Points earned on today's finished daily, so a reload reopens the result with the real score. */
  dailyScore?: number | null
  dailyScoreDate?: string | null
  /** Signed-in completions whose save failed; retried automatically on the next successful load. */
  unsavedSolves?: GuestCompletion[]
}

export const MAX_MISTAKES = 4
export const MAX_SELECTION = 4
export const PUZZLE_COUNT = 360
export const MAX_WORD_LENGTH = 16
export const MAX_WORD_TOKENS = 3
export const STARTING_HINTS = 3

export const TIER_COLORS: Record<Difficulty, string> = {
  1: '#34D399',
  2: '#38BDF8',
  3: '#FB7185',
  4: '#7C3AED',
}

export const TIER_INK: Record<Difficulty, string> = {
  1: '#064E3B',
  2: '#082F49',
  3: '#4C0519',
  4: '#FFFFFF',
}

export const TIER_EMOJI: Record<Difficulty, string> = {
  1: '🟨',
  2: '🟩',
  3: '🟧',
  4: '🟦',
}
