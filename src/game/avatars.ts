export const AVATAR_IDS = [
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
] as const

export type AvatarId = (typeof AVATAR_IDS)[number]

export const DEFAULT_AVATAR_ID: AvatarId = 'crab'

export const AVATAR_CACHE_VERSION = '2'

export const LEGACY_AVATAR_MAP: Record<string, AvatarId> = {
  palm: 'patrao',
  waves: 'shades',
  shell: 'starfish',
  guitar: 'beats',
  scooter: 'bot',
  azulejo: 'cat',
  chilli: 'coco',
  arch: 'turtle',
  coconut: 'coco',
  boat: 'fish',
  lighthouse: 'crab',
  surfer: 'shades',
  frangipani: 'starfish',
  musician: 'beats',
  artist: 'cat',
  chef: 'coco',
  skater: 'sun',
  avo: 'turtle',
  traveller: 'fish',
}

export interface AvatarDef {
  id: AvatarId
  label: string
  src: string
}

const LABELS: Record<AvatarId, string> = {
  crab: 'Crab',
  patrao: 'Patrao',
  shades: 'Shades',
  parrot: 'Parrot',
  turtle: 'Turtle',
  sun: 'Sun',
  fish: 'Fish',
  beats: 'Beats',
  bot: 'Bot',
  cat: 'Cat',
  starfish: 'Starfish',
  coco: 'Coco',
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
  return `/avatars/${resolveAvatarId(id)}.png?v=${AVATAR_CACHE_VERSION}`
}
