export const POP_MS = 140
export const POP_STAGGER_MS = 30
export const GLIDE_MS = 380
export const GLIDE_STAGGER_MS = 25
export const BANNER_MERGE_MS = 200
export const FINAL_WAVE_MS = 150

export function solveLandingOrder(remaining: string[], selected: string[]): string[] {
  const chosen = new Set(selected)
  return remaining.filter((word) => chosen.has(word))
}

export function reorderForSolve(remaining: string[], selected: string[]): string[] {
  if (remaining.length <= 4) return solveLandingOrder(remaining, selected)
  const chosen = new Set(selected)
  const landing = solveLandingOrder(remaining, selected)
  const next = [...remaining]
  const vacatedOutside = remaining
    .map((word, index) => ({ word, index }))
    .filter(({ word, index }) => index >= 4 && chosen.has(word))
    .map(({ index }) => index)
  const displaced = remaining.slice(0, 4).filter((word) => !chosen.has(word))

  for (let index = 0; index < 4; index += 1) next[index] = landing[index]
  displaced.forEach((word, index) => {
    next[vacatedOutside[index]] = word
  })
  return next
}

export function remainingAfterSolve(remaining: string[], selected: string[]): string[] {
  const chosen = new Set(selected)
  return remaining.filter((word) => !chosen.has(word))
}

export function glideWindowMs(reducedMotion: boolean): number {
  if (reducedMotion) return 0
  return GLIDE_MS + GLIDE_STAGGER_MS * 3
}
