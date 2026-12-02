import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { computeScore } from '../ending'

// Feature: the-wrapping, Property 26: Score is non-negative and monotone in correctness and speed
// **Validates: Requirements 14.5**
describe('Feature: the-wrapping, Property 26: Score is non-negative and monotone in correctness and speed', () => {
  const correct = fc.integer({ min: 0, max: 10 })
  const time = fc.integer({ min: 0, max: 3_600_000 })
  const mistakes = fc.integer({ min: 0, max: 50 })

  it('score is a non-negative integer', () => {
    fc.assert(
      fc.property(correct, time, mistakes, (c, t, m) => {
        const s = computeScore({ correctCount: c, totalTimeMs: t, mistakes: m })
        expect(Number.isInteger(s)).toBe(true)
        expect(s).toBeGreaterThanOrEqual(0)
      }),
      { numRuns: 200 },
    )
  })

  it('more correct answers never lowers the score', () => {
    fc.assert(
      fc.property(correct, correct, time, mistakes, (a, b, t, m) => {
        const lo = Math.min(a, b)
        const hi = Math.max(a, b)
        expect(computeScore({ correctCount: hi, totalTimeMs: t, mistakes: m })).toBeGreaterThanOrEqual(
          computeScore({ correctCount: lo, totalTimeMs: t, mistakes: m }),
        )
      }),
      { numRuns: 200 },
    )
  })

  it('less total time never lowers the score', () => {
    fc.assert(
      fc.property(correct, time, time, mistakes, (c, a, b, m) => {
        const fast = Math.min(a, b)
        const slow = Math.max(a, b)
        expect(computeScore({ correctCount: c, totalTimeMs: fast, mistakes: m })).toBeGreaterThanOrEqual(
          computeScore({ correctCount: c, totalTimeMs: slow, mistakes: m }),
        )
      }),
      { numRuns: 200 },
    )
  })
})
