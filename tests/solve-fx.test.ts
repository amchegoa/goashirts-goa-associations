import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { playSolve, unlockAudio } from '../src/game/audio'
import { createGame, submitGuess, toggleSelect } from '../src/game/engine'
import { getPuzzleById } from '../src/game/puzzles'
import { remainingAfterSolve, reorderForSolve, solveLandingOrder } from '../src/game/solveFx'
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
    expect(app).toContain('reorderForSolve')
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
