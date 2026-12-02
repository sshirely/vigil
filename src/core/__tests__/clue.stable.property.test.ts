import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import pack from '../../data/defaultPack.json'
import { act1Step, createAct1State, ACT1_QUESTION_COUNT, type Act1Event, type Act1State } from '../act1'
import { createAct2State } from '../act2'
import { carryClue, HIEROGLYPHS } from '../clue'
import type { QuizPack } from '../quiz'

const eventArb: fc.Arbitrary<Act1Event> = fc.oneof(
  fc.constant<Act1Event>({ type: 'start' }),
  fc.constant<Act1Event>({ type: 'next' }),
  fc.integer({ min: 1, max: 20000 }).map<Act1Event>((dtMs) => ({ type: 'tick', dtMs })),
  fc.integer({ min: 0, max: 3 }).map<Act1Event>((index) => ({ type: 'answer', index })),
)

// Feature: the-wrapping, Property 14: Symbol clue is stable through the run
// **Validates: Requirements 10.3, 10.5**
describe('Feature: the-wrapping, Property 14: Symbol clue is stable through the run', () => {
  it('keeps the clue chosen at run start through every act1Step and carryClue', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.array(eventArb, { maxLength: ACT1_QUESTION_COUNT * 6 }),
        (seed, events) => {
          let state: Act1State = createAct1State(pack as QuizPack, seed)
          const clue = state.clueId
          expect(HIEROGLYPHS).toContain(clue)
          expect(createAct1State(pack as QuizPack, seed).clueId).toBe(clue)
          for (const event of events) {
            state = act1Step(state, event).state
            expect(state.clueId).toBe(clue)
          }
          expect(carryClue(state)).toBe(clue)
          expect(createAct2State(carryClue(state), seed).clueId).toBe(clue)
          expect(createAct2State(clue, seed).pedestal.clue).toBe(clue)
        },
      ),
      { numRuns: 100 },
    )
  })
})
