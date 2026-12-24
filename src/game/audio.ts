let context: AudioContext | null = null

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

export function unlockAudio(): void {
  const ctx = getContext()
  if (!ctx) return
  if (ctx.state === 'suspended') void ctx.resume()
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
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(start)
  osc.stop(start + duration + 0.02)
}

function withAudio(muted: boolean, play: (ctx: AudioContext) => void): void {
  if (muted) return
  unlockAudio()
  const ctx = getContext()
  if (!ctx) return
  play(ctx)
}

export function playSelect(muted: boolean, selected: boolean): void {
  withAudio(muted, (ctx) => {
    const now = ctx.currentTime
    pluck(ctx, selected ? 392 : 330, now, 0.08, 0.08, 'triangle')
    pluck(ctx, selected ? 523.25 : 392, now + 0.02, 0.07, 0.04, 'sine')
  })
}

export function playSolve(muted: boolean, group = 1): void {
  withAudio(muted, (ctx) => {
    const now = ctx.currentTime
    const lift = 1 + (Math.min(Math.max(group, 1), 3) - 1) * 0.07
    const notes = [392, 493.88, 587.33, 739.99].map((note) => note * lift)
    notes.forEach((note, index) => {
      pluck(ctx, note, now + index * 0.055, 0.2, 0.09, 'triangle')
      pluck(ctx, note * 2, now + index * 0.055, 0.12, 0.03, 'sine')
    })
    if (group >= 4) playWinChord(ctx, now + 0.08)
  })
}

function playWinChord(ctx: AudioContext, start: number): void {
  ;[523.25, 659.25, 783.99, 1046.5].forEach((note, index) => {
    pluck(ctx, note, start + index * 0.04, 0.42, 0.08, 'triangle')
    pluck(ctx, note * 2, start + index * 0.04, 0.28, 0.03, 'sine')
  })
}

// Wrong guess: a short, firm descending "buzz-dunk" (low square + falling tone).
// Clearly different from the light tile-tap plucks and the rising solve chimes.
export function playWrong(muted: boolean): void {
  withAudio(muted, (ctx) => {
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    osc.type = 'square'
    osc.frequency.setValueAtTime(233.08, now)
    osc.frequency.exponentialRampToValueAtTime(146.83, now + 0.1)
    osc.frequency.setValueAtTime(155.56, now + 0.12)
    osc.frequency.exponentialRampToValueAtTime(98, now + 0.3)
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(1400, now)
    filter.frequency.exponentialRampToValueAtTime(500, now + 0.3)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.1)
    gain.gain.setValueAtTime(0.06, now + 0.12)
    gain.gain.exponentialRampToValueAtTime(0.1, now + 0.13)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32)
    osc.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.34)
    // Soft low body so it reads on small phone speakers.
    pluck(ctx, 116.54, now, 0.14, 0.09, 'triangle')
    pluck(ctx, 82.41, now + 0.12, 0.2, 0.09, 'triangle')
  })
}

// "One away!" near miss: two quick rising mid tones a semitone apart (close, but not resolved),
// distinct from both the mistake buzz and the four-note solve chime.
export function playOneAway(muted: boolean): void {
  withAudio(muted, (ctx) => {
    const now = ctx.currentTime
    pluck(ctx, 587.33, now, 0.11, 0.1, 'triangle')
    pluck(ctx, 1174.66, now, 0.07, 0.025, 'sine')
    pluck(ctx, 622.25, now + 0.12, 0.2, 0.11, 'triangle')
    pluck(ctx, 1244.5, now + 0.12, 0.12, 0.03, 'sine')
  })
}

export function playWin(muted: boolean): void {
  withAudio(muted, (ctx) => {
    playWinChord(ctx, ctx.currentTime)
  })
}

export function playHint(muted: boolean): void {
  withAudio(muted, (ctx) => {
    pluck(ctx, 659.25, ctx.currentTime, 0.12, 0.06, 'sine')
  })
}

export function playCardReveal(muted: boolean, rarity: 'common' | 'holo' | 'gold'): void {
  withAudio(muted, (ctx) => {
    const now = ctx.currentTime
    const notes = rarity === 'gold' ? [523.25, 659.25, 783.99, 1046.5] : rarity === 'holo' ? [587.33, 739.99, 880] : [440, 554.37]
    notes.forEach((note, index) => {
      pluck(ctx, note, now + index * 0.08, 0.28, 0.06, 'sine')
      pluck(ctx, note * 2, now + index * 0.08, 0.18, 0.025, 'triangle')
    })
  })
}
