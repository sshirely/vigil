import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import pack from '../../data/defaultPack.json'
import { act1Step, createAct1State } from '../act1'
import type { QuizPack } from '../quiz'

// Feature: the-wrapping, Property 6: A question accepts at most one answer
// **Validates: Requirements 8.7**
describe('Property 6: A question accepts at most one answer', () => {
  it('extra answer events after the first leave wrap and Wrong_Log unchanged', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.integer({ min: 0, max: 3 }),
        fc.array(fc.integer({ min: 0, max: 3 }), { minLength: 1, maxLength: 10 }),
        (seed, first, extras) => {
          const s0 = createAct1State(pack as QuizPack, seed)
          const s1 = act1Step(s0, { type: 'start' }).state
          const afterFirst = act1Step(s1, { type: 'answer', index: first }).state
          let state = afterFirst
          for (const index of extras) {
            const r = act1Step(state, { type: 'answer', index })
            expect(r.effects).toEqual([])
            state = r.state
          }
          expect(state.wrap).toBe(afterFirst.wrap)
          expect(state.wrongLog).toEqual(afterFirst.wrongLog)
        },
      ),
      { numRuns: 100 },
    )
  })
})
