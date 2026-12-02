import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { HIEROGLYPHS } from '../clue'
import { dealCards } from '../hieroglyph'
import { createRng } from '../rng'

describe('hieroglyph deal properties', () => {
  // Feature: the-wrapping, Property 15: Hieroglyph deal contains each symbol exactly twice
  // **Validates: Requirements 11.2**
  it('Property 15: Hieroglyph deal contains each symbol exactly twice', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 0xffffffff }), (seed) => {
        const { value } = dealCards(createRng(seed))
        expect(value.cards).toHaveLength(12)
        expect(HIEROGLYPHS).toHaveLength(6)
        for (const sym of HIEROGLYPHS) {
          expect(value.cards.filter((c) => c.symbol === sym)).toHaveLength(2)
        }
        expect(value.cards.every((c) => !c.faceUp && !c.matched)).toBe(true)
        expect(new Set(value.cards.map((c) => c.id)).size).toBe(12)
      }),
      { numRuns: 200 },
    )
  })
})
