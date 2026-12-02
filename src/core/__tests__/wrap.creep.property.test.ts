import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { applyCreep } from '../wrap'

// Feature: the-wrapping, Property 10: Creep accumulates at a fixed rate and never exceeds the cap
describe('wrap creep', () => {
  /** **Validates: Requirements 6.5** */
  it('increase equals 0.5 * elapsed seconds (unless capped) and result never exceeds 100', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100 }),
        fc.double({ min: 0, max: 600, noNaN: true }),
        (w, dt) => {
          const out = applyCreep(w, dt)
          expect(out).toBeLessThanOrEqual(100)
          expect(out).toBeGreaterThanOrEqual(w)
          if (w + 0.5 * dt <= 100) {
            expect(out - w).toBeCloseTo(0.5 * dt, 9)
          } else {
            expect(out).toBe(100)
          }
        },
      ),
      { numRuns: 200 },
    )
  })
})
