import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { act2Step, createAct2State, type Act2Event } from '../act2'
import { HIEROGLYPHS } from '../clue'

const CHAMBERS = ['chamber1', 'chamber2', 'chamber3']

const eventArb: fc.Arbitrary<Act2Event> = fc.oneof(
  fc.record({ type: fc.constant('tick' as const), dtMs: fc.integer({ min: 1, max: 5000 }) }),
  fc.record({ type: fc.constant('flipCard' as const), cardId: fc.integer({ min: -1, max: 12 }) }),
  fc.record({ type: fc.constant('pressPad' as const), pad: fc.integer({ min: -1, max: 4 }) }),
  fc.record({ type: fc.constant('choosePedestal' as const), id: fc.integer({ min: -1, max: 4 }) }),
)

describe('act2 meters', () => {
  // Feature: the-wrapping, Property 20: Ghost meter and water level stay in bounds and respond only to defined causes
  it('Property 20: Ghost meter and water level stay in bounds and respond only to defined causes', () => {
    /** Validates: Requirements 12.1, 12.2, 12.3, 12.4 */
    fc.assert(
      fc.property(
        fc.constantFrom(...HIEROGLYPHS),
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.array(eventArb, { maxLength: 150 }),
        (clue, seed, events) => {
          let s = createAct2State(clue, seed)
          expect(s.ghost).toBe(20)
          expect(s.water).toBe(0)
          for (const ev of events) {
            if (!CHAMBERS.includes(s.phase)) break
            const prev = s
            s = act2Step(s, ev).state
            // bounds
            expect(s.ghost).toBeGreaterThanOrEqual(0)
            expect(s.ghost).toBeLessThanOrEqual(100)
            expect(s.water).toBeGreaterThanOrEqual(0)
            expect(s.water).toBeLessThanOrEqual(100)
            // only defined causes
            if (ev.type === 'tick') {
              expect(s.mistakes).toBe(prev.mistakes)
              expect(s.water).toBe(prev.water)
            } else {
              expect(s.elapsedMs).toBe(prev.elapsedMs)
              expect(s.mistakes - prev.mistakes).toBeGreaterThanOrEqual(0)
              expect(s.mistakes - prev.mistakes).toBeLessThanOrEqual(1)
            }
            // formulas (clamped totals)
            expect(s.water).toBeCloseTo(Math.min(100, 12 * s.mistakes), 6)
            expect(s.ghost).toBeCloseTo(
              Math.min(100, 20 + 0.6 * (s.elapsedMs / 1000) + 8 * s.mistakes),
              6,
            )
          }
        },
      ),
      { numRuns: 200 },
    )
  })
})
