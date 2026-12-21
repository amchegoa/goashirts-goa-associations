const WINDOW_MS = 15 * 60 * 1000
const MAX_FAILURES = 10
const MAX_KEYS = 10_000

/** Counts wrong passwords per visitor address + email, so nobody can lock another player out. Resets on restart. */
export class LoginLimiter {
  private failures = new Map<string, { count: number; until: number }>()

  private key(ip: string | undefined, email: string): string {
    return `${ip || 'unknown'}|${email.slice(0, 320)}`
  }

  isBlocked(ip: string | undefined, email: string, now = Date.now()): boolean {
    const entry = this.failures.get(this.key(ip, email))
    return Boolean(entry && entry.until > now && entry.count >= MAX_FAILURES)
  }

  fail(ip: string | undefined, email: string, now = Date.now()): void {
    const key = this.key(ip, email)
    const entry = this.failures.get(key)
    if (entry && entry.until > now) {
      entry.count += 1
      return
    }
    this.failures.delete(key)
    if (this.failures.size >= MAX_KEYS) {
      const oldest = this.failures.keys().next().value
      if (oldest !== undefined) this.failures.delete(oldest)
    }
    this.failures.set(key, { count: 1, until: now + WINDOW_MS })
  }

  clear(ip: string | undefined, email: string): void {
    this.failures.delete(this.key(ip, email))
  }
}
