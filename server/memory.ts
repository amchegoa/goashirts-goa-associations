import { randomUUID } from 'node:crypto'
import { CARD_CATALOG } from '../src/game/cards.ts'
import {
  COIN_COSTS,
  DAILY_WIN_COINS,
  MAX_EXTRA_LIVES,
  PERFECT_DAILY_COINS,
  puzzleSpendKey,
  REFERRAL_COINS,
  SIGNUP_COINS,
  STREAK_MILESTONE_COINS,
} from '../src/game/coins.ts'
import { STARTING_HINTS } from '../src/game/types.ts'
import { cardRarityForWin, completionScore, earnedGoldCodes, nextStreakDetailed, puzzleCardFor, starsFor } from './logic.ts'
import { dailyRankDecision, sameSignupSignal, type DeviceDailyAttempt } from './device.ts'
import { buildLeaderboardPayload, compareEntries, completionInScope, GAMES, type GameId, type LeaderboardEntry, type LeaderboardScope } from './leaderboard.ts'
import { LeaderboardCache, isCacheableScope, leaderboardCacheKey, payloadFromSnapshot } from './leaderboardCache.ts'
import { avatarOrPalm, publicProfile } from './profile.ts'
import type { ProfileDetails } from '../src/game/profileDetails.ts'
import type {
  CoinTransaction,
  CompleteInput,
  CompleteResult,
  CompletionRecord,
  CreateUserInput,
  MintedCardView,
  SpendInput,
  SpendResult,
  TransferRecord,
  FollowListItem,
  FollowMutationResult,
  FollowRecord,
  PlayerSearchItem,
  PublicPlayerProfile,
  ReportReason,
  ReportRecord,
  UserCardRecord,
  UserRecord,
} from './types.ts'
import { findCardByCode, formatSerial, getCardByCode } from '../src/game/cards.ts'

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
  coinTransactions: CoinTransaction[] = []
  deviceDailyAttempts = new Map<string, DeviceDailyAttempt>()
  follows = new Map<string, FollowRecord>()
  reports: ReportRecord[] = []
  serial = 1
  private readonly leaderboardCache = new LeaderboardCache()
  // Per-user indexes so a completion does not scan every completion/card in the store.
  private completionsByUser: Map<string, CompletionRecord[]> | null = null
  private indexedCompletions = -1
  private cardsByOwner: Map<string, UserCardRecord[]> | null = null
  private indexedCards = -1

  private userCompletions(userId: string): CompletionRecord[] {
    if (!this.completionsByUser || this.indexedCompletions !== this.completions.length) {
      const map = new Map<string, CompletionRecord[]>()
      for (const row of this.completions) {
        const list = map.get(row.userId)
        if (list) list.push(row)
        else map.set(row.userId, [row])
      }
      this.completionsByUser = map
      this.indexedCompletions = this.completions.length
    }
    return this.completionsByUser.get(userId) ?? []
  }

  private ownerCards(userId: string): UserCardRecord[] {
    if (!this.cardsByOwner || this.indexedCards !== this.cards.length) {
      const map = new Map<string, UserCardRecord[]>()
      for (const card of this.cards) {
        const list = map.get(card.ownerUserId)
        if (list) list.push(card)
        else map.set(card.ownerUserId, [card])
      }
      this.cardsByOwner = map
      this.indexedCards = this.cards.length
    }
    return this.cardsByOwner.get(userId) ?? []
  }

  catalog() {
    return CARD_CATALOG
  }

  findUserByEmail(email: string) {
    const needle = email.trim().toLowerCase()
    return [...this.users.values()].find((user) => user.email.toLowerCase() === needle) ?? null
  }

  findUserByGoogleSub(googleSub: string) {
    return [...this.users.values()].find((user) => user.googleSub === googleSub) ?? null
  }

  findUserByUsername(username: string) {
    const needle = username.trim().toLowerCase()
    return [...this.users.values()].find((user) => user.username.toLowerCase() === needle) ?? null
  }

  getUser(id: string) {
    return this.users.get(id) ?? null
  }

  createUser(input: CreateUserInput): UserRecord {
    const user: UserRecord = {
      id: randomUUID(),
      email: input.email,
      username: input.username,
      displayName: input.displayName,
      passwordHash: input.passwordHash,
      googleSub: input.googleSub ?? null,
      streakCurrent: 0,
      streakBest: 0,
      totalScore: 0,
      hintsBalance: STARTING_HINTS,
      lastDailyDate: null,
      createdAt: new Date().toISOString(),
      avatarId: avatarOrPalm(input.avatarId),
      coins: SIGNUP_COINS,
      streakFreezes: 0,
      referredByUserId: input.referredByUserId ?? null,
      referralRewarded: false,
      signupDeviceId: input.signupDeviceId ?? null,
      signupIpHash: input.signupIpHash ?? null,
      emailVerified: Boolean(input.emailVerified),
    }
    this.users.set(user.id, user)
    this.recordCoins(user, SIGNUP_COINS, 'signup', {})
    return user
  }

  profileDetails = new Map<string, ProfileDetails>()

  getProfileDetails(userId: string): ProfileDetails {
    const saved = this.profileDetails.get(userId)
    if (!saved) return { bio: '', showcase: { featuredCards: [] } }
    return { bio: saved.bio, showcase: { featuredCards: [...saved.showcase.featuredCards] } }
  }

  saveProfileDetails(userId: string, patch: { bio?: string; featuredCards?: string[] }): ProfileDetails {
    const current = this.getProfileDetails(userId)
    const next: ProfileDetails = {
      bio: patch.bio ?? current.bio,
      showcase: { featuredCards: patch.featuredCards ?? current.showcase.featuredCards },
    }
    this.profileDetails.set(userId, next)
    return this.getProfileDetails(userId)
  }

  updateAvatar(userId: string, avatarId: string) {
    const user = this.users.get(userId)
    if (!user) throw new Error('User not found')
    user.avatarId = avatarOrPalm(avatarId)
    return publicProfile(user)
  }

  linkGoogle(userId: string, googleSub: string) {
    const user = this.users.get(userId)
    if (!user) throw new Error('User not found')
    user.googleSub = googleSub
    user.emailVerified = true
    return user
  }

  recordGuestDailyAttempt(deviceId: string, istDate: string) {
    const key = `${deviceId}|${istDate}`
    const current = this.deviceDailyAttempts.get(key)
    this.deviceDailyAttempts.set(key, {
      deviceId,
      istDate,
      firstUserId: current?.firstUserId ?? null,
      guestPlayed: true,
    })
  }

  updateUsername(userId: string, username: string) {
    const user = this.users.get(userId)
    if (!user) throw new Error('User not found')
    const taken = this.findUserByUsername(username)
    if (taken && taken.id !== userId) {
      const error = new Error('That username is already taken — try another one.') as Error & { code?: string }
      error.code = '23505'
      throw error
    }
    user.username = username
    return publicProfile(user)
  }

  spend(userId: string, input: SpendInput): SpendResult {
    const user = this.users.get(userId)
    if (!user) throw new Error('User not found')
    const cost = COIN_COSTS[input.item]
    if (user.coins < cost) {
      const error = new Error('Not enough coins') as Error & { status: number }
      error.status = 400
      throw error
    }

    if (input.item === 'extra_life') {
      const key = puzzleSpendKey({
        mode: input.mode === 'daily' ? 'daily' : 'archive',
        puzzleId: Number(input.puzzleId),
        istDate: String(input.istDate ?? ''),
      })
      const used = this.coinTransactions.filter(
        (row) => row.userId === userId && row.reason === 'extra_life' && row.meta.puzzleKey === key,
      ).length
      if (used >= MAX_EXTRA_LIVES) {
        const error = new Error('Extra lives already used on this board') as Error & { status: number }
        error.status = 400
        throw error
      }
      user.coins -= cost
      this.recordCoins(user, -cost, 'extra_life', { puzzleKey: key })
    } else if (input.item === 'extra_hint') {
      user.coins -= cost
      user.hintsBalance += 1
      this.recordCoins(user, -cost, 'extra_hint', {})
    } else {
      user.coins -= cost
      user.streakFreezes += 1
      this.recordCoins(user, -cost, 'streak_freeze', {})
    }

    return {
      profile: publicProfile(user),
      coins: user.coins,
      streakFreezes: user.streakFreezes,
      hintsBalance: user.hintsBalance,
    }
  }

  private recordCoins(user: UserRecord, delta: number, reason: string, meta: Record<string, unknown>) {
    this.coinTransactions.push({
      id: randomUUID(),
      userId: user.id,
      delta,
      reason,
      meta,
      createdAt: new Date().toISOString(),
    })
  }

  private mint(user: UserRecord, cardCode: string, rarity: UserCardRecord['rarity'], sourcePuzzleId: number | null) {
    if (!findCardByCode(cardCode)) return null
    const existing = this.ownerCards(user.id).find((card) => card.cardCode === cardCode)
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
    if (this.cardsByOwner && this.indexedCards === this.cards.length - 1) {
      const list = this.cardsByOwner.get(card.ownerUserId)
      if (list) list.push(card)
      else this.cardsByOwner.set(card.ownerUserId, [card])
      this.indexedCards = this.cards.length
    }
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

  complete(userId: string, input: CompleteInput): CompleteResult {
    const user = this.users.get(userId)
    if (!user) throw new Error('User not found')

    const already = this.userCompletions(userId).find(
      (row) =>
        row.puzzleId === input.puzzleId &&
        row.mode === input.mode &&
        (input.mode === 'archive' || row.istDate === input.istDate),
    )
    if (already) {
      const ranks = this.playerRanks(userId, input.istDate)
      return {
        profile: { ...publicProfile(user), ...ranks },
        minted: [] as MintedCardView[],
        duplicate: true,
        referralBonusAwarded: 0,
        coinsAwarded: 0,
        ranked: already.ranked,
        ...ranks,
      }
    }

    const priorCompletions = this.userCompletions(userId).length
    const streakInfo = nextStreakDetailed({
      lastDailyDate: user.lastDailyDate,
      streakCurrent: user.streakCurrent,
      istDate: input.istDate,
      won: input.won,
      mode: input.mode,
      streakFreezes: user.streakFreezes,
    })
    const streak = streakInfo.streak
    const score = completionScore({
      mistakes: input.mistakes,
      hintsUsed: input.hintsUsed,
      streak,
      won: input.won,
    })
    let ranked = true
    if (input.mode === 'daily' && input.deviceId) {
      const key = `${input.deviceId}|${input.istDate}`
      const attempt = this.deviceDailyAttempts.get(key) ?? null
      const decision = dailyRankDecision(attempt, userId, Boolean(input.guestSync))
      ranked = decision.ranked
      if (decision.claimFirstUser) {
        this.deviceDailyAttempts.set(key, {
          deviceId: input.deviceId,
          istDate: input.istDate,
          firstUserId: userId,
          guestPlayed: attempt?.guestPlayed ?? false,
        })
      }
    }

    const completionRow: CompletionRecord = {
      id: randomUUID(),
      userId,
      puzzleId: input.puzzleId,
      mode: input.mode,
      istDate: input.istDate,
      score,
      mistakes: input.mistakes,
      stars: starsFor(input.won, input.mistakes),
      completedAt: new Date().toISOString(),
      ranked,
    }
    this.completions.push(completionRow)
    if (this.completionsByUser && this.indexedCompletions === this.completions.length - 1) {
      const list = this.completionsByUser.get(userId)
      if (list) list.push(completionRow)
      else this.completionsByUser.set(userId, [completionRow])
      this.indexedCompletions = this.completions.length
    }

    if (ranked) user.totalScore += score
    const spentHints = input.bankedHintsUsed ?? input.hintsUsed
    user.hintsBalance = Math.max(0, user.hintsBalance - spentHints)
    if (input.won && input.mistakes === 0) user.hintsBalance += 1
    if (input.mode === 'daily') {
      user.streakCurrent = streak
      user.streakBest = Math.max(user.streakBest, streak)
      user.lastDailyDate = input.istDate
      if (streakInfo.freezeUsed) user.streakFreezes = Math.max(0, user.streakFreezes - 1)
    }

    let coinsAwarded = 0
    if (input.mode === 'daily' && input.won) {
      const winCoins = input.mistakes === 0 ? PERFECT_DAILY_COINS : DAILY_WIN_COINS
      user.coins += winCoins
      coinsAwarded += winCoins
      this.recordCoins(user, winCoins, input.mistakes === 0 ? 'daily_perfect' : 'daily_win', {
        puzzleId: input.puzzleId,
        istDate: input.istDate,
      })
      if (streak > 0 && streak % 7 === 0) {
        user.coins += STREAK_MILESTONE_COINS
        coinsAwarded += STREAK_MILESTONE_COINS
        this.recordCoins(user, STREAK_MILESTONE_COINS, 'streak_milestone', { streak })
      }
    }

    let referralBonusAwarded = 0
    if (priorCompletions === 0 && user.referredByUserId && !user.referralRewarded) {
      const referrer = this.users.get(user.referredByUserId)
      if (referrer && referrer.id !== user.id) {
        user.referralRewarded = true
        const blocked =
          sameSignupSignal(user.signupDeviceId, referrer.signupDeviceId) ||
          sameSignupSignal(user.signupIpHash, referrer.signupIpHash)
        if (!blocked) {
          user.coins += REFERRAL_COINS
          referrer.coins += REFERRAL_COINS
          referralBonusAwarded = REFERRAL_COINS
          coinsAwarded += REFERRAL_COINS
          this.recordCoins(user, REFERRAL_COINS, 'referral_bonus', { referrerId: referrer.id })
          this.recordCoins(referrer, REFERRAL_COINS, 'referral_bonus', { referredUserId: user.id })
        }
      }
    }

    const minted: MintedCardView[] = []
    if (input.won) {
      const card = this.mint(user, puzzleCardFor(input.puzzleId), cardRarityForWin(input.mistakes), input.puzzleId)
      if (card) minted.push(cardView(card))
    }

    const completedIds = [
      ...new Set(this.userCompletions(userId).filter((row) => row.stars > 0).map((row) => row.puzzleId)),
    ]
    for (const code of earnedGoldCodes(completedIds, user.streakBest)) {
      const gold = this.mint(user, code, 'gold', null)
      if (gold) minted.push(cardView(gold))
    }

    const ranks = this.playerRanks(userId, input.istDate)
    return {
      profile: { ...publicProfile(user), ...ranks },
      minted,
      duplicate: false,
      referralBonusAwarded,
      coinsAwarded,
      ranked,
      ...ranks,
    }
  }

  playerRanks(userId: string, istDate: string) {
    const daily = this.leaderboard('daily', istDate, userId)
    const alltime = this.leaderboard('alltime', istDate, userId)
    return {
      dailyRank: daily.currentUserRank?.rank ?? null,
      dailyTotal: daily.totalPlayers,
      allTimeRank: alltime.currentUserRank?.rank ?? null,
      allTimeTotal: alltime.totalPlayers,
    }
  }

  referralSummary(userId: string) {
    const friendsInvited = [...this.users.values()].filter((user) => user.referredByUserId === userId).length
    const coinsEarned = this.coinTransactions
      .filter((row) => row.userId === userId && row.reason === 'referral_bonus' && row.delta > 0)
      .reduce((sum, row) => sum + row.delta, 0)
    return { friendsInvited, coinsEarned }
  }

  cardsFor(userId: string) {
    return this.cards.filter((card) => card.ownerUserId === userId).map(cardView)
  }

  transfersFor(userCardId: string) {
    return this.transfers.filter((row) => row.userCardId === userCardId)
  }

  private solvedCountFor(userId: string): number {
    return new Set(
      this.userCompletions(userId).filter((row) => row.stars > 0).map((row) => row.puzzleId),
    ).size
  }

  private isFollowingId(followerUserId: string | undefined, followedUserId: string): boolean {
    if (!followerUserId || followerUserId === followedUserId) return false
    return this.follows.has(`${followerUserId}:${followedUserId}`)
  }

  followCounts(userId: string): { followersCount: number; followingCount: number } {
    let followersCount = 0
    let followingCount = 0
    for (const row of this.follows.values()) {
      if (row.followedUserId === userId) followersCount += 1
      if (row.followerUserId === userId) followingCount += 1
    }
    return { followersCount, followingCount }
  }

  followUser(followerUserId: string, followedUserId: string): FollowMutationResult {
    const key = `${followerUserId}:${followedUserId}`
    if (!this.follows.has(key)) {
      this.follows.set(key, {
        followerUserId,
        followedUserId,
        createdAt: new Date().toISOString(),
      })
    }
    const counts = this.followCounts(followedUserId)
    const followsYou = this.isFollowingId(followedUserId, followerUserId)
    return {
      isFollowing: true,
      followsYou,
      isMutual: followsYou,
      followersCount: counts.followersCount,
      followingCount: counts.followingCount,
    }
  }

  unfollowUser(followerUserId: string, followedUserId: string): FollowMutationResult {
    this.follows.delete(`${followerUserId}:${followedUserId}`)
    const counts = this.followCounts(followedUserId)
    const followsYou = this.isFollowingId(followedUserId, followerUserId)
    return {
      isFollowing: false,
      followsYou,
      isMutual: false,
      followersCount: counts.followersCount,
      followingCount: counts.followingCount,
    }
  }

  listFollowers(targetUserId: string, viewerUserId?: string): FollowListItem[] {
    const rows = [...this.follows.values()]
      .filter((row) => row.followedUserId === targetUserId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const out: FollowListItem[] = []
    for (const row of rows) {
      const user = this.users.get(row.followerUserId)
      if (!user) continue
      out.push({
        username: user.username,
        avatarId: user.avatarId,
        totalScore: user.totalScore,
        streak: user.streakCurrent,
        isFollowing: this.isFollowingId(viewerUserId, user.id),
        followsYou: this.isFollowingId(user.id, viewerUserId ?? ''),
        isCurrentUser: Boolean(viewerUserId && viewerUserId === user.id),
      })
    }
    return out
  }

  listFollowing(targetUserId: string, viewerUserId?: string): FollowListItem[] {
    const rows = [...this.follows.values()]
      .filter((row) => row.followerUserId === targetUserId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const out: FollowListItem[] = []
    for (const row of rows) {
      const user = this.users.get(row.followedUserId)
      if (!user) continue
      out.push({
        username: user.username,
        avatarId: user.avatarId,
        totalScore: user.totalScore,
        streak: user.streakCurrent,
        isFollowing: this.isFollowingId(viewerUserId, user.id),
        followsYou: this.isFollowingId(user.id, viewerUserId ?? ''),
        isCurrentUser: Boolean(viewerUserId && viewerUserId === user.id),
      })
    }
    return out
  }

  searchPlayers(query: string, limit: number, viewerUserId?: string): PlayerSearchItem[] {
    const needle = query.trim().replace(/^@+/, '').toLowerCase()
    if (!needle || needle.length > 14) return []
    const matches = [...this.users.values()]
      .filter((user) => user.username.toLowerCase().includes(needle))
      .sort((a, b) => {
        const aPrefix = a.username.toLowerCase().startsWith(needle) ? 0 : 1
        const bPrefix = b.username.toLowerCase().startsWith(needle) ? 0 : 1
        if (aPrefix !== bPrefix) return aPrefix - bPrefix
        if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore
        return a.username.localeCompare(b.username)
      })
      .slice(0, limit)

    return matches.map((user) => ({
      username: user.username,
      avatarId: user.avatarId,
      totalScore: user.totalScore,
      streak: user.streakCurrent,
      solvedCount: this.solvedCountFor(user.id),
      isFollowing: this.isFollowingId(viewerUserId, user.id),
      followsYou: this.isFollowingId(user.id, viewerUserId ?? ''),
      isCurrentUser: Boolean(viewerUserId && viewerUserId === user.id),
    }))
  }

  publicPlayerProfile(targetUsername: string, istDate: string, viewerUserId?: string): PublicPlayerProfile | null {
    const user = this.findUserByUsername(targetUsername.replace(/^@+/, ''))
    if (!user) return null
    const details = this.getProfileDetails(user.id)
    const counts = this.followCounts(user.id)
    const isFollowing = this.isFollowingId(viewerUserId, user.id)
    const followsYou = this.isFollowingId(user.id, viewerUserId ?? '')
    const ranks = this.playerRanks(user.id, istDate)
    const dailyCompleted = this.completions.some(
      (row) => row.userId === user.id && row.mode === 'daily' && row.istDate === istDate && row.ranked && row.score > 0,
    )
    const game = GAMES['goa-connect']
    return {
      username: user.username,
      avatarId: user.avatarId,
      bio: details.bio,
      followersCount: counts.followersCount,
      followingCount: counts.followingCount,
      isFollowing,
      followsYou,
      isMutual: isFollowing && followsYou,
      isCurrentUser: Boolean(viewerUserId && viewerUserId === user.id),
      games: [
        {
          gameId: game.gameId,
          gameName: game.gameName,
          totalScore: user.totalScore,
          dailyStreak: user.streakCurrent,
          solvedCount: this.solvedCountFor(user.id),
          dailyRank: dailyCompleted ? ranks.dailyRank : null,
          allTimeRank: user.totalScore > 0 ? ranks.allTimeRank : null,
        },
      ],
    }
  }

  reportUser(reporterUserId: string, reportedUserId: string, reason: ReportReason): void {
    this.reports.push({
      id: randomUUID(),
      reporterUserId,
      reportedUserId,
      reason,
      createdAt: new Date().toISOString(),
    })
  }

  /** One linear pass over completions/cards, then a sort: O(C + K + U log U) instead of O(U x (C + K)). */
  private buildSortedEntries(scope: LeaderboardScope, istDate: string, users: UserRecord[]): LeaderboardEntry[] {
    const holo = new Map<string, number>()
    const gold = new Map<string, number>()
    for (const card of this.cards) {
      if (card.rarity === 'holo') holo.set(card.ownerUserId, (holo.get(card.ownerUserId) ?? 0) + 1)
      else if (card.rarity === 'gold') gold.set(card.ownerUserId, (gold.get(card.ownerUserId) ?? 0) + 1)
    }
    const solved = new Map<string, Set<number>>()
    const dailyRows = new Map<string, CompletionRecord>()
    const periodScores = new Map<string, number>()
    const allTimeLike = scope === 'alltime' || scope === 'all' || scope === 'following'
    for (const row of this.completions) {
      if (row.stars > 0) {
        let set = solved.get(row.userId)
        if (!set) {
          set = new Set<number>()
          solved.set(row.userId, set)
        }
        set.add(row.puzzleId)
      }
      if (scope === 'daily' && row.mode === 'daily' && row.istDate === istDate && row.ranked && !dailyRows.has(row.userId)) {
        dailyRows.set(row.userId, row)
      }
      if (!allTimeLike && completionInScope(scope, row, istDate)) {
        periodScores.set(row.userId, (periodScores.get(row.userId) ?? 0) + row.score)
      }
    }
    const entries = users.map((user) => {
      const dailyRow = scope === 'daily' ? (dailyRows.get(user.id) ?? null) : null
      return {
        userId: user.id,
        username: user.username,
        displayName: user.displayName,
        score: allTimeLike ? user.totalScore : (periodScores.get(user.id) ?? 0),
        streak: user.streakCurrent,
        solvedCount: solved.get(user.id)?.size ?? 0,
        stars: dailyRow ? dailyRow.stars : null,
        mistakes: dailyRow ? dailyRow.mistakes : null,
        completedAt: dailyRow ? dailyRow.completedAt : null,
        holoCount: holo.get(user.id) ?? 0,
        goldCount: gold.get(user.id) ?? 0,
        avatarId: user.avatarId,
        isFollowing: false,
      }
    })
    return entries.sort((a, b) => compareEntries(scope, a, b))
  }

  invalidateLeaderboardCache(): void {
    this.leaderboardCache.invalidate()
  }

  leaderboard(scope: LeaderboardScope, istDate: string, currentUserId?: string, gameId: GameId = 'goa-connect') {
    if (isCacheableScope(scope)) {
      const key = leaderboardCacheKey(gameId, scope, istDate)
      const snapshot = this.leaderboardCache.getSync(
        key,
        () => this.buildSortedEntries(scope, istDate, [...this.users.values()]),
        { scope, todayIST: istDate, gameId },
      )
      return payloadFromSnapshot(snapshot, currentUserId, (userId) => this.isFollowingId(currentUserId, userId))
    }

    const followedIds = new Set<string>()
    if (currentUserId) {
      for (const row of this.follows.values()) {
        if (row.followerUserId === currentUserId) followedIds.add(row.followedUserId)
      }
    }
    if (!currentUserId || followedIds.size === 0) {
      return buildLeaderboardPayload(scope, istDate, [], currentUserId, gameId)
    }
    const users = [...this.users.values()].filter((user) => user.id === currentUserId || followedIds.has(user.id))
    const sorted = this.buildSortedEntries(scope, istDate, users).map((entry) => ({
      ...entry,
      isFollowing: followedIds.has(entry.userId),
    }))
    return buildLeaderboardPayload(scope, istDate, sorted, currentUserId, gameId)
  }
}
