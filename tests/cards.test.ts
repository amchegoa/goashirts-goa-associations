import { describe, expect, it } from 'vitest'
import { CARD_CATALOG, formatSerial, goldMilestonesForProgress, PUZZLE_CARDS } from '../src/game/cards'
import { rarityForWin, scorePuzzle } from '../src/game/scoring'
import { MemoryStore } from '../server/memory'
import { hashPassword } from '../server/auth'

describe('collectible cards and scoring', () => {
  it('builds a 36-card puzzle catalog plus gold milestones', () => {
    expect(PUZZLE_CARDS).toHaveLength(36)
    expect(CARD_CATALOG).toHaveLength(41)
    expect(CARD_CATALOG.every((card) => !/saraswat|hindu|catholic|brahmin|caste/i.test(`${card.name} ${card.region} ${card.series} ${card.flavorText}`))).toBe(true)
    expect(CARD_CATALOG.every((card) => card.artUrl === null || card.artUrl.startsWith('/'))).toBe(true)
    expect(formatSerial(42)).toBe('GS-000042')
    expect(rarityForWin(0)).toBe('holo')
    expect(rarityForWin(1)).toBe('common')
    expect(scorePuzzle({ mistakes: 0, hintsUsed: 0, streak: 1, won: true })).toBeGreaterThan(
      scorePuzzle({ mistakes: 2, hintsUsed: 1, streak: 1, won: true }),
    )
  })

  it('awards chapter, streak, and grandmaster gold milestones', () => {
    expect(goldMilestonesForProgress({ completedPuzzleIds: [1, 2, 3], streak: 2 })).toEqual([])
    expect(goldMilestonesForProgress({ completedPuzzleIds: Array.from({ length: 12 }, (_, i) => i + 1), streak: 2 })).toEqual([
      'chapter-1',
    ])
    expect(
      goldMilestonesForProgress({
        completedPuzzleIds: Array.from({ length: 36 }, (_, i) => i + 1),
        streak: 7,
      }),
    ).toEqual(['chapter-1', 'chapter-2', 'chapter-3', 'streak-7', 'all-36'])
  })
})

describe('memory store minting and ledger', () => {
  it('mints a serialized card, records a mint transfer, and unlocks gold cards', async () => {
    const store = new MemoryStore()
    const user = store.createUser({
      email: 'ana@example.com',
      username: 'ana_goa',
      displayName: 'Ana',
      passwordHash: await hashPassword('secret1'),
    })

    const first = store.complete(user.id, {
      puzzleId: 1,
      mode: 'archive',
      istDate: '2026-12-19',
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })
    expect(first.minted[0]?.rarity).toBe('holo')
    expect(first.minted[0]?.serialLabel).toBe('GS-000001')
    expect(store.transfersFor(first.minted[0].id)[0]?.transferType).toBe('mint')

    const duplicate = store.complete(user.id, {
      puzzleId: 1,
      mode: 'archive',
      istDate: '2026-12-19',
      mistakes: 0,
      hintsUsed: 0,
      won: true,
    })
    expect(duplicate.duplicate).toBe(true)
    expect(store.cardsFor(user.id)).toHaveLength(1)

    for (let puzzleId = 2; puzzleId <= 12; puzzleId += 1) {
      store.complete(user.id, {
        puzzleId,
        mode: 'archive',
        istDate: '2026-12-19',
        mistakes: 1,
        hintsUsed: 0,
        won: true,
      })
    }
    expect(store.cardsFor(user.id).some((card) => card.cardCode === 'GS-GOLD-CH1')).toBe(true)
  })
})
