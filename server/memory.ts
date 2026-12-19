import { randomUUID } from 'node:crypto'
import { CARD_CATALOG } from '../src/game/cards.ts'
import { STARTING_HINTS } from '../src/game/types.ts'
import { cardRarityForWin, completionScore, earnedGoldCodes, nextStreak, puzzleCardFor, starsFor } from './logic.ts'
import type {
  CompleteInput,
  CompletionRecord,
  LeaderboardRow,
  MintedCardView,
  PublicProfile,
  TransferRecord,
  UserCardRecord,
  UserRecord,
} from './types.ts'
import { findCardByCode, formatSerial, getCardByCode } from '../src/game/cards.ts'

function publicProfile(user: UserRecord): PublicProfile {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.displayName,
    streakCurrent: user.streakCurrent,
    streakBest: user.streakBest,
    totalScore: user.totalScore,
    hintsBalance: user.hintsBalance,
    lastDailyDate: user.lastDailyDate,
  }
}

function cardView(card: UserCardRecord): MintedCardView {
  const def = getCardByCode(card.cardCode)
  return {
    id: card.id,
    serialNumber: card.serialNumber,
    serialLabel: formatSerial(card.serialNumber),
    cardCode: card.cardCode,
    rarity: card.rarity,
    mintedAt: card.mintedAt,
    sourcePuzzleId: card.sourcePuzzleId,
    name: def.name,
    region: def.region,
  }
}

export class MemoryStore {
  users = new Map<string, UserRecord>()
  completions: CompletionRecord[] = []
  cards: UserCardRecord[] = []
  transfers: TransferRecord[] = []
  serial = 1

  catalog() {
    return CARD_CATALOG
  }

  findUserByEmail(email: string) {
    return [...this.users.values()].find((user) => user.email === email) ?? null
  }

  findUserByUsername(username: string) {
    return [...this.users.values()].find((user) => user.username === username) ?? null
  }

  getUser(id: string) {
    return this.users.get(id) ?? null
  }

  createUser(input: {
    email: string
    username: string
    displayName: string
    passwordHash: string
  }): UserRecord {
    const user: UserRecord = {
      id: randomUUID(),
      email: input.email,
      username: input.username,
      displayName: input.displayName,
      passwordHash: input.passwordHash,
      googleSub: null,
      streakCurrent: 0,
      streakBest: 0,
      totalScore: 0,
      hintsBalance: STARTING_HINTS,
      lastDailyDate: null,
      createdAt: new Date().toISOString(),
    }
    this.users.set(user.id, user)
    return user
  }

  private mint(user: UserRecord, cardCode: string, rarity: UserCardRecord['rarity'], sourcePuzzleId: number | null) {
    if (!findCardByCode(cardCode)) return null
    const existing = this.cards.find((card) => card.ownerUserId === user.id && card.cardCode === cardCode)
    if (existing) return null
    const card: UserCardRecord = {
      id: randomUUID(),
      serialNumber: this.serial,
      cardCode,
      rarity,
      ownerUserId: user.id,
      originalMinterUserId: user.id,
      sourcePuzzleId,
      mintedAt: new Date().toISOString(),
      isTradeable: true,
    }
    this.serial += 1
    this.cards.push(card)
    this.transfers.push({
      id: randomUUID(),
      userCardId: card.id,
      fromUserId: null,
      toUserId: user.id,
      transferType: 'mint',
      note: 'Minted on solve',
      transferredAt: card.mintedAt,
    })
    return card
  }

  complete(userId: string, input: CompleteInput) {
    const user = this.users.get(userId)
    if (!user) throw new Error('User not found')

    const already = this.completions.find(
      (row) =>
        row.userId === userId &&
        row.puzzleId === input.puzzleId &&
        row.mode === input.mode &&
        (input.mode === 'archive' || row.istDate === input.istDate),
    )
    if (already) {
      return { profile: publicProfile(user), minted: [] as MintedCardView[], duplicate: true }
    }

    const streak = nextStreak({
      lastDailyDate: user.lastDailyDate,
      streakCurrent: user.streakCurrent,
      istDate: input.istDate,
      won: input.won,
      mode: input.mode,
    })
    const score = completionScore({
      mistakes: input.mistakes,
      hintsUsed: input.hintsUsed,
      streak,
      won: input.won,
    })
    const stars = starsFor(input.won, input.mistakes)
    this.completions.push({
      id: randomUUID(),
      userId,
      puzzleId: input.puzzleId,
      mode: input.mode,
      istDate: input.istDate,
      score,
      mistakes: input.mistakes,
      stars,
      completedAt: new Date().toISOString(),
    })

    user.totalScore += score
    user.hintsBalance = Math.max(0, user.hintsBalance - input.hintsUsed)
    if (input.won && input.mistakes === 0) user.hintsBalance += 1
    if (input.mode === 'daily') {
      user.streakCurrent = streak
      user.streakBest = Math.max(user.streakBest, streak)
      user.lastDailyDate = input.istDate
    }

    const minted: MintedCardView[] = []
    if (input.won) {
      const card = this.mint(user, puzzleCardFor(input.puzzleId), cardRarityForWin(input.mistakes), input.puzzleId)
      if (card) minted.push(cardView(card))
    }

    const completedIds = [
      ...new Set(this.completions.filter((row) => row.userId === userId && row.stars > 0).map((row) => row.puzzleId)),
    ]
    for (const code of earnedGoldCodes(completedIds, user.streakBest)) {
      const gold = this.mint(user, code, 'gold', null)
      if (gold) minted.push(cardView(gold))
    }

    return { profile: publicProfile(user), minted, duplicate: false }
  }

  cardsFor(userId: string) {
    return this.cards.filter((card) => card.ownerUserId === userId).map(cardView)
  }

  transfersFor(userCardId: string) {
    return this.transfers.filter((row) => row.userCardId === userCardId)
  }

  leaderboard(scope: 'daily' | 'alltime', istDate: string, currentUserId?: string) {
    const rows = [...this.users.values()].map((user) => {
      const owned = this.cards.filter((card) => card.ownerUserId === user.id)
      const dailyScore = this.completions
        .filter((row) => row.userId === user.id && row.mode === 'daily' && row.istDate === istDate)
        .reduce((sum, row) => sum + row.score, 0)
      return {
        username: user.username,
        displayName: user.displayName,
        score: scope === 'daily' ? dailyScore : user.totalScore,
        streak: user.streakCurrent,
        holoCount: owned.filter((card) => card.rarity === 'holo').length,
        goldCount: owned.filter((card) => card.rarity === 'gold').length,
        userId: user.id,
      }
    })
    rows.sort((a, b) => b.score - a.score || a.username.localeCompare(b.username))
    const ranked: LeaderboardRow[] = rows.slice(0, 50).map((row, index) => ({
      rank: index + 1,
      username: row.username,
      displayName: row.displayName,
      score: row.score,
      streak: row.streak,
      holoCount: row.holoCount,
      goldCount: row.goldCount,
    }))
    const meIndex = currentUserId ? rows.findIndex((row) => row.userId === currentUserId) : -1
    return {
      scope,
      rows: ranked,
      me: meIndex >= 0 ? { rank: meIndex + 1, score: rows[meIndex].score } : null,
    }
  }
}
