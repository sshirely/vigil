import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { tickPitch } from '../timer'
import { CONFIG } from '../config'

// Feature: the-wrapping, Property 11: Tick pitch rises only inside the last 3 seconds
// **Validates: Requirements 6.7**
describe('Property 11: Tick pitch rises only inside the last 3 seconds', () => {
  it('gives the base pitch for any two remaining values >= 3', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 3, max: 1000, noNaN: true }),
        fc.double({ min: 3, max: 1000, noNaN: true }),
        (a, b) => {
          expect(tickPitch(a)).toBe(tickPitch(b))
          expect(tickPitch(a)).toBe(CONFIG.TICK_PITCH_BASE)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('never lowers pitch as remaining decreases below 3', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: Math.fround(2.999), noNaN: true }),
        fc.double({ min: 0, max: Math.fround(2.999), noNaN: true }),
        (x, y) => {
          const first = Math.max(x, y)
          const second = Math.min(x, y)
          fc.pre(first > second)
          expect(tickPitch(first)).toBeLessThanOrEqual(tickPitch(second))
        },
      ),
      { numRuns: 100 },
    )
  })
})
