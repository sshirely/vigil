import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { dealCards, flip } from '../hieroglyph'
import { createRng } from '../rng'

describe('hieroglyph flip properties', () => {
  // Feature: the-wrapping, Property 16: Matching flips resolve consistently
  // **Validates: Requirements 11.3, 11.4**
  it('Property 16: Matching flips resolve consistently', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0xffffffff }),
        fc.integer({ min: 0, max: 11 }),
        fc.integer({ min: 1, max: 11 }),
        (seed, a, offset) => {
          const b = (a + offset) % 12 // distinct from a
          const { value: dealt } = dealCards(createRng(seed))
          const r1 = flip(dealt, a)
          expect(r1.mistake).toBe(false)
          expect(r1.matched).toBe(false)
          const r2 = flip(r1.state, b)
          const ca = r2.state.cards.find((c) => c.id === a)!
          const cb = r2.state.cards.find((c) => c.id === b)!
          if (dealt.cards[a].symbol === dealt.cards[b].symbol) {
            expect(r2.matched).toBe(true)
            expect(r2.mistake).toBe(false)
            expect(ca.matched && cb.matched).toBe(true)
            expect(r2.state.mistakes).toBe(0)
          } else {
            expect(r2.matched).toBe(false)
            expect(r2.mistake).toBe(true)
            expect(r2.state.mistakes).toBe(1)
            expect(ca.faceUp || cb.faceUp).toBe(false)
            expect(ca.matched || cb.matched).toBe(false)
          }
        },
      ),
      { numRuns: 300 },
    )
  })

  // Feature: the-wrapping, Property 16: Matching flips resolve consistently
  // **Validates: Requirements 11.3, 11.4**
  it('Property 16: flipping the twin of a card always matches', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 0xffffffff }), fc.integer({ min: 0, max: 11 }), (seed, a) => {
        const { value: dealt } = dealCards(createRng(seed))
        const twin = dealt.cards.find((c) => c.id !== a && c.symbol === dealt.cards[a].symbol)!
        const r2 = flip(flip(dealt, a).state, twin.id)
        expect(r2.matched).toBe(true)
        expect(r2.mistake).toBe(false)
        expect(r2.state.cards.filter((c) => c.matched).map((c) => c.id).sort()).toEqual(
          [a, twin.id].sort(),
        )
      }),
      { numRuns: 100 },
    )
  })
})
