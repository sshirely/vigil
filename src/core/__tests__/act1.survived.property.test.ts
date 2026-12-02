import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import pack from '../../data/defaultPack.json'
import { act1Step, createAct1State, ACT1_QUESTION_COUNT, type Act1State } from '../act1'
import { CONFIG } from '../config'
import type { QuizPack } from '../quiz'

// Feature: the-wrapping, Property 13: Survived outcome requires exactly 10 resolved questions below full wrap
// **Validates: Requirements 10.1**
describe('Feature: the-wrapping, Property 13: Survived outcome requires exactly 10 resolved questions below full wrap', () => {
  it('ends survived after the 10th resolution and not before, when wrap stays below 100', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.array(fc.record({ wantWrong: fc.boolean(), wrongPick: fc.integer({ min: 0, max: 2 }) }), {
          minLength: ACT1_QUESTION_COUNT,
          maxLength: ACT1_QUESTION_COUNT,
        }),
        (seed, plan) => {
          let state: Act1State = act1Step(createAct1State(pack as QuizPack, seed), { type: 'start' }).state
          for (let i = 0; i < ACT1_QUESTION_COUNT; i++) {
            expect(state.phase).toBe('question')
            expect(state.currentIndex).toBe(i)
            const { wantWrong, wrongPick } = plan[i]
            // Only answer wrong when it cannot reach full wrap.
            const wrongOk = state.wrap + CONFIG.WRAP_WRONG_DELTA < CONFIG.WRAP_MAX
            let index = state.currentCorrectIndex
            if (wantWrong && wrongOk) {
              const wrongs = [0, 1, 2, 3].filter((n) => n !== state.currentCorrectIndex)
              index = wrongs[wrongPick]
            }
            state = act1Step(state, { type: 'answer', index }).state
            expect(state.wrap).toBeLessThan(CONFIG.WRAP_MAX)
            if (i < ACT1_QUESTION_COUNT - 1) {
              expect(state.phase).toBe('question')
              expect(state.answeredCurrent).toBe(true)
              state = act1Step(state, { type: 'next' }).state
            } else {
              expect(state.phase).toBe('survived')
            }
          }
        },
      ),
      { numRuns: 100 },
    )
  })
})
