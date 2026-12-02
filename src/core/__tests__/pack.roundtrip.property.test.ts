import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { parsePack, serializePack } from '../pack'
import type { QuizPack } from '../quiz'

// Non-blank strings, mixing ASCII, unicode, quotes, escapes and odd characters.
const oddString = (max: number) =>
  fc
    .oneof(
      fc.string({ unit: 'grapheme', minLength: 1, maxLength: max }),
      fc.string({ unit: 'binary', minLength: 1, maxLength: max }),
      fc.constantFrom('héllo "quoted" \\ back\\slash', '日本語 🕯️ emoji', '<script>alert(1)</script>', 'line\nbreak\ttab', '\u2028\u2029 sep'),
    )
    .filter((s) => s.trim().length > 0)

const questionArb = fc.record({
  id: oddString(20),
  text: oddString(120),
  options: fc
    .tuple(oddString(60), oddString(60), oddString(60), oddString(60))
    .map((t) => [...t] as [string, string, string, string]),
  correctIndex: fc.constantFrom<0 | 1 | 2 | 3>(0, 1, 2, 3),
})

const packArb: fc.Arbitrary<QuizPack> = fc.record({
  title: oddString(60),
  questions: fc.array(questionArb, { minLength: 10, maxLength: 40 }),
})

describe('pack serialization', () => {
  // Feature: the-wrapping, Property 29: Pack serialization round-trips
  // **Validates: Requirements 15.8**
  it('Feature: the-wrapping, Property 29: Pack serialization round-trips', () => {
    fc.assert(
      fc.property(packArb, (pack) => {
        const text = serializePack(pack)
        const result = parsePack(text)
        expect(result.valid).toBe(true)
        expect(result.pack).toEqual(pack)
      }),
      { numRuns: 100 },
    )
  })
})
