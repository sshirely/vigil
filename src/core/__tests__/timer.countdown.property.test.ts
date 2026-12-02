import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { remainingSec, isExpired } from '../timer'

// Feature: the-wrapping, Property 9: Question timer counts down to zero and no further
// **Validates: Requirements 6.4, 6.6**
describe('Property 9: Question timer counts down to zero and no further', () => {
  it('remainingSec = max(0, 10 - elapsed) and isExpired iff elapsed >= 10s', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1_000_000_000 }),
        fc.integer({ min: 0, max: 100_000 }),
        (startMs, elapsedMs) => {
          const nowMs = startMs + elapsedMs
          const rem = remainingSec(startMs, nowMs, 10)
          expect(rem).toBeGreaterThanOrEqual(0)
          expect(rem).toBeCloseTo(Math.max(0, 10 - elapsedMs / 1000), 9)
          expect(isExpired(startMs, nowMs, 10)).toBe(elapsedMs >= 10_000)
          if (elapsedMs >= 10_000) expect(rem).toBe(0)
        },
      ),
      { numRuns: 200 },
    )
  })
})
