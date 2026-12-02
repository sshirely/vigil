import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { masterGain } from '../audioMap'

const VOLUME_CAP = 0.8

describe('audioMap masterGain', () => {
  // Feature: the-wrapping, Property 30: Master gain never exceeds the volume cap
  // **Validates: Requirements 2.5**
  it('Feature: the-wrapping, Property 30: Master gain never exceeds the volume cap', () => {
    const level = fc.oneof(
      fc.double({ min: -2, max: 5, noNaN: true }),
      fc.double(), // includes NaN / Infinity
    )
    fc.assert(
      fc.property(fc.array(level, { maxLength: 20 }), (levels) => {
        const g = masterGain(levels)
        expect(Number.isNaN(g)).toBe(false)
        expect(g).toBeGreaterThanOrEqual(0)
        expect(g).toBeLessThanOrEqual(VOLUME_CAP)
      }),
      { numRuns: 200 },
    )
  })
})
