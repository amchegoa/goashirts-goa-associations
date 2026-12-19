export const AVATAR_IDS = [
  'palm',
  'scooter',
  'boat',
  'azulejo',
  'coconut',
  'guitar',
  'lighthouse',
  'shell',
  'chilli',
  'sun',
  'waves',
  'arch',
] as const

export type AvatarId = (typeof AVATAR_IDS)[number]

export interface AvatarDef {
  id: AvatarId
  label: string
  disc: string
  ink: string
  svg: string
}

const ICONS: Record<AvatarId, { label: string; disc: string; ink: string; paths: string }> = {
  palm: {
    label: 'Sunset Palm',
    disc: '#f59e0b',
    ink: '#fff7ed',
    paths: '<path d="M32 50V28"/><path d="M32 30c-8-8-16-6-20 0 8 0 14 3 20 8 6-6 13-9 20-8-5-6-13-8-20 0z"/><path d="M18 52c8-4 20-4 28 0"/>',
  },
  scooter: {
    label: 'Goan Scooter',
    disc: '#0f766e',
    ink: '#ecfeff',
    paths: '<circle cx="20" cy="42" r="6"/><circle cx="44" cy="42" r="6"/><path d="M20 42h10l6-12h8"/><path d="M36 30h8l4 12"/><path d="M28 30h-6"/>',
  },
  boat: {
    label: 'Fishing Boat',
    disc: '#1d4ed8',
    ink: '#eff6ff',
    paths: '<path d="M14 38h36l-6 10H20z"/><path d="M32 38V18"/><path d="M32 20l14 10H32"/>',
  },
  azulejo: {
    label: 'Blue Tile',
    disc: '#1e3a8a',
    ink: '#dbeafe',
    paths: '<rect x="18" y="18" width="28" height="28" rx="4"/><path d="M32 18v28M18 32h28"/><circle cx="32" cy="32" r="5"/>',
  },
  coconut: {
    label: 'Tender Coconut',
    disc: '#3f6212',
    ink: '#f7fee7',
    paths: '<ellipse cx="32" cy="34" rx="12" ry="14"/><path d="M26 24c2-6 10-6 12 0"/><path d="M28 32h8"/>',
  },
  guitar: {
    label: 'Beach Guitar',
    disc: '#b45309',
    ink: '#fffbeb',
    paths: '<ellipse cx="28" cy="40" rx="10" ry="8"/><path d="M36 34l12-16"/><path d="M46 16l4 4"/><circle cx="28" cy="40" r="2.5"/>',
  },
  lighthouse: {
    label: 'Aguada Lighthouse',
    disc: '#334155',
    ink: '#f8fafc',
    paths: '<path d="M26 50V28h12v22"/><path d="M24 28h16l-3-8H27z"/><path d="M32 16v-4"/><path d="M22 50h20"/><path d="M28 36h8"/>',
  },
  shell: {
    label: 'Seashell',
    disc: '#be185d',
    ink: '#fdf2f8',
    paths: '<path d="M32 48c-12 0-16-10-16-18 8 2 12 8 16 18 4-10 8-16 16-18 0 8-4 18-16 18z"/><path d="M32 48V28"/><path d="M24 34c3 4 5 8 8 14"/><path d="M40 34c-3 4-5 8-8 14"/>',
  },
  chilli: {
    label: 'Goan Chilli',
    disc: '#b91c1c',
    ink: '#fef2f2',
    paths: '<path d="M24 22c2 2 4 2 6 0"/><path d="M30 22c8 2 14 12 10 22-8 2-16-6-16-16 0-4 2-6 6-6z"/>',
  },
  sun: {
    label: 'Golden Sun',
    disc: '#ca8a04',
    ink: '#fffbeb',
    paths: '<circle cx="32" cy="32" r="8"/><path d="M32 14v6M32 44v6M14 32h6M44 32h6M19 19l4 4M41 41l4 4M19 45l4-4M41 23l4-4"/>',
  },
  waves: {
    label: 'Arabian Waves',
    disc: '#0369a1',
    ink: '#e0f2fe',
    paths: '<path d="M14 28c6-6 10-6 16 0s10 6 16 0 10-6 16 0"/><path d="M14 38c6-6 10-6 16 0s10 6 16 0 10-6 16 0"/><path d="M14 48c6-6 10-6 16 0s10 6 16 0 10-6 16 0"/>',
  },
  arch: {
    label: 'Portuguese Arch',
    disc: '#9a3412',
    ink: '#fff7ed',
    paths: '<path d="M18 50V30c0-10 6-16 14-16s14 6 14 16v20"/><path d="M24 50V32c0-6 3-10 8-10s8 4 8 10v18"/>',
  },
}

export const AVATARS: AvatarDef[] = AVATAR_IDS.map((id) => {
  const item = ICONS[id]
  return {
    id,
    label: item.label,
    disc: item.disc,
    ink: item.ink,
    svg: avatarSvg(id),
  }
})

export function isAvatarId(value: string): value is AvatarId {
  return (AVATAR_IDS as readonly string[]).includes(value)
}

export function getAvatar(id: string | null | undefined): AvatarDef {
  return AVATARS.find((avatar) => avatar.id === id) ?? AVATARS[0]
}

export function avatarSvg(id: string | null | undefined): string {
  const avatar = ICONS[isAvatarId(String(id)) ? (id as AvatarId) : 'palm']
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="${avatar.disc}"/><g fill="none" stroke="${avatar.ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${avatar.paths}</g></svg>`
}
