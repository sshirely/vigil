import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { applyCorrect, applyWrong } from '../wrap'

// Feature: the-wrapping, Property 4: Correct and wrong answers move the wrap level by the fixed deltas, clamped
describe('wrap answer deltas', () => {
  /** **Validates: Requirements 8.1, 8.3** */
  it('correct: -15 clamped to 0; wrong/timeout: +20 clamped to 100', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), (w) => {
        expect(applyCorrect(w)).toBe(Math.max(0, w - 15))
        expect(applyWrong(w)).toBe(Math.min(100, w + 20))
      }),
      { numRuns: 200 },
    )
  })
})
