import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { CARD_CATALOG, findCardByCode, formatSerial, getCardByCode } from '../src/game/cards.ts'
import { STARTING_HINTS } from '../src/game/types.ts'
import { cardRarityForWin, completionScore, earnedGoldCodes, nextStreak, puzzleCardFor, starsFor } from './logic.ts'
import type { CompleteInput, LeaderboardRow, MintedCardView, PublicProfile, UserRecord } from './types.ts'

const { Pool } = pg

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
  const needsSsl = !local || /neon\.tech|sslmode=require/i.test(url) || process.env.PGSSL === 'true'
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
  }
}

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

export class PgStore {
  pool: pg.Pool

  constructor(pool: pg.Pool) {
    this.pool = pool
  }

  catalog() {
    return CARD_CATALOG
  }

  async findUserByEmail(email: string) {
    const result = await this.pool.query('SELECT * FROM users WHERE email = $1', [email])
    return result.rows[0] ? mapUser(result.rows[0]) : null
  }

  async findUserByUsername(username: string) {
    const result = await this.pool.query('SELECT * FROM users WHERE username = $1', [username])
    return result.rows[0] ? mapUser(result.rows[0]) : null
  }

  async getUser(id: string) {
    const result = await this.pool.query('SELECT * FROM users WHERE id = $1', [id])
    return result.rows[0] ? mapUser(result.rows[0]) : null
  }

  async createUser(input: { email: string; username: string; displayName: string; passwordHash: string }) {
    const id = randomUUID()
    const result = await this.pool.query(
      `INSERT INTO users (id, email, username, display_name, password_hash, hints_balance)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [id, input.email, input.username, input.displayName, input.passwordHash, STARTING_HINTS],
    )
    return mapUser(result.rows[0])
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
      await client.query(
        `INSERT INTO puzzle_completions (id, user_id, puzzle_id, mode, ist_date, score, mistakes, stars)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [randomUUID(), userId, input.puzzleId, input.mode, input.istDate, score, input.mistakes, starsFor(input.won, input.mistakes)],
      )

      const hintsBalance =
        Math.max(0, user.hintsBalance - input.hintsUsed) + (input.won && input.mistakes === 0 ? 1 : 0)
      const lastDailyDate = input.mode === 'daily' ? input.istDate : user.lastDailyDate
      const streakCurrent = input.mode === 'daily' ? streak : user.streakCurrent
      const streakBest = Math.max(user.streakBest, streakCurrent)
      const updated = await client.query(
        `UPDATE users SET total_score = total_score + $2, hints_balance = $3, streak_current = $4,
         streak_best = $5, last_daily_date = $6 WHERE id = $1 RETURNING *`,
        [userId, score, hintsBalance, streakCurrent, streakBest, lastDailyDate],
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
      return {
        profile: publicProfile(mapUser(updated.rows[0])),
        minted: mintedRows.map((row) => this.toView(row)),
        duplicate: false,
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

  async cardsFor(userId: string) {
    const result = await this.pool.query('SELECT * FROM user_cards WHERE owner_user_id = $1 ORDER BY serial_number', [userId])
    return result.rows.map((row) => this.toView(row))
  }

  async transfersFor(userCardId: string) {
    const result = await this.pool.query('SELECT * FROM card_transfers WHERE user_card_id = $1', [userCardId])
    return result.rows
  }

  async leaderboard(scope: 'daily' | 'alltime', istDate: string, currentUserId?: string) {
    const result = await this.pool.query(
      `SELECT u.id, u.username, u.display_name, u.streak_current, u.total_score,
        COALESCE((
          SELECT SUM(c.score) FROM puzzle_completions c
          WHERE c.user_id = u.id AND c.mode = 'daily' AND c.ist_date = $1
        ), 0) AS daily_score,
        COALESCE((
          SELECT COUNT(*) FROM user_cards uc
          WHERE uc.owner_user_id = u.id AND uc.rarity = 'holo'
        ), 0) AS holo_count,
        COALESCE((
          SELECT COUNT(*) FROM user_cards uc
          WHERE uc.owner_user_id = u.id AND uc.rarity = 'gold'
        ), 0) AS gold_count
       FROM users u
       ORDER BY CASE WHEN $2 = 'daily' THEN COALESCE((
          SELECT SUM(c.score) FROM puzzle_completions c
          WHERE c.user_id = u.id AND c.mode = 'daily' AND c.ist_date = $1
        ), 0) ELSE u.total_score END DESC, u.username ASC`,
      [istDate, scope],
    )
    const rows = result.rows.map((row, index) => ({
      rank: index + 1,
      username: String(row.username),
      displayName: String(row.display_name),
      score: scope === 'daily' ? Number(row.daily_score) : Number(row.total_score),
      streak: Number(row.streak_current),
      holoCount: Number(row.holo_count),
      goldCount: Number(row.gold_count),
      userId: String(row.id),
    }))
    const ranked: LeaderboardRow[] = rows.slice(0, 50).map(({ userId: _userId, ...row }) => row)
    const meIndex = currentUserId ? rows.findIndex((row) => row.userId === currentUserId) : -1
    return {
      scope,
      rows: ranked,
      me: meIndex >= 0 ? { rank: meIndex + 1, score: rows[meIndex].score } : null,
    }
  }
}
