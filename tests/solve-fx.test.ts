import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { playSolve, unlockAudio } from '../src/game/audio'
import { createGame, submitGuess, toggleSelect } from '../src/game/engine'
import { getPuzzleById } from '../src/game/puzzles'
import { GLIDE_MS, GLIDE_STAGGER_MS, glideWindowMs, remainingAfterSolve, reorderForSolve, solveLandingOrder } from '../src/game/solveFx'
class FakeAudioContext {
  state: AudioContextState = 'suspended'
  currentTime = 0
  destination = {}
  resumeCalls = 0
  started = 0

  resume() {
    this.resumeCalls += 1
    this.state = 'running'
    return Promise.resolve()
  }

  createOscillator() {
    return {
      type: 'triangle',
      frequency: { setValueAtTime() {} },
      connect() {},
      start: () => {
        this.started += 1
      },
      stop() {},
    }
  }

  createGain() {
    return {
      gain: {
        setValueAtTime() {},
        exponentialRampToValueAtTime() {},
      },
      connect() {},
    }
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('solve swoop phase', () => {
  it('glides the solved tiles into the top row and moves displaced tiles into the vacated slots', () => {
    const puzzle = getPuzzleById(1)
    let game = createGame(puzzle, 'swoop')
    const chosen = [...puzzle.categories[0].words]
    for (const word of chosen) game = toggleSelect(game, word)
    const landing = solveLandingOrder(game.remaining, chosen)
    const reordered = reorderForSolve(game.remaining, chosen)
    const solved = submitGuess(puzzle, game)

    expect(reordered.slice(0, 4)).toEqual(landing)
    expect(new Set(reordered)).toEqual(new Set(game.remaining))
    expect(reordered).toHaveLength(16)
    for (const word of game.remaining.slice(4)) {
      if (!chosen.includes(word)) expect(reordered).toContain(word)
    }
    game.remaining.forEach((word, index) => {
      if (index >= 4 && !chosen.includes(word)) {
        expect(reordered[index]).toBe(word)
      }
    })
    expect(solved.remaining).toHaveLength(12)
    expect(solved.solved).toHaveLength(1)
  })

  it('parks solved tiles in the top row and slides displaced tiles into the vacated slots', () => {
    const remaining = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P']
    const selected = ['B', 'F', 'G', 'K']
    expect(solveLandingOrder(remaining, selected)).toEqual(['B', 'F', 'G', 'K'])
    expect(reorderForSolve(remaining, selected)).toEqual([
      'B', 'F', 'G', 'K',
      'E', 'A', 'C', 'H',
      'I', 'J', 'D', 'L',
      'M', 'N', 'O', 'P',
    ])
    expect(remainingAfterSolve(reorderForSolve(remaining, selected), selected)).toEqual([
      'E', 'A', 'C', 'H',
      'I', 'J', 'D', 'L',
      'M', 'N', 'O', 'P',
    ])
  })

  it('uses a measured translate3d glide and an in-place banner merge', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    const css = readFileSync('src/index.css', 'utf8')
    // Single-phase solve: no pop/gather pre-delay before the banner and the glide.
    expect(app).not.toContain('reorderForSolve')
    expect(app).not.toContain('POP_MS')
    expect(app).toContain('remainingAfterSolve')
    expect(app).toContain('getBoundingClientRect')
    expect(app).toContain('translate3d')
    expect(app).toContain('cubic-bezier(0.22, 1, 0.36, 1)')
    expect(css).toContain('z-index: 20')
    expect(css).toContain('bannerMerge')
    expect(css).toContain('height: 82px')
    expect(css).not.toContain('tileSwoop')
  })
})

describe('solve sound', () => {
  it('resumes audio and starts the solve chime synchronously on the submit gesture', () => {
    const context = new FakeAudioContext()
    vi.stubGlobal('window', {
      AudioContext: function AudioContext() {
        return context
      },
    })
    vi.stubGlobal('AudioContext', function AudioContext() {
      return context
    })

    unlockAudio()
    expect(context.resumeCalls).toBe(1)
    expect(context.state).toBe('running')

    playSolve(false, 1)
    expect(context.started).toBeGreaterThan(0)

    const startedAfterFirst = context.started
    playSolve(true, 2)
    expect(context.started).toBe(startedAfterFirst)
  })
})

describe('solve toast and feedback placement', () => {
  it('does not set a category-name toast when a group is solved', () => {
    const puzzle = getPuzzleById(1)
    let game = createGame(puzzle, 'no-solve-toast')
    for (const word of puzzle.categories[0].words) game = toggleSelect(game, word)
    game = submitGuess(puzzle, game)
    expect(game.solved).toHaveLength(1)
    expect(game.toast).toBeNull()
  })

  it('renders feedback toasts in a floating layer at the top of the board', () => {
    const app = readFileSync('src/App.tsx', 'utf8')
    const css = readFileSync('src/index.css', 'utf8')
    expect(app).toContain('className="board-shell"')
    expect(app).toContain('className="toast-layer"')
    expect(app).toContain('{game.toast && <div className="toast" key={game.toast}>{game.toast}</div>}')
    expect(app).not.toContain('className="one-away"')
    expect(app).not.toContain("game.toast !== 'One away!'")
    const layer = css.slice(css.indexOf('.toast-layer {'), css.indexOf('.toast-layer-app'))
    expect(layer).toContain('position: absolute')
    expect(layer).toContain('pointer-events: none')
    const toast = css.slice(css.indexOf('.toast {'), css.indexOf('@keyframes toastIn'))
    expect(toast).toContain('pointer-events: none')
    expect(toast).not.toContain('bottom:')
  })

  it('uses a snappy 300ms glide with a tight 15ms stagger', () => {
    expect(GLIDE_MS).toBe(300)
    expect(GLIDE_STAGGER_MS).toBe(15)
    expect(glideWindowMs(false)).toBe(345)
    expect(glideWindowMs(true)).toBe(0)
  })

  it('ships the v13 service worker cache', () => {
    expect(readFileSync('public/sw.js', 'utf8')).toContain('goashirts-games-v17')
  })
})
