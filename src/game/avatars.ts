export const AVATAR_IDS = [
  'patrao',
  'surfer',
  'frangipani',
  'musician',
  'scooter',
  'artist',
  'chef',
  'skater',
  'avo',
  'parrot',
  'traveller',
  'crab',
] as const

export type AvatarId = (typeof AVATAR_IDS)[number]

export const DEFAULT_AVATAR_ID: AvatarId = 'patrao'

export const LEGACY_AVATAR_MAP: Record<string, AvatarId> = {
  palm: 'patrao',
  waves: 'surfer',
  shell: 'frangipani',
  guitar: 'musician',
  scooter: 'scooter',
  azulejo: 'artist',
  chilli: 'chef',
  sun: 'skater',
  arch: 'avo',
  coconut: 'parrot',
  boat: 'traveller',
  lighthouse: 'crab',
}

export interface AvatarDef {
  id: AvatarId
  label: string
  src: string
}

const LABELS: Record<AvatarId, string> = {
  patrao: 'Patrao',
  surfer: 'Surfer',
  frangipani: 'Frangipani',
  musician: 'Musician',
  scooter: 'Scooter',
  artist: 'Artist',
  chef: 'Chef',
  skater: 'Skater',
  avo: 'Avo',
  parrot: 'Parrot',
  traveller: 'Traveller',
  crab: 'Crab',
}

export const AVATARS: AvatarDef[] = AVATAR_IDS.map((id) => ({
  id,
  label: LABELS[id],
  src: avatarSrc(id),
}))

export function isAvatarId(value: string): value is AvatarId {
  return (AVATAR_IDS as readonly string[]).includes(value)
}

export function resolveAvatarId(value: string | null | undefined): AvatarId {
  const raw = String(value ?? '').trim().toLowerCase()
  if (isAvatarId(raw)) return raw
  return LEGACY_AVATAR_MAP[raw] ?? DEFAULT_AVATAR_ID
}

export function isKnownAvatarId(value: string): boolean {
  const raw = value.trim().toLowerCase()
  return isAvatarId(raw) || raw in LEGACY_AVATAR_MAP
}

export function getAvatar(id: string | null | undefined): AvatarDef {
  const resolved = resolveAvatarId(id)
  return AVATARS.find((avatar) => avatar.id === resolved) ?? AVATARS[0]
}

export function avatarSrc(id: string | null | undefined): string {
  return `/avatars/${resolveAvatarId(id)}.png`
}
