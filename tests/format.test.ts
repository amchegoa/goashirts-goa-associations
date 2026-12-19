import { describe, expect, it } from 'vitest'
import { countLabel } from '../src/game/format'

describe('count labels', () => {
  it('uses singular nouns when the count is 1', () => {
    expect(countLabel(1, 'mistake')).toBe('1 mistake')
    expect(countLabel(1, 'hint')).toBe('1 hint')
  })

  it('uses plural nouns for other counts', () => {
    expect(countLabel(0, 'mistake')).toBe('0 mistakes')
    expect(countLabel(2, 'hint')).toBe('2 hints')
  })
})
