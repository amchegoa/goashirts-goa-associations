import { PUZZLES } from './puzzles'

const CARD_PUZZLES = PUZZLES.slice(0, 36)
import type { CardRarity } from './types'

export type CardSeries = 'Coast' | 'Kitchen' | 'Heritage' | 'Monsoon' | 'Night' | 'Slang' | 'Festival' | 'Gold'

export interface CardDefinition {
  cardCode: string
  cardNumber: number
  name: string
  region: string
  series: string
  seriesKey: CardSeries
  statALabel: string
  statAValue: number
  statBLabel: string
  statBValue: number
  vibe: number
  flavorText: string
  artTheme: 'day' | 'dusk'
  artUrl: string | null
  artCrop: string
  goashirtsUrl: string | null
  isGoldMilestone: boolean
  milestoneKey: string | null
}

const SERIES_BY_PUZZLE: CardSeries[] = [
  'Coast',
  'Kitchen',
  'Heritage',
  'Coast',
  'Slang',
  'Festival',
  'Heritage',
  'Coast',
  'Kitchen',
  'Night',
  'Kitchen',
  'Heritage',
  'Monsoon',
  'Coast',
  'Monsoon',
  'Kitchen',
  'Coast',
  'Festival',
  'Heritage',
  'Kitchen',
  'Coast',
  'Kitchen',
  'Festival',
  'Coast',
  'Kitchen',
  'Night',
  'Monsoon',
  'Festival',
  'Coast',
  'Slang',
  'Festival',
  'Festival',
  'Heritage',
  'Kitchen',
  'Night',
  'Coast',
]

const REGION_BY_SERIES: Record<CardSeries, string> = {
  Coast: 'Coastal',
  Kitchen: 'Goan Kitchen',
  Heritage: 'Heritage',
  Monsoon: 'Monsoon',
  Night: 'Shack Life',
  Slang: 'Konkani',
  Festival: 'Festival',
  Gold: 'Gold',
}

const CROPS: Record<CardSeries, string[]> = {
  Coast: ['center 62%', 'left 70%', 'right 58%', 'center 48%'],
  Kitchen: ['center 78%', 'left 82%', 'right 74%'],
  Heritage: ['center 28%', 'left 34%', 'right 30%'],
  Monsoon: ['center 40%', 'left 46%', 'right 42%'],
  Night: ['center 70%', 'left 64%', 'right 68%'],
  Slang: ['center 52%', 'left 50%'],
  Festival: ['center 36%', 'right 44%', 'left 38%'],
  Gold: ['center 55%'],
}

const FLAVORS = [
  'Packed for the ferry, opened before the tide turns.',
  'A little susegad, a little spice, fully Goa.',
  'Minted after one more round at the shack.',
  'Keep it in the binder. Wear the vibe later.',
  'From temple bells to beach lights, this one travels.',
  'Trade-ready, sun-warmed, and slightly sandy.',
]

function seriesForPuzzle(id: number): CardSeries {
  return SERIES_BY_PUZZLE[id - 1] ?? 'Coast'
}

function cropFor(series: CardSeries, id: number): string {
  const crops = CROPS[series]
  return crops[(id - 1) % crops.length]
}

export const PUZZLE_CARDS: CardDefinition[] = CARD_PUZZLES.map((puzzle, index) => {
  const seriesKey = seriesForPuzzle(puzzle.id)
  const region = REGION_BY_SERIES[seriesKey]
  const statAValue = 70 + ((puzzle.id * 7) % 26)
  const statBValue = 62 + ((puzzle.id * 5) % 31)
  return {
    cardCode: `GS-P${String(puzzle.id).padStart(2, '0')}`,
    cardNumber: puzzle.id,
    name: puzzle.name,
    region,
    series: seriesKey,
    seriesKey,
    statALabel: 'Susegad Drift',
    statAValue,
    statBLabel: index % 2 === 0 ? 'Spice Kick' : 'Tide Pull',
    statBValue,
    vibe: Math.round((statAValue + statBValue) / 2),
    flavorText: FLAVORS[index % FLAVORS.length],
    artTheme: seriesKey === 'Night' || seriesKey === 'Monsoon' || seriesKey === 'Festival' || puzzle.id % 2 === 1 ? 'dusk' : 'day',
    artUrl: null,
    artCrop: cropFor(seriesKey, puzzle.id),
    goashirtsUrl: puzzle.id === 10 || puzzle.id === 35 ? 'https://goashirts.com' : null,
    isGoldMilestone: false,
    milestoneKey: null,
  }
})

export const GOLD_CARDS: CardDefinition[] = [
  {
    cardCode: 'GS-GOLD-CH1',
    cardNumber: 101,
    name: 'North Chapter Gold',
    region: 'Coastal',
    series: 'Chapter Gold',
    seriesKey: 'Gold',
    statALabel: 'Susegad Drift',
    statAValue: 96,
    statBLabel: 'Spice Kick',
    statBValue: 88,
    vibe: 95,
    flavorText: 'Twelve boards cleared. The first gold crown is yours.',
    artTheme: 'dusk',
    artUrl: null,
    artCrop: 'center 58%',
    goashirtsUrl: null,
    isGoldMilestone: true,
    milestoneKey: 'chapter-1',
  },
  {
    cardCode: 'GS-GOLD-CH2',
    cardNumber: 102,
    name: 'Heartland Chapter Gold',
    region: 'Goan Kitchen',
    series: 'Chapter Gold',
    seriesKey: 'Gold',
    statALabel: 'Susegad Drift',
    statAValue: 94,
    statBLabel: 'Spice Kick',
    statBValue: 91,
    vibe: 94,
    flavorText: 'Temples, kitchens, and river roads, all in gold.',
    artTheme: 'day',
    artUrl: null,
    artCrop: 'center 32%',
    goashirtsUrl: null,
    isGoldMilestone: true,
    milestoneKey: 'chapter-2',
  },
  {
    cardCode: 'GS-GOLD-CH3',
    cardNumber: 103,
    name: 'South Chapter Gold',
    region: 'Coastal',
    series: 'Chapter Gold',
    seriesKey: 'Gold',
    statALabel: 'Susegad Drift',
    statAValue: 97,
    statBLabel: 'Tide Pull',
    statBValue: 93,
    vibe: 96,
    flavorText: 'The last twelve beaches signed this one in gold.',
    artTheme: 'dusk',
    artUrl: null,
    artCrop: 'center 68%',
    goashirtsUrl: null,
    isGoldMilestone: true,
    milestoneKey: 'chapter-3',
  },
  {
    cardCode: 'GS-GOLD-STREAK',
    cardNumber: 104,
    name: 'Susegad Legend',
    region: 'Shack Life',
    series: 'Streak Gold',
    seriesKey: 'Gold',
    statALabel: 'Susegad Drift',
    statAValue: 99,
    statBLabel: 'Streak Glow',
    statBValue: 7,
    vibe: 99,
    flavorText: 'Seven daily sunsets. The legend stays unhurried.',
    artTheme: 'dusk',
    artUrl: null,
    artCrop: 'center 48%',
    goashirtsUrl: null,
    isGoldMilestone: true,
    milestoneKey: 'streak-7',
  },
  {
    cardCode: 'GS-GOLD-001',
    cardNumber: 1,
    name: 'Goa Grandmaster',
    region: 'goashirts Edition',
    series: 'Grandmaster',
    seriesKey: 'Gold',
    statALabel: 'Susegad Drift',
    statAValue: 100,
    statBLabel: 'Spice Kick',
    statBValue: 100,
    vibe: 100,
    flavorText: 'All 36 boards. Wear this vibe to goashirts.com.',
    artTheme: 'dusk',
    artUrl: null,
    artCrop: 'center 50%',
    goashirtsUrl: 'https://goashirts.com',
    isGoldMilestone: true,
    milestoneKey: 'all-36',
  },
]

export const CARD_CATALOG: CardDefinition[] = [...PUZZLE_CARDS, ...GOLD_CARDS]

export function findCardByCode(cardCode: string): CardDefinition | undefined {
  return CARD_CATALOG.find((item) => item.cardCode === cardCode)
}

export function getCardByCode(cardCode: string): CardDefinition {
  const card = findCardByCode(cardCode)
  if (!card) throw new Error(`Unknown card ${cardCode}`)
  return card
}

export function puzzleCardCode(puzzleId: number): string {
  return `GS-P${String(puzzleId).padStart(2, '0')}`
}

export function formatSerial(serial: number): string {
  return `GS-${String(serial).padStart(6, '0')}`
}

export function goldMilestonesForProgress(options: {
  completedPuzzleIds: number[]
  streak: number
}): string[] {
  const completed = new Set(options.completedPuzzleIds)
  const earned: string[] = []
  const chapterCleared = (start: number, end: number) => {
    for (let id = start; id <= end; id += 1) {
      if (!completed.has(id)) return false
    }
    return true
  }
  if (chapterCleared(1, 12)) earned.push('chapter-1')
  if (chapterCleared(13, 24)) earned.push('chapter-2')
  if (chapterCleared(25, 36)) earned.push('chapter-3')
  if (options.streak >= 7) earned.push('streak-7')
  if (chapterCleared(1, 36)) earned.push('all-36')
  return earned
}

export function rarityLabel(rarity: CardRarity): string {
  if (rarity === 'gold') return 'Gold Card'
  if (rarity === 'holo') return 'Holo Rare'
  return 'Common'
}

export function rarityStars(rarity: CardRarity): string {
  if (rarity === 'gold') return '★★★ GOLD'
  if (rarity === 'holo') return '★★ HOLO'
  return '★'
}

export function cardArtUrl(card: CardDefinition): string | null {
  return card.artUrl
}
