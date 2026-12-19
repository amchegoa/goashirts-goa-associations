let context: AudioContext | null = null
let unlocked = false

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!context) {
    const Ctor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    context = new Ctor()
  }
  return context
}

export async function unlockAudio(): Promise<void> {
  const ctx = getContext()
  if (!ctx) return
  if (ctx.state === 'suspended') {
    await ctx.resume()
  }
  unlocked = true
}

function tone(
  ctx: AudioContext,
  frequency: number,
  start: number,
  duration: number,
  type: OscillatorType,
  gainValue: number,
): void {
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
  if (muted || !unlocked) return
  const ctx = getContext()
  if (!ctx) return
  play(ctx)
}

export function playSelect(muted: boolean, selected: boolean): void {
  withAudio(muted, (ctx) => {
    const now = ctx.currentTime
    tone(ctx, selected ? 523.25 : 392.0, now, 0.09, 'triangle', 0.07)
    tone(ctx, selected ? 784.0 : 587.33, now + 0.03, 0.08, 'sine', 0.04)
  })
}

export function playSolve(muted: boolean): void {
  withAudio(muted, (ctx) => {
    const now = ctx.currentTime
    tone(ctx, 392.0, now, 0.16, 'triangle', 0.07)
    tone(ctx, 493.88, now + 0.08, 0.16, 'triangle', 0.07)
    tone(ctx, 587.33, now + 0.16, 0.22, 'sine', 0.08)
  })
}

export function playWrong(muted: boolean): void {
  withAudio(muted, (ctx) => {
    const now = ctx.currentTime
    tone(ctx, 140, now, 0.16, 'sine', 0.09)
    tone(ctx, 98, now + 0.04, 0.18, 'triangle', 0.05)
  })
}

export function playWin(muted: boolean): void {
  withAudio(muted, (ctx) => {
    const now = ctx.currentTime
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((note, index) => {
      tone(ctx, note, now + index * 0.09, 0.22, 'triangle', 0.07)
      tone(ctx, note * 2, now + index * 0.09, 0.16, 'sine', 0.025)
    })
  })
}

export function playHint(muted: boolean): void {
  withAudio(muted, (ctx) => {
    const now = ctx.currentTime
    tone(ctx, 659.25, now, 0.12, 'sine', 0.05)
    tone(ctx, 880.0, now + 0.08, 0.14, 'triangle', 0.04)
  })
}
