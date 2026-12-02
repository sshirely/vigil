import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { CONFIG } from '../config'
import { createExitState, advanceStep, advanceTime, exitOutcome } from '../exitRun'

// Feature: the-wrapping, Property 23: Exit run requires exactly the configured step count within the time limit
// **Validates: Requirements 13.4, 13.5, 13.6**

const LIMIT_MS = CONFIG.EXIT_TIME_SEC * 1000

type Ev = { kind: 'step' } | { kind: 'time'; dt: number }

const evArb: fc.Arbitrary<Ev> = fc.oneof(
  { weight: 3, arbitrary: fc.constant<Ev>({ kind: 'step' }) },
  { weight: 2, arbitrary: fc.integer({ min: 1, max: 3000 }).map<Ev>((dt) => ({ kind: 'time', dt })) },
)

/** Independent reference model: first terminal condition reached wins. */
function expected(events: Ev[]): 'escaped' | 'caught' | null {
  let steps = 0
  let elapsed = 0
  for (const e of events) {
    if (e.kind === 'step') {
      steps++
      if (steps >= CONFIG.EXIT_STEPS) return 'escaped'
    } else {
      elapsed += e.dt
      if (elapsed >= LIMIT_MS) return 'caught'
    }
  }
  return null
}

describe('Feature: the-wrapping, Property 23: Exit run requires exactly the configured step count within the time limit', () => {
  it('ends escaped iff the step count is reached while elapsed < limit, caught if the limit elapses first', () => {
    fc.assert(
      fc.property(fc.array(evArb, { maxLength: 80 }), (events) => {
        let s = createExitState()
        for (const e of events) {
          s = e.kind === 'step' ? advanceStep(s) : advanceTime(s, e.dt)
        }
        expect(exitOutcome(s)).toBe(expected(events))
      }),
      { numRuns: 200 },
    )
  })

  it('caught regardless of steps reached once the limit elapses first', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: CONFIG.EXIT_STEPS - 1 }),
        fc.integer({ min: LIMIT_MS, max: LIMIT_MS * 3 }),
        (steps, dt) => {
          let s = createExitState()
          for (let i = 0; i < steps; i++) s = advanceStep(s)
          s = advanceTime(s, dt)
          expect(exitOutcome(s)).toBe('caught')
        },
      ),
      { numRuns: 100 },
    )
  })

  it('escaped with exactly the configured steps when elapsed < limit; outcome is final', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: LIMIT_MS - 1 }),
        fc.integer({ min: 1, max: 20 }),
        (dt, extra) => {
          let s = advanceTime(createExitState(), dt)
          for (let i = 0; i < CONFIG.EXIT_STEPS - 1; i++) s = advanceStep(s)
          expect(exitOutcome(s)).toBeNull()
          s = advanceStep(s)
          expect(exitOutcome(s)).toBe('escaped')
          for (let i = 0; i < extra; i++) s = advanceTime(advanceStep(s), LIMIT_MS)
          expect(exitOutcome(s)).toBe('escaped')
        },
      ),
      { numRuns: 100 },
    )
  })
})
