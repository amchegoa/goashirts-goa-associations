// Profile curation data shared by the client and the server.
// Bio and featured cards are stored on the player's account (server), so the
// profile can later be shown to other players.

export const BIO_MAX = 80
export const FEATURED_CARDS_MAX = 3

/** Showcase slots a profile can hold. Add new kinds here (badges, titles, frames) without changing storage shape. */
export interface ProfileShowcase {
  featuredCards: string[]
}

export interface ProfileDetails {
  bio: string
  showcase: ProfileShowcase
}

export const EMPTY_PROFILE_DETAILS: ProfileDetails = { bio: '', showcase: { featuredCards: [] } }

const CARD_CODE = /^GS-[A-Z0-9-]{1,24}$/

/** Collapses whitespace, drops control and invisible characters, trims. Does not enforce length. */
export function cleanBio(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const LINK_LIKE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|in|net|org|io|co|me|app|xyz|link)\b|@[a-z0-9-]+\.[a-z]{2,})/i

export function validateBio(value: unknown): { ok: true; bio: string } | { ok: false; error: string } {
  if (value === undefined || value === null) return { ok: true, bio: '' }
  if (typeof value !== 'string') return { ok: false, error: 'Your bio must be text.' }
  const bio = cleanBio(value)
  if ([...bio].length > BIO_MAX) return { ok: false, error: `Keep your bio to ${BIO_MAX} characters.` }
  if (LINK_LIKE.test(bio)) return { ok: false, error: 'Links and email addresses aren\'t allowed in bios.' }
  return { ok: true, bio }
}

export function validateFeaturedCards(
  value: unknown,
): { ok: true; featuredCards: string[] } | { ok: false; error: string } {
  if (value === undefined || value === null) return { ok: true, featuredCards: [] }
  if (!Array.isArray(value)) return { ok: false, error: 'Featured cards must be a list.' }
  const codes: string[] = []
  for (const item of value) {
    if (typeof item !== 'string' || !CARD_CODE.test(item)) return { ok: false, error: 'Pick cards from your collection.' }
    if (!codes.includes(item)) codes.push(item)
  }
  if (codes.length > FEATURED_CARDS_MAX) {
    return { ok: false, error: `You can feature up to ${FEATURED_CARDS_MAX} cards.` }
  }
  return { ok: true, featuredCards: codes }
}
