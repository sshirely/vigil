import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { act2Step, createAct2State, type Act2State } from '../act2'
import { CONFIG } from '../config'

// Feature: the-wrapping, Property 21: Caught and drowned outcomes trigger exactly at the respective caps
// **Validates: Requirements 12.5, 12.6**

type Op = { kind: 'tick'; dtMs: number } | { kind: 'mistake' }

const opArb: fc.Arbitrary<Op> = fc.oneof(
  fc.record({ kind: fc.constant('tick' as const), dtMs: fc.integer({ min: 1, max: 60000 }) }),
  fc.record({ kind: fc.constant('mistake' as const) }),
)

/** Two cards with different symbols: flipping both is a Mistake in chamber1. */
function badPair(s: Act2State): [number, number] {
  const cards = s.hieroglyph.cards
  const a = cards[0]
  const b = cards.find((c) => c.symbol !== a.symbol)!
  return [a.id, b.id]
}

const isOutcome = (p: string) => p === 'caught' || p === 'drowned'

describe('Property 21: Caught and drowned outcomes trigger exactly at the respective caps', () => {
  it('outcome is the first cap reached (caught wins ties) and is frozen afterwards', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1_000_000 }),
        fc.array(opArb, { minLength: 1, maxLength: 60 }),
        (seed, ops) => {
          let s = createAct2State('eye', seed)
          const [x, y] = badPair(s)
          let frozen: Act2State | null = null

          for (const op of ops) {
            const events =
              op.kind === 'tick'
                ? [{ type: 'tick' as const, dtMs: op.dtMs }]
                : [
                    { type: 'flipCard' as const, cardId: x },
                    { type: 'flipCard' as const, cardId: y },
                  ]
            for (const ev of events) {
              const next = act2Step(s, ev).state
              if (frozen) {
                // After an outcome, state no longer changes.
                expect(next).toEqual(frozen)
              } else if (next.ghost >= CONFIG.METER_MAX) {
                expect(next.phase).toBe('caught')
                frozen = next
              } else if (next.water >= CONFIG.METER_MAX) {
                expect(next.phase).toBe('drowned')
                frozen = next
              } else {
                // Neither cap reached: no outcome.
                expect(isOutcome(next.phase)).toBe(false)
                expect(next.phase).toBe('chamber1')
              }
              s = next
            }
          }
          // Outcome iff a cap was reached.
          expect(isOutcome(s.phase)).toBe(frozen !== null)
        },
      ),
      { numRuns: 200 },
    )
  })

  it('caught takes precedence when one Mistake pushes both meters to 100', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1_000_000 }), (seed) => {
        let s: Act2State = { ...createAct2State('eye', seed), ghost: 95, water: 95 }
        const [x, y] = badPair(s)
        s = act2Step(s, { type: 'flipCard', cardId: x }).state
        s = act2Step(s, { type: 'flipCard', cardId: y }).state
        expect(s.phase).toBe('caught')
      }),
      { numRuns: 100 },
    )
  })
})
