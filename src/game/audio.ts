let context: AudioContext | null = null
let unlocked = false

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!context) {
    const Ctor =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    context = new Ctor()
  }
  return context
}

export async function unlockAudio(): Promise<void> {
  const ctx = getContext()
  if (!ctx) return
  if (ctx.state === 'suspended') await ctx.resume()
  unlocked = true
}

const BGM_SRC = '/audio/goa-grid-bgm.mp3'
const BGM_VOLUME = 0.22
let bgm: HTMLAudioElement | null = null
let bgmMissing = false
let bgmProbe: Promise<boolean> | null = null

function isPlayableAudio(response: Response): boolean {
  const type = (response.headers.get('content-type') || '').toLowerCase()
  return response.ok && (type.startsWith('audio/') || type.includes('mpeg') || type.includes('mp3'))
}

async function bgmAvailable(): Promise<boolean> {
  if (typeof window === 'undefined' || bgmMissing) return false
  if (!bgmProbe) {
    bgmProbe = fetch(BGM_SRC, { cache: 'no-store' })
      .then((response) => {
        if (!isPlayableAudio(response)) {
          bgmMissing = true
          return false
        }
        return true
      })
      .catch(() => {
        bgmMissing = true
        return false
      })
  }
  return bgmProbe
}

function getBgm(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || bgmMissing) return null
  if (!bgm) {
    bgm = new Audio()
    bgm.loop = true
    bgm.preload = 'none'
    bgm.volume = BGM_VOLUME
    bgm.addEventListener('error', () => {
      bgmMissing = true
      bgm = null
    })
  }
  return bgm
}

export async function syncBackgroundMusic(enabled: boolean): Promise<void> {
  if (!enabled) {
    bgm?.pause()
    return
  }
  try {
    if (!(await bgmAvailable())) return
    const audio = getBgm()
    if (!audio) return
    audio.volume = BGM_VOLUME
    if (!audio.src) audio.src = BGM_SRC
    await audio.play()
  } catch {
    // Missing file or autoplay block: stay silent.
  }
}

function pluck(ctx: AudioContext, frequency: number, start: number, duration: number, gainValue: number, type: OscillatorType = 'triangle') {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(frequency, start)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(start)
  osc.stop(start + duration + 0.02)
}

function withAudio(muted: boolean, play: (ctx: AudioContext) => void): void {
  if (muted || !unlocked) return
  const ctx = getContext()
  if (!ctx) return
  play(ctx)
}

export function playSelect(muted: boolean, selected: boolean): void {
  withAudio(muted, (ctx) => {
    const now = ctx.currentTime
    pluck(ctx, selected ? 392 : 330, now, 0.08, 0.07, 'triangle')
    pluck(ctx, selected ? 523.25 : 392, now + 0.02, 0.07, 0.03, 'sine')
  })
}

export function playSolve(muted: boolean): void {
  withAudio(muted, (ctx) => {
    const now = ctx.currentTime
    ;[329.63, 392.0, 493.88, 587.33].forEach((note, index) => {
      pluck(ctx, note, now + index * 0.07, 0.22, 0.06, 'triangle')
    })
  })
}

export function playWrong(muted: boolean): void {
  withAudio(muted, (ctx) => {
    const now = ctx.currentTime
    pluck(ctx, 146.83, now, 0.16, 0.08, 'sine')
    pluck(ctx, 110, now + 0.04, 0.18, 0.05, 'triangle')
  })
}

export function playWin(muted: boolean): void {
  withAudio(muted, (ctx) => {
    const now = ctx.currentTime
    ;[392, 493.88, 587.33, 783.99].forEach((note, index) => {
      pluck(ctx, note, now + index * 0.09, 0.24, 0.06, 'triangle')
    })
  })
}

export function playHint(muted: boolean): void {
  withAudio(muted, (ctx) => {
    pluck(ctx, 659.25, ctx.currentTime, 0.12, 0.05, 'sine')
  })
}

export function playCardReveal(muted: boolean, rarity: 'common' | 'holo' | 'gold'): void {
  withAudio(muted, (ctx) => {
    const now = ctx.currentTime
    const notes = rarity === 'gold' ? [523.25, 659.25, 783.99, 1046.5] : rarity === 'holo' ? [587.33, 739.99, 880] : [440, 554.37]
    notes.forEach((note, index) => {
      pluck(ctx, note, now + index * 0.08, 0.28, 0.05, 'sine')
      pluck(ctx, note * 2, now + index * 0.08, 0.18, 0.02, 'triangle')
    })
  })
}
