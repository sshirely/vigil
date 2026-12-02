import { describe, expect, it } from 'vitest'
import { keyToOptionIndex, timerFraction } from '../QuestionPanel'

describe('keyToOptionIndex', () => {
  it('maps 1-4 and A-D (any case) to 0..3', () => {
    expect(['1', '2', '3', '4'].map(keyToOptionIndex)).toEqual([0, 1, 2, 3])
    expect(['a', 'b', 'c', 'd'].map(keyToOptionIndex)).toEqual([0, 1, 2, 3])
    expect(['A', 'B', 'C', 'D'].map(keyToOptionIndex)).toEqual([0, 1, 2, 3])
  })
  it('ignores other keys', () => {
    for (const k of ['0', '5', 'e', 'Enter', ' ', '', 'ArrowUp']) {
      expect(keyToOptionIndex(k)).toBeNull()
    }
  })
})

describe('timerFraction', () => {
  it('is 1 at start, 0 at expiry, clamped', () => {
    expect(timerFraction(0, 0, 10)).toBe(1)
    expect(timerFraction(0, 5000, 10)).toBe(0.5)
    expect(timerFraction(0, 99999, 10)).toBe(0)
  })
})
