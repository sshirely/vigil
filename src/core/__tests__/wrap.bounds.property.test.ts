import { describe, it, expect } from 'vitest'
import * as fc from 'fast-check'
import { applyCorrect, applyCreep, applyWrong } from '../wrap'

// Feature: the-wrapping, Property 1: Wrap level stays in bounds
// **Validates: Requirements 5.1, 8.1, 8.3**

type Step =
  | { kind: 'creep'; dt: number }
  | { kind: 'correct' }
  | { kind: 'wrong' }

const stepArb: fc.Arbitrary<Step> = fc.oneof(
  fc.record({
    kind: fc.constant('creep' as const),
    dt: fc.double({ min: 0, max: 600, noNaN: true }),
  }),
  fc.constant({ kind: 'correct' as const }),
  fc.constant({ kind: 'wrong' as const }),
)

describe('Feature: the-wrapping, Property 1: Wrap level stays in bounds', () => {
  it('stays within 0..100 after every step of any sequence', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 100, noNaN: true }),
        fc.array(stepArb, { maxLength: 100 }),
        (start, steps) => {
          let wrap = start
          for (const s of steps) {
            wrap =
              s.kind === 'creep'
                ? applyCreep(wrap, s.dt)
                : s.kind === 'correct'
                  ? applyCorrect(wrap)
                  : applyWrong(wrap)
            expect(wrap).toBeGreaterThanOrEqual(0)
            expect(wrap).toBeLessThanOrEqual(100)
          }
        },
      ),
      { numRuns: 200 },
    )
  })
})
