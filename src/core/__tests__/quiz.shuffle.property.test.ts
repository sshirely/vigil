import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { shuffleOptions, type Question } from '../quiz'
import { createRng } from '../rng'

// Feature: the-wrapping, Property 8: Option shuffle preserves the correct answer's identity
// **Validates: Requirements 6.3**
describe('shuffleOptions property', () => {
  it('Property 8: Option shuffle preserves the correct answer\'s identity', () => {
    const questionArb = fc.record({
      id: fc.string(),
      text: fc.string(),
      // Distinct options so identity can be checked by text.
      options: fc
        .uniqueArray(fc.string({ minLength: 1 }), { minLength: 4, maxLength: 4 })
        .map((a) => a as [string, string, string, string]),
      correctIndex: fc.constantFrom<0 | 1 | 2 | 3>(0, 1, 2, 3),
    })

    fc.assert(
      fc.property(questionArb, fc.integer(), (question: Question, seed) => {
        const { value } = shuffleOptions(question, createRng(seed))
        expect(value.options[value.correctIndex]).toBe(question.options[question.correctIndex])
        expect([...value.options].sort()).toEqual([...question.options].sort())
        expect(value.options).toHaveLength(4)
        expect([...value.order].sort()).toEqual([0, 1, 2, 3])
      }),
      { numRuns: 200 },
    )
  })
})
