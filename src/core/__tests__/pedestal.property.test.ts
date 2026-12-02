import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { HIEROGLYPHS } from '../clue'
import { createRng } from '../rng'
import { layoutPedestals, choosePedestal } from '../pedestal'

// Feature: the-wrapping, Property 19: Pedestal choice is solved only by the symbol clue
// **Validates: Requirements 11.9, 11.10, 11.11**
describe('pedestal property', () => {
  it('Property 19: Pedestal choice is solved only by the symbol clue', () => {
    fc.assert(
      fc.property(
        fc.integer(),
        fc.constantFrom(...HIEROGLYPHS),
        fc.integer({ min: 0, max: 3 }),
        (seed, clue, pick) => {
          const { value: layout } = layoutPedestals(createRng(seed), clue)
          expect(layout.pedestals).toHaveLength(4)
          expect(new Set(layout.pedestals).size).toBe(4)
          expect(layout.pedestals.filter((s) => s === clue)).toHaveLength(1)

          const res = choosePedestal(layout, pick)
          if (layout.pedestals[pick] === clue) {
            expect(res.state.solved).toBe(true)
            expect(res.mistake).toBe(false)
            expect(res.state.mistakes).toBe(0)
          } else {
            expect(res.state.solved).toBe(false)
            expect(res.mistake).toBe(true)
            expect(res.state.mistakes).toBe(1)
          }
        },
      ),
      { numRuns: 100 },
    )
  })
})
