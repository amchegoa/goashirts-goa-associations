import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

const SESSION_FALLBACK = 'goashirts-dev-session-secret'

export function sessionSecret(): string {
  return process.env.SESSION_SECRET || SESSION_FALLBACK
}

export function hashPassword(password: string, salt = randomBytes(16).toString('hex')): string {
  const hash = scryptSync(password, salt, 32).toString('hex')
  return `${salt}:${hash}`
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const next = scryptSync(password, salt, 32)
  const prev = Buffer.from(hash, 'hex')
  return prev.length === next.length && timingSafeEqual(prev, next)
}

export function signSession(userId: string): string {
  const sig = createHmac('sha256', sessionSecret()).update(userId).digest('hex')
  return `${userId}.${sig}`
}

export function readSession(token: string | undefined): string | null {
  if (!token) return null
  const [userId, sig] = token.split('.')
  if (!userId || !sig) return null
  const expected = createHmac('sha256', sessionSecret()).update(userId).digest('hex')
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  return userId
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase().replace(/^@/, '')
}

export function isValidUsername(username: string): boolean {
  return /^[a-z0-9_]{3,14}$/.test(username)
}

export const RESERVED_USERNAMES = [
  'crab',
  'patrao',
  'shades',
  'parrot',
  'turtle',
  'sun',
  'fish',
  'beats',
  'bot',
  'cat',
  'starfish',
  'coco',
  'goashirts',
  'goagrid',
  'goa',
  'goan',
  'goemkar',
  'goenkar',
  'govekar',
  'goykar',
  'amcho',
  'susegad',
  'tavnas',
  'malkiryad',
  'bhatkar',
  'bebdo',
  'piso',
  'chakram',
  'gandel',
  'hawko',
  'shamlador',
  'pepet',
  'tamtamit',
  'kestav',
  'makdin',
  'kansular',
  'avois',
  'azneri',
  'chokopser',
  'chingum',
  'folga',
  'nuste',
  'mankurad',
  'biskut',
  'modak',
  'mog',
  'moga',
  'uzzo',
  'udak',
  'divod',
  'vajoi',
  'falya',
  'obrigado',
  'shivrak',
  'dimaag',
  'degen',
  'valor',
  'chau',
  'mhoye',
  'sagle',
  'consperency',
  'conspirancy',
] as const

export const RESERVED_USERNAME_OWNER_EMAIL = 'goashirts@gmail.com'
export const USERNAME_RESERVED = 'That username is reserved — please pick another!'

export function isReservedUsername(username: string): boolean {
  return (RESERVED_USERNAMES as readonly string[]).includes(normalizeUsername(username))
}

export function canClaimUsername(username: string, email: string): boolean {
  if (!isReservedUsername(username)) return true
  return normalizeEmail(email) === RESERVED_USERNAME_OWNER_EMAIL
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}
