const WINDOW_MS = 15 * 60 * 1000
const MAX_SIGNUPS = 15
const MAX_KEYS = 20_000

export const SIGNUP_RATE_LIMIT_MESSAGE =
  'Too many sign-ups from this network. Please wait a few minutes and try again.'

/**
 * Gentle per-IP sign-up limit: 15 sign-up attempts per IP per 15 minutes.
 * Generous for friends/family on shared Wi-Fi, strict enough to stop bot spam. Resets on restart.
 */
export class SignupLimiter {
  private hits = new Map<string, { count: number; until: number }>()

  allow(ip: string | undefined, now = Date.now()): boolean {
    const key = ip || 'unknown'
    const entry = this.hits.get(key)
    if (!entry || entry.until <= now) {
      this.hits.delete(key)
      if (this.hits.size >= MAX_KEYS) this.prune(now)
      this.hits.set(key, { count: 1, until: now + WINDOW_MS })
      return true
    }
    if (entry.count >= MAX_SIGNUPS) return false
    entry.count += 1
    return true
  }

  private prune(now: number): void {
    for (const [key, entry] of this.hits) {
      if (entry.until <= now) this.hits.delete(key)
    }
    if (this.hits.size >= MAX_KEYS) {
      const oldest = this.hits.keys().next().value
      if (oldest !== undefined) this.hits.delete(oldest)
    }
  }
}
