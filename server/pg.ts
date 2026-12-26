import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { CARD_CATALOG, findCardByCode, formatSerial, getCardByCode } from '../src/game/cards.ts'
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
import {
  buildLeaderboardPayload,
  compareEntries,
  GAMES,
  istMonthStart,
  istWeekStart,
  type GameId,
  type LeaderboardEntry,
  type LeaderboardScope,
} from './leaderboard.ts'
import { LeaderboardCache, isCacheableScope, leaderboardCacheKey, payloadFromSnapshot } from './leaderboardCache.ts'
import { avatarOrPalm, publicProfile } from './profile.ts'
import type { ProfileDetails } from '../src/game/profileDetails.ts'
import type {
  CompleteInput,
  CreateUserInput,
  MintedCardView,
  SpendInput,
  FollowListItem,
  FollowMutationResult,
  PlayerSearchItem,
  PublicPlayerProfile,
  ReportReason,
  SpendResult,
  UserRecord,
} from './types.ts'

const { Pool } = pg

// Optional viewer ids are bound to uuid columns; '' or other junk would raise
// "invalid input syntax for type uuid". Treat anything that isn't a UUID as signed out.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
function optionalUuid(value: string | undefined | null): string | undefined {
  return typeof value === 'string' && UUID_RE.test(value) ? value : undefined
}

function connectionString(): string | undefined {
  return process.env.DATABASE_URL || process.env.NEON_DATABASE_URL
}

export function hasDatabaseUrl(): boolean {
  return Boolean(connectionString())
}

export function createPool(): pg.Pool {
  const url = connectionString()
  if (!url) throw new Error('DATABASE_URL is not set')
  const local = /localhost|127\.0\.0\.1/.test(url)
  // sslmode=disable: the database container next to the app, on a private network of this server.
  const plain = /[?&]sslmode=disable(&|$)/i.test(url)
  const needsSsl = !plain && (!local || /neon\.tech|sslmode=require/i.test(url) || process.env.PGSSL === 'true')
  return new Pool({
    connectionString: url,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  })
}

export async function migrate(pool: pg.Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      username TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      google_sub TEXT,
      streak_current INT NOT NULL DEFAULT 0,
      streak_best INT NOT NULL DEFAULT 0,
      total_score INT NOT NULL DEFAULT 0,
      hints_balance INT NOT NULL DEFAULT 3,
      last_daily_date TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS puzzle_completions (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id),
      puzzle_id INT NOT NULL,
      mode TEXT NOT NULL,
      ist_date TEXT NOT NULL,
      score INT NOT NULL,
      mistakes INT NOT NULL,
      stars INT NOT NULL,
      completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS card_catalog (
      card_code TEXT PRIMARY KEY,
      card_number INT NOT NULL,
      name TEXT NOT NULL,
      region TEXT NOT NULL,
      series TEXT NOT NULL,
      stat_a_label TEXT NOT NULL,
      stat_a_value INT NOT NULL,
      stat_b_label TEXT NOT NULL,
      stat_b_value INT NOT NULL,
      flavor_text TEXT NOT NULL,
      art_theme TEXT NOT NULL,
      goashirts_url TEXT,
      is_gold_milestone BOOLEAN NOT NULL DEFAULT FALSE,
      milestone_key TEXT
    );
    CREATE TABLE IF NOT EXISTS user_cards (
      id UUID PRIMARY KEY,
      serial_number BIGSERIAL UNIQUE,
      card_code TEXT NOT NULL REFERENCES card_catalog(card_code),
      rarity TEXT NOT NULL,
      owner_user_id UUID NOT NULL REFERENCES users(id),
      original_minter_user_id UUID NOT NULL REFERENCES users(id),
      source_puzzle_id INT,
      minted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      is_tradeable BOOLEAN NOT NULL DEFAULT TRUE
    );
    CREATE TABLE IF NOT EXISTS card_transfers (
      id UUID PRIMARY KEY,
      user_card_id UUID NOT NULL REFERENCES user_cards(id),
      from_user_id UUID REFERENCES users(id),
      to_user_id UUID NOT NULL REFERENCES users(id),
      transfer_type TEXT NOT NULL,
      note TEXT,
      transferred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS puzzle_completions_archive_uidx
      ON puzzle_completions (user_id, puzzle_id)
      WHERE mode = 'archive';
    CREATE UNIQUE INDEX IF NOT EXISTS puzzle_completions_daily_uidx
      ON puzzle_completions (user_id, ist_date)
      WHERE mode = 'daily';
    CREATE UNIQUE INDEX IF NOT EXISTS user_cards_owner_code_uidx
      ON user_cards (owner_user_id, card_code);
  `)

  await pool.query(`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_id TEXT NOT NULL DEFAULT 'crab';
    ALTER TABLE users ALTER COLUMN avatar_id SET DEFAULT 'crab';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS coins INTEGER NOT NULL DEFAULT 30;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS streak_freezes INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS referred_by_user_id UUID REFERENCES users(id);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS referral_rewarded BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS signup_device_id TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS signup_ip_hash TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE puzzle_completions ADD COLUMN IF NOT EXISTS ranked BOOLEAN NOT NULL DEFAULT TRUE;
    CREATE TABLE IF NOT EXISTS user_profile_details (
      user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      bio TEXT NOT NULL DEFAULT '',
      showcase JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS user_follows (
      follower_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      followed_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (follower_user_id, followed_user_id),
      CHECK (follower_user_id <> followed_user_id)
    );
    CREATE INDEX IF NOT EXISTS user_follows_followed_idx
      ON user_follows (followed_user_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS user_reports (
      id UUID PRIMARY KEY,
      reporter_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reported_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `)

  await pool.query(`
    CREATE TABLE IF NOT EXISTS device_daily_attempts (
      device_id TEXT NOT NULL,
      ist_date TEXT NOT NULL,
      first_user_id UUID,
      guest_played BOOLEAN NOT NULL DEFAULT FALSE,
      PRIMARY KEY (device_id, ist_date)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub_unique ON users (google_sub) WHERE google_sub IS NOT NULL;
  `)

  await pool.query(`
    CREATE TABLE IF NOT EXISTS coin_transactions (
      id SERIAL PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id),
      delta INTEGER NOT NULL,
      reason TEXT NOT NULL,
      meta JSONB DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS coin_transactions_user_idx ON coin_transactions (user_id, created_at);
  `)

  await pool.query(`
    WITH ranked AS (
      SELECT id, ROW_NUMBER() OVER (PARTITION BY LOWER(username) ORDER BY created_at ASC, id ASC) AS rn
      FROM users
    )
    UPDATE users
    SET username = LEFT(users.username, 12) || '_' || SUBSTRING(REPLACE(users.id::text, '-', ''), 1, 7)
    FROM ranked
    WHERE users.id = ranked.id AND ranked.rn > 1;
  `)
  await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_unique ON users (LOWER(username));`)
  await pool.query(`
    CREATE INDEX IF NOT EXISTS puzzle_completions_user_idx ON puzzle_completions (user_id);
    CREATE INDEX IF NOT EXISTS puzzle_completions_daily_board_idx ON puzzle_completions (ist_date, user_id) WHERE mode = 'daily' AND ranked = TRUE;
    CREATE INDEX IF NOT EXISTS puzzle_completions_period_idx ON puzzle_completions (ist_date) WHERE ranked = TRUE;
    CREATE INDEX IF NOT EXISTS user_cards_owner_rarity_idx ON user_cards (owner_user_id, rarity);
    CREATE INDEX IF NOT EXISTS users_total_score_idx ON users (total_score DESC);
  `)

  await pool.query(`
    UPDATE users SET avatar_id = CASE LOWER(avatar_id)
      WHEN 'palm' THEN 'patrao'
      WHEN 'waves' THEN 'shades'
      WHEN 'shell' THEN 'starfish'
      WHEN 'guitar' THEN 'beats'
      WHEN 'scooter' THEN 'bot'
      WHEN 'azulejo' THEN 'cat'
      WHEN 'chilli' THEN 'coco'
      WHEN 'arch' THEN 'turtle'
      WHEN 'coconut' THEN 'coco'
      WHEN 'boat' THEN 'fish'
      WHEN 'lighthouse' THEN 'crab'
      WHEN 'surfer' THEN 'shades'
      WHEN 'frangipani' THEN 'starfish'
      WHEN 'musician' THEN 'beats'
      WHEN 'artist' THEN 'cat'
      WHEN 'chef' THEN 'coco'
      WHEN 'skater' THEN 'sun'
      WHEN 'avo' THEN 'turtle'
      WHEN 'traveller' THEN 'fish'
      ELSE avatar_id
    END
    WHERE LOWER(avatar_id) IN (
      'palm','waves','shell','guitar','scooter','azulejo','chilli','arch','coconut','boat','lighthouse',
      'surfer','frangipani','musician','artist','chef','skater','avo','traveller'
    );
  `)

  for (const card of CARD_CATALOG) {
    await pool.query(
      `INSERT INTO card_catalog (
        card_code, card_number, name, region, series, stat_a_label, stat_a_value,
        stat_b_label, stat_b_value, flavor_text, art_theme, goashirts_url, is_gold_milestone, milestone_key
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
      ON CONFLICT (card_code) DO UPDATE SET
        name = EXCLUDED.name,
        flavor_text = EXCLUDED.flavor_text,
        region = EXCLUDED.region`,
      [
        card.cardCode,
        card.cardNumber,
        card.name,
        card.region,
        card.series,
        card.statALabel,
        card.statAValue,
        card.statBLabel,
        card.statBValue,
        card.flavorText,
        card.artTheme,
        card.goashirtsUrl,
        card.isGoldMilestone,
        card.milestoneKey,
      ],
    )
  }
}

function mapUser(row: Record<string, unknown>): UserRecord {
  return {
    id: String(row.id),
    email: String(row.email),
    username: String(row.username),
    displayName: String(row.display_name),
    passwordHash: String(row.password_hash),
    googleSub: row.google_sub ? String(row.google_sub) : null,
    streakCurrent: Number(row.streak_current),
    streakBest: Number(row.streak_best),
    totalScore: Number(row.total_score),
    hintsBalance: Number(row.hints_balance),
    lastDailyDate: row.last_daily_date ? String(row.last_daily_date) : null,
    createdAt: new Date(String(row.created_at)).toISOString(),
    avatarId: avatarOrPalm(row.avatar_id ? String(row.avatar_id) : 'crab'),
    coins: Number(row.coins ?? 30),
    streakFreezes: Number(row.streak_freezes ?? 0),
    referredByUserId: row.referred_by_user_id ? String(row.referred_by_user_id) : null,
    referralRewarded: Boolean(row.referral_rewarded),
    signupDeviceId: row.signup_device_id ? String(row.signup_device_id) : null,
    signupIpHash: row.signup_ip_hash ? String(row.signup_ip_hash) : null,
    emailVerified: Boolean(row.email_verified),
  }
}

function mapAttempt(row: Record<string, unknown> | undefined): DeviceDailyAttempt | null {
  if (!row) return null
  return {
    deviceId: String(row.device_id),
    istDate: String(row.ist_date),
    firstUserId: row.first_user_id ? String(row.first_user_id) : null,
    guestPlayed: Boolean(row.guest_played),
  }
}

export class PgStore {
  pool: pg.Pool
  private readonly leaderboardCache = new LeaderboardCache()

  constructor(pool: pg.Pool) {
    this.pool = pool
  }

  catalog() {
    return CARD_CATALOG
  }

  async findUserByEmail(email: string) {
    const result = await this.pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [email])
    return result.rows[0] ? mapUser(result.rows[0]) : null
  }

  async findUserByGoogleSub(googleSub: string) {
    const result = await this.pool.query('SELECT * FROM users WHERE google_sub = $1', [googleSub])
    return result.rows[0] ? mapUser(result.rows[0]) : null
  }

  async findUserByUsername(username: string) {
    const result = await this.pool.query('SELECT * FROM users WHERE LOWER(username) = LOWER($1)', [username])
    return result.rows[0] ? mapUser(result.rows[0]) : null
  }

  async getUser(id: string) {
    const result = await this.pool.query('SELECT * FROM users WHERE id = $1', [id])
    return result.rows[0] ? mapUser(result.rows[0]) : null
  }

  async createUser(input: CreateUserInput) {
    const id = randomUUID()
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const result = await client.query(
        `INSERT INTO users (
           id, email, username, display_name, password_hash, hints_balance,
           avatar_id, coins, streak_freezes, referred_by_user_id, referral_rewarded,
           google_sub, email_verified, signup_device_id, signup_ip_hash
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,0,$9,FALSE,$10,$11,$12,$13) RETURNING *`,
        [
          id,
          input.email,
          input.username,
          input.displayName,
          input.passwordHash,
          STARTING_HINTS,
          avatarOrPalm(input.avatarId),
          SIGNUP_COINS,
          input.referredByUserId ?? null,
          input.googleSub ?? null,
          Boolean(input.emailVerified),
          input.signupDeviceId ?? null,
          input.signupIpHash ?? null,
        ],
      )
      await client.query(
        `INSERT INTO coin_transactions (user_id, delta, reason, meta) VALUES ($1,$2,'signup','{}'::jsonb)`,
        [id, SIGNUP_COINS],
      )
      await client.query('COMMIT')
      return mapUser(result.rows[0])
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async linkGoogle(userId: string, googleSub: string) {
    const result = await this.pool.query(
      'UPDATE users SET google_sub = $2, email_verified = TRUE WHERE id = $1 RETURNING *',
      [userId, googleSub],
    )
    if (!result.rows[0]) throw new Error('User not found')
    return mapUser(result.rows[0])
  }

  async recordGuestDailyAttempt(deviceId: string, istDate: string) {
    await this.pool.query(
      `INSERT INTO device_daily_attempts (device_id, ist_date, first_user_id, guest_played)
       VALUES ($1,$2,NULL,TRUE)
       ON CONFLICT (device_id, ist_date)
       DO UPDATE SET guest_played = TRUE`,
      [deviceId, istDate],
    )
  }

  async updateUsername(userId: string, username: string) {
    const result = await this.pool.query('UPDATE users SET username = $2 WHERE id = $1 RETURNING *', [userId, username])
    return publicProfile(mapUser(result.rows[0]))
  }

  async getProfileDetails(userId: string): Promise<ProfileDetails> {
    const result = await this.pool.query('SELECT bio, showcase FROM user_profile_details WHERE user_id = $1', [userId])
    const row = result.rows[0]
    if (!row) return { bio: '', showcase: { featuredCards: [] } }
    const showcase = (row.showcase ?? {}) as { featuredCards?: unknown }
    const featured = Array.isArray(showcase.featuredCards)
      ? showcase.featuredCards.filter((code): code is string => typeof code === 'string')
      : []
    return { bio: String(row.bio ?? ''), showcase: { featuredCards: featured } }
  }

  async saveProfileDetails(
    userId: string,
    patch: { bio?: string; featuredCards?: string[] },
  ): Promise<ProfileDetails> {
    const current = await this.getProfileDetails(userId)
    const next: ProfileDetails = {
      bio: patch.bio ?? current.bio,
      showcase: { featuredCards: patch.featuredCards ?? current.showcase.featuredCards },
    }
    await this.pool.query(
      `INSERT INTO user_profile_details (user_id, bio, showcase, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (user_id) DO UPDATE SET bio = EXCLUDED.bio, showcase = user_profile_details.showcase || EXCLUDED.showcase, updated_at = NOW()`,
      [userId, next.bio, JSON.stringify({ featuredCards: next.showcase.featuredCards })],
    )
    return next
  }

  async updateAvatar(userId: string, avatarId: string) {
    const result = await this.pool.query('UPDATE users SET avatar_id = $2 WHERE id = $1 RETURNING *', [
      userId,
      avatarOrPalm(avatarId),
    ])
    if (!result.rows[0]) throw new Error('User not found')
    return publicProfile(mapUser(result.rows[0]))
  }

  async spend(userId: string, input: SpendInput): Promise<SpendResult> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const userResult = await client.query('SELECT * FROM users WHERE id = $1 FOR UPDATE', [userId])
      if (!userResult.rows[0]) throw new Error('User not found')
      const user = mapUser(userResult.rows[0])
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
        const used = await client.query(
          `SELECT COUNT(*)::int AS count FROM coin_transactions
           WHERE user_id = $1 AND reason = 'extra_life' AND meta->>'puzzleKey' = $2`,
          [userId, key],
        )
        if (Number(used.rows[0]?.count ?? 0) >= MAX_EXTRA_LIVES) {
          const error = new Error('Extra lives already used on this board') as Error & { status: number }
          error.status = 400
          throw error
        }
        await client.query('UPDATE users SET coins = coins - $2 WHERE id = $1', [userId, cost])
        await client.query(
          `INSERT INTO coin_transactions (user_id, delta, reason, meta) VALUES ($1,$2,'extra_life',$3::jsonb)`,
          [userId, -cost, JSON.stringify({ puzzleKey: key })],
        )
      } else if (input.item === 'extra_hint') {
        await client.query('UPDATE users SET coins = coins - $2, hints_balance = hints_balance + 1 WHERE id = $1', [
          userId,
          cost,
        ])
        await client.query(
          `INSERT INTO coin_transactions (user_id, delta, reason, meta) VALUES ($1,$2,'extra_hint','{}'::jsonb)`,
          [userId, -cost],
        )
      } else {
        await client.query('UPDATE users SET coins = coins - $2, streak_freezes = streak_freezes + 1 WHERE id = $1', [
          userId,
          cost,
        ])
        await client.query(
          `INSERT INTO coin_transactions (user_id, delta, reason, meta) VALUES ($1,$2,'streak_freeze','{}'::jsonb)`,
          [userId, -cost],
        )
      }

      const updated = await client.query('SELECT * FROM users WHERE id = $1', [userId])
      await client.query('COMMIT')
      const profile = publicProfile(mapUser(updated.rows[0]))
      return {
        profile,
        coins: profile.coins,
        streakFreezes: profile.streakFreezes,
        hintsBalance: profile.hintsBalance,
      }
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  private async mint(
    client: pg.PoolClient,
    userId: string,
    cardCode: string,
    rarity: string,
    sourcePuzzleId: number | null,
  ) {
    const existing = await client.query(
      'SELECT id FROM user_cards WHERE owner_user_id = $1 AND card_code = $2',
      [userId, cardCode],
    )
    if (!findCardByCode(cardCode)) return null
    if (existing.rows[0]) return null
    const id = randomUUID()
    const inserted = await client.query(
      `INSERT INTO user_cards (id, card_code, rarity, owner_user_id, original_minter_user_id, source_puzzle_id)
       VALUES ($1,$2,$3,$4,$4,$5) RETURNING *`,
      [id, cardCode, rarity, userId, sourcePuzzleId],
    )
    await client.query(
      `INSERT INTO card_transfers (id, user_card_id, from_user_id, to_user_id, transfer_type, note)
       VALUES ($1,$2,NULL,$3,'mint','Minted on solve')`,
      [randomUUID(), id, userId],
    )
    return inserted.rows[0]
  }

  async complete(userId: string, input: CompleteInput) {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const userResult = await client.query('SELECT * FROM users WHERE id = $1 FOR UPDATE', [userId])
      if (!userResult.rows[0]) throw new Error('User not found')
      const user = mapUser(userResult.rows[0])

      const dup = await client.query(
        `SELECT id FROM puzzle_completions
         WHERE user_id = $1 AND puzzle_id = $2 AND mode = $3
           AND ($3 = 'archive' OR ist_date = $4)`,
        [userId, input.puzzleId, input.mode, input.istDate],
      )
      if (dup.rows[0]) {
        await client.query('COMMIT')
        const ranks = await this.playerRanks(userId, input.istDate)
        const existing = await this.pool.query('SELECT ranked FROM puzzle_completions WHERE id = $1', [dup.rows[0].id])
        return {
          profile: { ...publicProfile(user), ...ranks },
          minted: [] as MintedCardView[],
          duplicate: true,
          referralBonusAwarded: 0,
          coinsAwarded: 0,
          ranked: existing.rows[0] ? Boolean(existing.rows[0].ranked) : true,
          ...ranks,
        }
      }

      const prior = await client.query('SELECT COUNT(*)::int AS count FROM puzzle_completions WHERE user_id = $1', [userId])
      const priorCompletions = Number(prior.rows[0]?.count ?? 0)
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
        const attemptResult = await client.query(
          'SELECT * FROM device_daily_attempts WHERE device_id = $1 AND ist_date = $2 FOR UPDATE',
          [input.deviceId, input.istDate],
        )
        const attempt = mapAttempt(attemptResult.rows[0])
        const decision = dailyRankDecision(attempt, userId, Boolean(input.guestSync))
        ranked = decision.ranked
        if (decision.claimFirstUser) {
          await client.query(
            `INSERT INTO device_daily_attempts (device_id, ist_date, first_user_id, guest_played)
             VALUES ($1,$2,$3,FALSE)
             ON CONFLICT (device_id, ist_date)
             DO UPDATE SET first_user_id = COALESCE(device_daily_attempts.first_user_id, EXCLUDED.first_user_id)`,
            [input.deviceId, input.istDate, userId],
          )
        }
      }

      await client.query(
        `INSERT INTO puzzle_completions (id, user_id, puzzle_id, mode, ist_date, score, mistakes, stars, ranked)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [randomUUID(), userId, input.puzzleId, input.mode, input.istDate, score, input.mistakes, starsFor(input.won, input.mistakes), ranked],
      )

      const spentHints = input.bankedHintsUsed ?? input.hintsUsed
      const hintsBalance =
        Math.max(0, user.hintsBalance - spentHints) + (input.won && input.mistakes === 0 ? 1 : 0)
      const lastDailyDate = input.mode === 'daily' ? input.istDate : user.lastDailyDate
      const streakCurrent = input.mode === 'daily' ? streak : user.streakCurrent
      const streakBest = Math.max(user.streakBest, streakCurrent)
      const streakFreezes =
        input.mode === 'daily' && streakInfo.freezeUsed ? Math.max(0, user.streakFreezes - 1) : user.streakFreezes

      let coins = user.coins
      let coinsAwarded = 0
      if (input.mode === 'daily' && input.won) {
        const winCoins = input.mistakes === 0 ? PERFECT_DAILY_COINS : DAILY_WIN_COINS
        coins += winCoins
        coinsAwarded += winCoins
        await client.query(
          `INSERT INTO coin_transactions (user_id, delta, reason, meta) VALUES ($1,$2,$3,$4::jsonb)`,
          [
            userId,
            winCoins,
            input.mistakes === 0 ? 'daily_perfect' : 'daily_win',
            JSON.stringify({ puzzleId: input.puzzleId, istDate: input.istDate }),
          ],
        )
        if (streak > 0 && streak % 7 === 0) {
          coins += STREAK_MILESTONE_COINS
          coinsAwarded += STREAK_MILESTONE_COINS
          await client.query(
            `INSERT INTO coin_transactions (user_id, delta, reason, meta) VALUES ($1,$2,'streak_milestone',$3::jsonb)`,
            [userId, STREAK_MILESTONE_COINS, JSON.stringify({ streak })],
          )
        }
      }

      let referralBonusAwarded = 0
      let referralRewarded = user.referralRewarded
      if (priorCompletions === 0 && user.referredByUserId && !user.referralRewarded && user.referredByUserId !== userId) {
        const referrer = await client.query('SELECT * FROM users WHERE id = $1 FOR UPDATE', [user.referredByUserId])
        if (referrer.rows[0]) {
          const host = mapUser(referrer.rows[0])
          referralRewarded = true
          const blocked =
            sameSignupSignal(user.signupDeviceId, host.signupDeviceId) ||
            sameSignupSignal(user.signupIpHash, host.signupIpHash)
          if (!blocked) {
            referralBonusAwarded = REFERRAL_COINS
            coins += REFERRAL_COINS
            coinsAwarded += REFERRAL_COINS
            await client.query('UPDATE users SET coins = coins + $2 WHERE id = $1', [user.referredByUserId, REFERRAL_COINS])
            await client.query(
              `INSERT INTO coin_transactions (user_id, delta, reason, meta) VALUES ($1,$2,'referral_bonus',$3::jsonb)`,
              [userId, REFERRAL_COINS, JSON.stringify({ referrerId: user.referredByUserId })],
            )
            await client.query(
              `INSERT INTO coin_transactions (user_id, delta, reason, meta) VALUES ($1,$2,'referral_bonus',$3::jsonb)`,
              [user.referredByUserId, REFERRAL_COINS, JSON.stringify({ referredUserId: userId })],
            )
          }
        }
      }

      const updated = await client.query(
        `UPDATE users SET total_score = total_score + $2, hints_balance = $3, streak_current = $4,
         streak_best = $5, last_daily_date = $6, coins = $7, streak_freezes = $8, referral_rewarded = $9
         WHERE id = $1 RETURNING *`,
        [userId, ranked ? score : 0, hintsBalance, streakCurrent, streakBest, lastDailyDate, coins, streakFreezes, referralRewarded],
      )

      const mintedRows = []
      if (input.won) {
        const card = await this.mint(client, userId, puzzleCardFor(input.puzzleId), cardRarityForWin(input.mistakes), input.puzzleId)
        if (card) mintedRows.push(card)
      }
      const completed = await client.query(
        'SELECT DISTINCT puzzle_id FROM puzzle_completions WHERE user_id = $1 AND stars > 0',
        [userId],
      )
      const completedIds = completed.rows.map((row) => Number(row.puzzle_id))
      for (const code of earnedGoldCodes(completedIds, streakBest)) {
        const gold = await this.mint(client, userId, code, 'gold', null)
        if (gold) mintedRows.push(gold)
      }

      await client.query('COMMIT')
      const ranks = await this.playerRanks(userId, input.istDate)
      return {
        profile: { ...publicProfile(mapUser(updated.rows[0])), ...ranks },
        minted: mintedRows.map((row) => this.toView(row)),
        duplicate: false,
        referralBonusAwarded,
        coinsAwarded,
        ranked,
        ...ranks,
      }
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  private toView(row: Record<string, unknown>): MintedCardView {
    const def = getCardByCode(String(row.card_code))
    return {
      id: String(row.id),
      serialNumber: Number(row.serial_number),
      serialLabel: formatSerial(Number(row.serial_number)),
      cardCode: String(row.card_code),
      rarity: row.rarity as MintedCardView['rarity'],
      mintedAt: new Date(String(row.minted_at)).toISOString(),
      sourcePuzzleId: row.source_puzzle_id == null ? null : Number(row.source_puzzle_id),
      name: def.name,
      region: def.region,
    }
  }

  async referralSummary(userId: string) {
    const friends = await this.pool.query('SELECT COUNT(*)::int AS count FROM users WHERE referred_by_user_id = $1', [userId])
    const coins = await this.pool.query(
      `SELECT COALESCE(SUM(delta), 0)::int AS total FROM coin_transactions WHERE user_id = $1 AND reason = 'referral_bonus' AND delta > 0`,
      [userId],
    )
    return {
      friendsInvited: Number(friends.rows[0]?.count ?? 0),
      coinsEarned: Number(coins.rows[0]?.total ?? 0),
    }
  }

  async cardsFor(userId: string) {
    const result = await this.pool.query('SELECT * FROM user_cards WHERE owner_user_id = $1 ORDER BY serial_number', [userId])
    return result.rows.map((row) => this.toView(row))
  }

  async transfersFor(userCardId: string) {
    const result = await this.pool.query('SELECT * FROM card_transfers WHERE user_card_id = $1', [userCardId])
    return result.rows
  }

  async followCounts(userId: string): Promise<{ followersCount: number; followingCount: number }> {
    const res = await this.pool.query(
      `SELECT
        (SELECT COUNT(*)::int FROM user_follows WHERE followed_user_id = $1) AS followers_count,
        (SELECT COUNT(*)::int FROM user_follows WHERE follower_user_id = $1) AS following_count`,
      [userId],
    )
    return {
      followersCount: Number(res.rows[0]?.followers_count ?? 0),
      followingCount: Number(res.rows[0]?.following_count ?? 0),
    }
  }

  private async isFollowingId(followerUserId: string | undefined, followedUserId: string | undefined): Promise<boolean> {
    if (!followerUserId || !followedUserId || followerUserId === followedUserId) return false
    if (!optionalUuid(followerUserId) || !optionalUuid(followedUserId)) return false
    const res = await this.pool.query(
      'SELECT 1 FROM user_follows WHERE follower_user_id = $1 AND followed_user_id = $2',
      [followerUserId, followedUserId],
    )
    return res.rows.length > 0
  }

  async followUser(followerUserId: string, followedUserId: string): Promise<FollowMutationResult> {
    await this.pool.query(
      `INSERT INTO user_follows (follower_user_id, followed_user_id)
       VALUES ($1, $2)
       ON CONFLICT (follower_user_id, followed_user_id) DO NOTHING`,
      [followerUserId, followedUserId],
    )
    const [counts, followsYou] = await Promise.all([
      this.followCounts(followedUserId),
      this.isFollowingId(followedUserId, followerUserId),
    ])
    return {
      isFollowing: true,
      followsYou,
      isMutual: followsYou,
      followersCount: counts.followersCount,
      followingCount: counts.followingCount,
    }
  }

  async unfollowUser(followerUserId: string, followedUserId: string): Promise<FollowMutationResult> {
    await this.pool.query(
      'DELETE FROM user_follows WHERE follower_user_id = $1 AND followed_user_id = $2',
      [followerUserId, followedUserId],
    )
    const [counts, followsYou] = await Promise.all([
      this.followCounts(followedUserId),
      this.isFollowingId(followedUserId, followerUserId),
    ])
    return {
      isFollowing: false,
      followsYou,
      isMutual: false,
      followersCount: counts.followersCount,
      followingCount: counts.followingCount,
    }
  }

  async listFollowers(targetUserId: string, viewerUserId?: string): Promise<FollowListItem[]> {
    viewerUserId = optionalUuid(viewerUserId)
    const res = await this.pool.query(
      `SELECT u.id, u.username, u.avatar_id, u.total_score, u.streak_current,
        EXISTS(SELECT 1 FROM user_follows f2 WHERE f2.follower_user_id = $2 AND f2.followed_user_id = u.id) AS is_following,
        EXISTS(SELECT 1 FROM user_follows f3 WHERE f3.follower_user_id = u.id AND f3.followed_user_id = $2) AS follows_you
       FROM user_follows f
       JOIN users u ON u.id = f.follower_user_id
       WHERE f.followed_user_id = $1
       ORDER BY f.created_at DESC`,
      [targetUserId, viewerUserId ?? null],
    )
    return res.rows.map((row) => ({
      username: String(row.username),
      avatarId: avatarOrPalm(row.avatar_id ? String(row.avatar_id) : 'crab'),
      totalScore: Number(row.total_score),
      streak: Number(row.streak_current),
      isFollowing: Boolean(viewerUserId && row.is_following),
      followsYou: Boolean(viewerUserId && row.follows_you),
      isCurrentUser: Boolean(viewerUserId && String(row.id) === viewerUserId),
    }))
  }

  async listFollowing(targetUserId: string, viewerUserId?: string): Promise<FollowListItem[]> {
    viewerUserId = optionalUuid(viewerUserId)
    const res = await this.pool.query(
      `SELECT u.id, u.username, u.avatar_id, u.total_score, u.streak_current,
        EXISTS(SELECT 1 FROM user_follows f2 WHERE f2.follower_user_id = $2 AND f2.followed_user_id = u.id) AS is_following,
        EXISTS(SELECT 1 FROM user_follows f3 WHERE f3.follower_user_id = u.id AND f3.followed_user_id = $2) AS follows_you
       FROM user_follows f
       JOIN users u ON u.id = f.followed_user_id
       WHERE f.follower_user_id = $1
       ORDER BY f.created_at DESC`,
      [targetUserId, viewerUserId ?? null],
    )
    return res.rows.map((row) => ({
      username: String(row.username),
      avatarId: avatarOrPalm(row.avatar_id ? String(row.avatar_id) : 'crab'),
      totalScore: Number(row.total_score),
      streak: Number(row.streak_current),
      isFollowing: Boolean(viewerUserId && row.is_following),
      followsYou: Boolean(viewerUserId && row.follows_you),
      isCurrentUser: Boolean(viewerUserId && String(row.id) === viewerUserId),
    }))
  }

  async searchPlayers(query: string, limit: number, viewerUserId?: string): Promise<PlayerSearchItem[]> {
    viewerUserId = optionalUuid(viewerUserId)
    const needle = query.trim().replace(/^@+/, '').toLowerCase()
    if (!needle || needle.length > 14) return []
    const escaped = needle.replace(/[%_\\]/g, (ch) => `\\${ch}`)
    const res = await this.pool.query(
      `SELECT u.id, u.username, u.avatar_id, u.total_score, u.streak_current,
        COALESCE((SELECT COUNT(DISTINCT c.puzzle_id)::int FROM puzzle_completions c WHERE c.user_id = u.id AND c.stars > 0), 0) AS solved_count,
        EXISTS(SELECT 1 FROM user_follows f2 WHERE f2.follower_user_id = $3 AND f2.followed_user_id = u.id) AS is_following,
        EXISTS(SELECT 1 FROM user_follows f3 WHERE f3.follower_user_id = u.id AND f3.followed_user_id = $3) AS follows_you
       FROM users u
       WHERE LOWER(u.username) LIKE $1 ESCAPE '\\'
       ORDER BY CASE WHEN LOWER(u.username) LIKE $2 ESCAPE '\\' THEN 0 ELSE 1 END, u.total_score DESC, u.username ASC
       LIMIT $4`,
      [`%${escaped}%`, `${escaped}%`, viewerUserId ?? null, limit],
    )
    return res.rows.map((row) => ({
      username: String(row.username),
      avatarId: avatarOrPalm(row.avatar_id ? String(row.avatar_id) : 'crab'),
      totalScore: Number(row.total_score),
      streak: Number(row.streak_current),
      solvedCount: Number(row.solved_count),
      isFollowing: Boolean(viewerUserId && row.is_following),
      followsYou: Boolean(viewerUserId && row.follows_you),
      isCurrentUser: Boolean(viewerUserId && String(row.id) === viewerUserId),
    }))
  }

  async publicPlayerProfile(targetUsername: string, istDate: string, viewerUserId?: string): Promise<PublicPlayerProfile | null> {
    viewerUserId = optionalUuid(viewerUserId)
    const user = await this.findUserByUsername(targetUsername.replace(/^@+/, ''))
    if (!user) return null
    const [details, counts, isFollowing, followsYou, ranks, statsRes] = await Promise.all([
      this.getProfileDetails(user.id),
      this.followCounts(user.id),
      this.isFollowingId(viewerUserId, user.id),
      this.isFollowingId(user.id, viewerUserId),
      this.playerRanks(user.id, istDate),
      this.pool.query(
        `SELECT
          COALESCE((SELECT COUNT(DISTINCT puzzle_id)::int FROM puzzle_completions WHERE user_id = $1 AND stars > 0), 0) AS solved_count,
          EXISTS(SELECT 1 FROM puzzle_completions WHERE user_id = $1 AND mode = 'daily' AND ist_date = $2 AND ranked = TRUE AND score > 0) AS daily_completed`,
        [user.id, istDate],
      ),
    ])
    const solvedCount = Number(statsRes.rows[0]?.solved_count ?? 0)
    const dailyCompleted = Boolean(statsRes.rows[0]?.daily_completed)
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
          solvedCount,
          dailyRank: dailyCompleted ? ranks.dailyRank : null,
          allTimeRank: user.totalScore > 0 ? ranks.allTimeRank : null,
        },
      ],
    }
  }

  async reportUser(reporterUserId: string, reportedUserId: string, reason: ReportReason): Promise<void> {
    await this.pool.query(
      'INSERT INTO user_reports (id, reporter_user_id, reported_user_id, reason) VALUES ($1, $2, $3, $4)',
      [randomUUID(), reporterUserId, reportedUserId, reason],
    )
  }

  /**
   * Set-based leaderboard read: each aggregate is computed once with GROUP BY and joined,
   * instead of 7 correlated subqueries per user. Returns entries sorted exactly like the UI board.
   */
  private async loadSortedEntries(
    scope: LeaderboardScope,
    istDate: string,
    viewerId: string | undefined,
  ): Promise<LeaderboardEntry[]> {
    const weekStart = istWeekStart(istDate)
    const monthStart = istMonthStart(istDate)
    const isAllTimeLike = scope === 'alltime' || scope === 'all' || scope === 'following'
    const result = await this.pool.query(
      `WITH period AS (
         SELECT c.user_id, SUM(c.score) AS period_score
         FROM puzzle_completions c
         WHERE c.ranked = TRUE AND (
           ($2 = 'daily' AND c.mode = 'daily' AND c.ist_date = $1)
           OR ($2 = 'weekly' AND c.ist_date >= $3 AND c.ist_date <= $1)
           OR ($2 = 'monthly' AND c.ist_date >= $4 AND c.ist_date <= $1)
         )
         GROUP BY c.user_id
       ),
       solved AS (
         SELECT c.user_id, COUNT(DISTINCT c.puzzle_id)::int AS solved_count
         FROM puzzle_completions c
         WHERE c.stars > 0
         GROUP BY c.user_id
       ),
       today_daily AS (
         SELECT DISTINCT ON (c.user_id) c.user_id, c.stars, c.mistakes, c.completed_at
         FROM puzzle_completions c
         WHERE c.mode = 'daily' AND c.ist_date = $1 AND c.ranked = TRUE
         ORDER BY c.user_id, c.completed_at ASC
       ),
       cards AS (
         SELECT uc.owner_user_id,
           COUNT(*) FILTER (WHERE uc.rarity = 'holo')::int AS holo_count,
           COUNT(*) FILTER (WHERE uc.rarity = 'gold')::int AS gold_count
         FROM user_cards uc
         GROUP BY uc.owner_user_id
       )
       SELECT u.id, u.username, u.display_name, u.streak_current, u.total_score, u.avatar_id,
         COALESCE(period.period_score, 0) AS period_score,
         COALESCE(solved.solved_count, 0) AS solved_count,
         today_daily.stars AS daily_stars,
         today_daily.mistakes AS daily_mistakes,
         today_daily.completed_at AS daily_completed_at,
         COALESCE(cards.holo_count, 0) AS holo_count,
         COALESCE(cards.gold_count, 0) AS gold_count,
         (f.followed_user_id IS NOT NULL) AS is_following
       FROM users u
       LEFT JOIN period ON period.user_id = u.id
       LEFT JOIN solved ON solved.user_id = u.id
       LEFT JOIN today_daily ON today_daily.user_id = u.id
       LEFT JOIN cards ON cards.owner_user_id = u.id
       LEFT JOIN user_follows f ON f.follower_user_id = $5 AND f.followed_user_id = u.id
       WHERE ($2 <> 'following' OR u.id = $5 OR EXISTS(
         SELECT 1 FROM user_follows ff WHERE ff.follower_user_id = $5 AND ff.followed_user_id = u.id
       ))`,
      [istDate, scope, weekStart, monthStart, viewerId ?? null],
    )
    const entries: LeaderboardEntry[] = result.rows.map((row) => ({
      userId: String(row.id),
      username: String(row.username),
      displayName: String(row.display_name),
      score: isAllTimeLike ? Number(row.total_score) : Number(row.period_score),
      streak: Number(row.streak_current),
      solvedCount: Number(row.solved_count),
      stars: row.daily_stars == null ? null : Number(row.daily_stars),
      mistakes: row.daily_mistakes == null ? null : Number(row.daily_mistakes),
      completedAt: row.daily_completed_at ? new Date(row.daily_completed_at as string | Date).toISOString() : null,
      holoCount: Number(row.holo_count),
      goldCount: Number(row.gold_count),
      avatarId: avatarOrPalm(row.avatar_id ? String(row.avatar_id) : 'crab'),
      isFollowing: Boolean(viewerId && row.is_following),
    }))
    return entries.sort((a, b) => compareEntries(scope, a, b))
  }

  private async followedIdsOf(viewerId: string | undefined): Promise<Set<string>> {
    const ids = new Set<string>()
    if (!viewerId) return ids
    const res = await this.pool.query('SELECT followed_user_id FROM user_follows WHERE follower_user_id = $1', [viewerId])
    for (const row of res.rows) ids.add(String(row.followed_user_id))
    return ids
  }

  invalidateLeaderboardCache(): void {
    this.leaderboardCache.invalidate()
  }

  async leaderboard(scope: LeaderboardScope, istDate: string, currentUserId?: string, gameId: GameId = 'goa-connect') {
    currentUserId = optionalUuid(currentUserId)
    if (isCacheableScope(scope)) {
      const key = leaderboardCacheKey(gameId, scope, istDate)
      // Snapshot is viewer-independent; per-viewer follow flags are applied below.
      const snapshot = await this.leaderboardCache.getAsync(key, () => this.loadSortedEntries(scope, istDate, undefined), {
        scope,
        todayIST: istDate,
        gameId,
      })
      const followed = currentUserId ? await this.followedIdsOf(currentUserId) : new Set<string>()
      return payloadFromSnapshot(snapshot, currentUserId, (userId) => followed.has(userId))
    }

    if (!currentUserId) {
      return buildLeaderboardPayload(scope, istDate, [], currentUserId, gameId)
    }
    const countRes = await this.pool.query(
      'SELECT COUNT(*)::int AS count FROM user_follows WHERE follower_user_id = $1',
      [currentUserId],
    )
    if (Number(countRes.rows[0]?.count ?? 0) === 0) {
      return buildLeaderboardPayload(scope, istDate, [], currentUserId, gameId)
    }
    const sorted = await this.loadSortedEntries(scope, istDate, currentUserId)
    return buildLeaderboardPayload(scope, istDate, sorted, currentUserId, gameId)
  }

  async playerRanks(userId: string, istDate: string) {
    const daily = await this.leaderboard('daily', istDate, userId)
    const alltime = await this.leaderboard('alltime', istDate, userId)
    return {
      dailyRank: daily.currentUserRank?.rank ?? null,
      dailyTotal: daily.totalPlayers,
      allTimeRank: alltime.currentUserRank?.rank ?? null,
      allTimeTotal: alltime.totalPlayers,
    }
  }
}
