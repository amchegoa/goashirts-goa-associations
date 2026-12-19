import { isReservedUsername, isValidUsername, normalizeUsername } from './auth.ts'

export interface GoogleIdentity {
  sub: string
  email: string
  emailVerified: boolean
  name: string
}

export type GoogleVerifier = (credential: string) => Promise<GoogleIdentity>

export async function verifyGoogleIdToken(credential: string): Promise<GoogleIdentity> {
  const clientId = process.env.GOOGLE_CLIENT_ID
  if (!clientId) throw new Error('Google sign-in is not configured.')
  const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`)
  if (!response.ok) throw new Error('Google sign-in could not be verified.')
  const payload = (await response.json()) as {
    aud?: string
    email?: string
    email_verified?: string | boolean
    sub?: string
    name?: string
  }
  const emailVerified = payload.email_verified === true || payload.email_verified === 'true'
  if (payload.aud !== clientId || !emailVerified || !payload.sub || !payload.email) {
    throw new Error('Google sign-in could not be verified.')
  }
  return {
    sub: payload.sub,
    email: payload.email,
    emailVerified: true,
    name: payload.name || payload.email.split('@')[0] || 'player',
  }
}

export function suggestUsername(name: string, email: string, taken: (username: string) => boolean): string {
  const raw = `${name || ''} ${email.split('@')[0] || ''}`
  let base = normalizeUsername(raw).replace(/[^a-z0-9_]/g, '')
  if (base.length < 3) base = `${base}goa`.replace(/[^a-z0-9_]/g, '')
  if (base.length < 3) base = 'goa'
  base = base.slice(0, 20)
  let candidate = base
  let n = 0
  while (!isValidUsername(candidate) || isReservedUsername(candidate) || taken(candidate)) {
    n += 1
    const suffix = String(n)
    candidate = `${base.slice(0, Math.max(1, 20 - suffix.length))}${suffix}`
    if (n > 9999) {
      candidate = `goa${Date.now().toString().slice(-8)}`.slice(0, 20)
      break
    }
  }
  return candidate
}
