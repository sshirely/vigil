import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { selectQuestions, type QuizPack, type Question } from '../quiz'
import { createRng } from '../rng'

function makePack(n: number): QuizPack {
  const questions: Question[] = Array.from({ length: n }, (_, i) => ({
    id: `q${i}`,
    text: `Question ${i}`,
    options: ['a', 'b', 'c', 'd'],
    correctIndex: 0,
  }))
  return { title: 'test', questions }
}

describe('quiz question selection', () => {
  // Feature: the-wrapping, Property 7: Question selection yields distinct, deterministic order
  // **Validates: Requirements 6.1, 19.3**
  it('returns 10 distinct in-range indices, identical for the same seed and pack', () => {
    fc.assert(
      fc.property(fc.integer(), fc.integer({ min: 10, max: 60 }), (seed, n) => {
        const pack = makePack(n)
        const a = selectQuestions(pack, createRng(seed), 10).value
        const b = selectQuestions(pack, createRng(seed), 10).value
        expect(a).toHaveLength(10)
        expect(new Set(a).size).toBe(10)
        for (const i of a) {
          expect(Number.isInteger(i)).toBe(true)
          expect(i).toBeGreaterThanOrEqual(0)
          expect(i).toBeLessThan(n)
        }
        expect(b).toEqual(a)
      }),
      { numRuns: 100 },
    )
  })
})
