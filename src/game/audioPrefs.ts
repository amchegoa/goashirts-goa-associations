const MUSIC_KEY = 'goashirts_music_enabled'
const SFX_KEY = 'goashirts_sfx_enabled'
const AVATAR_PICKED_PREFIX = 'goashirts_avatar_picked_'

function readFlag(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key)
    if (raw == null) return fallback
    return raw === '1'
  } catch {
    return fallback
  }
}

function writeFlag(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? '1' : '0')
  } catch {
    // Ignore private-mode storage failures.
  }
}

export function loadMusicEnabled(): boolean {
  return readFlag(MUSIC_KEY, true)
}

export function saveMusicEnabled(enabled: boolean): void {
  writeFlag(MUSIC_KEY, enabled)
}

export function loadSfxEnabled(fallbackMuted: boolean): boolean {
  return readFlag(SFX_KEY, !fallbackMuted)
}

export function saveSfxEnabled(enabled: boolean): void {
  writeFlag(SFX_KEY, enabled)
}

export function hasPickedAvatar(userId: string): boolean {
  try {
    return localStorage.getItem(`${AVATAR_PICKED_PREFIX}${userId}`) === '1'
  } catch {
    return false
  }
}

export function markAvatarPicked(userId: string): void {
  try {
    localStorage.setItem(`${AVATAR_PICKED_PREFIX}${userId}`, '1')
  } catch {
    // Ignore private-mode storage failures.
  }
}
