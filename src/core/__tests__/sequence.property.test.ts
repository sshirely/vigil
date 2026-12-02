import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { generateSequence, pressPad } from '../sequence'
import { createRng } from '../rng'
import { CONFIG } from '../config'

// Feature: the-wrapping, Property 18: Light sequence input resets on mistake and solves on full match
// **Validates: Requirements 11.6, 11.7, 11.8**
describe('Property 18: Light sequence input resets on mistake and solves on full match', () => {
  it('mismatch registers one Mistake and resets progress; solved iff 5 consecutive correct presses', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0xffffffff }),
        fc.array(fc.integer({ min: 0, max: CONFIG.PAD_COUNT - 1 }), { maxLength: 60 }),
        (seed, presses) => {
          const { value: initial } = generateSequence(createRng(seed), 5)
          expect(initial.sequence).toHaveLength(5)

          let state = initial
          let progress = 0
          let mistakes = 0
          let solved = false
          for (const pad of presses) {
            const r = pressPad(state, pad)
            if (!solved) {
              if (pad === initial.sequence[progress]) {
                progress++
                expect(r.mistake).toBe(false)
                if (progress === 5) solved = true
              } else {
                mistakes++
                progress = 0
                expect(r.mistake).toBe(true)
                expect(r.state.progress).toBe(0)
                expect(r.state.mistakes).toBe(state.mistakes + 1)
              }
            }
            state = r.state
            expect(state.progress).toBe(progress)
            expect(state.mistakes).toBe(mistakes)
            expect(state.solved).toBe(solved)
          }
        },
      ),
      { numRuns: 200 },
    )
  })

  it('entering the exact sequence solves with no mistakes', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 0xffffffff }), (seed) => {
        let state = generateSequence(createRng(seed), 5).value
        for (const pad of state.sequence) state = pressPad(state, pad).state
        expect(state.solved).toBe(true)
        expect(state.mistakes).toBe(0)
      }),
      { numRuns: 100 },
    )
  })
})
