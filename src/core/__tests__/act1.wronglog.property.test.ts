import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { act1Step, createAct1State, type Act1State, type WrongLogEntry } from '../act1'
import { CONFIG } from '../config'
import pack from '../../data/defaultPack.json'
import type { QuizPack } from '../quiz'

type AnswerEvent =
  | { kind: 'correct' }
  | { kind: 'wrong'; offset: 1 | 2 | 3 }
  | { kind: 'timeout' }

const answerEventArb: fc.Arbitrary<AnswerEvent> = fc.oneof(
  { arbitrary: fc.constant<AnswerEvent>({ kind: 'correct' }), weight: 4 },
  {
    arbitrary: fc.constantFrom<1 | 2 | 3>(1, 2, 3).map((offset): AnswerEvent => ({ kind: 'wrong', offset })),
    weight: 2,
  },
  { arbitrary: fc.constant<AnswerEvent>({ kind: 'timeout' }), weight: 2 },
)

describe('Act 1 wrong log', () => {
  // Feature: the-wrapping, Property 5: Wrong log records every wrong or timed-out question in order, correct answers never recorded
  // **Validates: Requirements 8.5, 8.6**
  it('records exactly the wrong and timed-out questions in order; null choice only for timeouts', () => {
    fc.assert(
      fc.property(
        fc.integer(),
        fc.array(answerEventArb, { minLength: 10, maxLength: 10 }),
        (seed, events) => {
          let state: Act1State = act1Step(createAct1State(pack as QuizPack, seed), { type: 'start' }).state
          const expected: WrongLogEntry[] = []

          for (let i = 0; i < events.length; i++) {
            const ev = events[i]
            const question = state.pack.questions[state.order[state.currentIndex]]
            const logBefore = state.wrongLog.length

            if (ev.kind === 'correct') {
              state = act1Step(state, { type: 'answer', index: state.currentCorrectIndex }).state
            } else if (ev.kind === 'wrong') {
              const index = (state.currentCorrectIndex + ev.offset) % 4
              expected.push({
                questionText: question.text,
                chosenOptionText: question.options[state.currentOptions[index]],
              })
              state = act1Step(state, { type: 'answer', index }).state
            } else {
              expected.push({ questionText: question.text, chosenOptionText: null })
              state = act1Step(state, {
                type: 'tick',
                dtMs: CONFIG.QUESTION_TIMER_SEC * 1000,
              }).state
            }

            // Discard runs that seal (a timeout may seal via creep before it is logged).
            fc.pre(state.phase !== 'sealed')
            expect(state.wrongLog.length).toBe(logBefore + (ev.kind === 'correct' ? 0 : 1))

            if (i < events.length - 1) state = act1Step(state, { type: 'next' }).state
          }

          expect(state.phase).toBe('survived')
          expect(state.wrongLog).toEqual(expected)
          const timeouts = events.filter((e) => e.kind === 'timeout').length
          expect(state.wrongLog.filter((e) => e.chosenOptionText === null)).toHaveLength(timeouts)
        },
      ),
      { numRuns: 100 },
    )
  })
})
