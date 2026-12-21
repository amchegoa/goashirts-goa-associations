import { afterEach, describe, expect, it, vi } from 'vitest'
import { playSolve, unlockAudio } from '../src/game/audio'
import { createGame, submitGuess, toggleSelect } from '../src/game/engine'
import { getPuzzleById } from '../src/game/puzzles'
import { holdBoardForSwoop, SWOOP_MS, swoopWindowMs } from '../src/game/solveFx'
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
  it('keeps the four selected tiles on the board until the swoop finishes', () => {
    const puzzle = getPuzzleById(1)
    let game = createGame(puzzle, 'swoop')
    for (const word of puzzle.categories[0].words) game = toggleSelect(game, word)
    const swooping = holdBoardForSwoop(game)
    const solved = submitGuess(puzzle, game)

    expect(swooping.remaining).toEqual(game.remaining)
    expect(swooping.selected).toHaveLength(4)
    expect(swooping.solved).toHaveLength(0)
    expect(solved.remaining).toHaveLength(12)
    expect(solved.solved).toHaveLength(1)
    expect(swoopWindowMs(false)).toBe(SWOOP_MS)
    expect(SWOOP_MS).toBeGreaterThanOrEqual(380)
    expect(SWOOP_MS).toBeLessThanOrEqual(450)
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
