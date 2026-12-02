import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import pack from '../../data/defaultPack.json'
import { act1Step, createAct1State, type Act1Event } from '../act1'
import type { QuizPack } from '../quiz'

const quizPack = pack as unknown as QuizPack

const eventArb: fc.Arbitrary<Act1Event> = fc.oneof(
  { weight: 5, arbitrary: fc.integer({ min: 0, max: 3 }).map((index) => ({ type: 'answer' as const, index })) },
  { weight: 3, arbitrary: fc.constant({ type: 'next' as const }) },
  { weight: 2, arbitrary: fc.integer({ min: 1, max: 5000 }).map((dtMs) => ({ type: 'tick' as const, dtMs })) },
)

describe('Act 1 sealed outcome', () => {
  // Feature: the-wrapping, Property 12: Sealed outcome triggers exactly at wrap 100 and freezes the run
  // **Validates: Requirements 9.1**
  it('is sealed iff wrap reaches 100, and sealed runs ignore further answers', () => {
    fc.assert(
      fc.property(
        fc.integer(),
        fc.array(eventArb, { minLength: 0, maxLength: 120 }),
        fc.array(fc.integer({ min: 0, max: 3 }), { minLength: 1, maxLength: 10 }),
        (seed, events, extraAnswers) => {
          let state = act1Step(createAct1State(quizPack, seed), { type: 'start' }).state
          let everReached100 = false
          for (const ev of events) {
            const wasSealed = state.phase === 'sealed'
            const before = state
            state = act1Step(state, ev).state
            if (state.wrap >= 100) everReached100 = true
            expect(state.phase === 'sealed').toBe(state.wrap >= 100)
            if (wasSealed) {
              expect(state.phase).toBe('sealed')
              expect(state.wrap).toBe(before.wrap)
              expect(state.wrongLog).toEqual(before.wrongLog)
            }
          }
          expect(state.phase === 'sealed').toBe(everReached100)

          if (state.phase === 'sealed') {
            const frozen = state
            for (const index of extraAnswers) {
              const r = act1Step(state, { type: 'answer', index })
              expect(r.state.phase).toBe('sealed')
              expect(r.state.wrap).toBe(frozen.wrap)
              expect(r.state.wrongLog).toEqual(frozen.wrongLog)
              state = r.state
            }
          }
        },
      ),
      { numRuns: 200 },
    )
  })

  it('reaches sealed when every answer is wrong', () => {
    let state = act1Step(createAct1State(quizPack, 1), { type: 'start' }).state
    for (let i = 0; i < 10 && state.phase !== 'sealed'; i++) {
      const wrong = (state.currentCorrectIndex + 1) % 4
      state = act1Step(state, { type: 'answer', index: wrong }).state
      if (state.phase === 'question') state = act1Step(state, { type: 'next' }).state
    }
    expect(state.phase === 'sealed').toBe(state.wrap >= 100)
  })
})
