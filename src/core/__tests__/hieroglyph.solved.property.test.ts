import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { dealCards, flip, type HieroglyphState } from '../hieroglyph'
import { createRng } from '../rng'

const seedArb = fc.integer({ min: 0, max: 0xffffffff })

describe('hieroglyph solved properties', () => {
  // Feature: the-wrapping, Property 17: Hieroglyph match is solved exactly when all cards are matched
  // **Validates: Requirements 11.5**
  it('Property 17: solved iff all cards matched after every flip (random sequences)', () => {
    fc.assert(
      fc.property(seedArb, fc.array(fc.integer({ min: 0, max: 11 }), { maxLength: 150 }), (seed, ids) => {
        let state: HieroglyphState = dealCards(createRng(seed)).value
        expect(state.solved).toBe(false)
        for (const id of ids) {
          state = flip(state, id).state
          expect(state.solved).toBe(state.cards.every((c) => c.matched))
        }
      }),
      { numRuns: 200 },
    )
  })

  // Feature: the-wrapping, Property 17: Hieroglyph match is solved exactly when all cards are matched
  // **Validates: Requirements 11.5**
  it('Property 17: a perfect solve ends solved with all cards matched', () => {
    fc.assert(
      fc.property(seedArb, (seed) => {
        let state: HieroglyphState = dealCards(createRng(seed)).value
        const bySymbol = new Map<string, number[]>()
        for (const c of state.cards) bySymbol.set(c.symbol, [...(bySymbol.get(c.symbol) ?? []), c.id])
        const pairs = [...bySymbol.values()]
        pairs.forEach(([a, b], i) => {
          state = flip(state, a).state
          expect(state.solved).toBe(false)
          state = flip(state, b).state
          expect(state.solved).toBe(i === pairs.length - 1)
          expect(state.solved).toBe(state.cards.every((c) => c.matched))
        })
        expect(state.solved).toBe(true)
        expect(state.mistakes).toBe(0)
      }),
      { numRuns: 100 },
    )
  })
})
