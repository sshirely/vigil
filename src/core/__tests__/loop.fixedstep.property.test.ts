import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { fixedStep } from '../loop'

describe('loop fixedStep property', () => {
  // Feature: the-wrapping, Property 34: Fixed-step loop step count is deterministic
  // **Validates: Requirements 17.6**
  it('Feature: the-wrapping, Property 34: Fixed-step loop step count is deterministic', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100 }),
        fc.array(fc.integer({ min: 0, max: 5000 }), { maxLength: 200 }),
        (stepMs, deltas) => {
          let acc = 0
          let steps = 0
          for (const dt of deltas) {
            const r = fixedStep(acc, dt, stepMs)
            steps += r.steps
            acc = r.remainderMs
          }
          const total = deltas.reduce((a, b) => a + b, 0)
          expect(steps).toBe(Math.floor(total / stepMs))
          expect(acc).toBe(total % stepMs)
        },
      ),
      { numRuns: 200 },
    )
  })
})
