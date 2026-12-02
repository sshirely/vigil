import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { validatePack, parsePack } from '../pack'

// Feature: the-wrapping, Property 28: Pack validation accepts only well-formed packs and never throws
// **Validates: Requirements 15.1, 15.3, 15.4, 15.5**

const nes = (v: unknown): boolean => typeof v === 'string' && v.trim().length > 0

/** Independent oracle for validity. */
function oracle(raw: unknown): boolean {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return false
  const o = raw as Record<string, unknown>
  if (!nes(o.title)) return false
  const qs = o.questions
  if (!Array.isArray(qs) || qs.length < 10 || qs.length > 200) return false
  return qs.every((q) => {
    if (typeof q !== 'object' || q === null || Array.isArray(q)) return false
    const x = q as Record<string, unknown>
    if (x.id !== undefined && typeof x.id !== 'string') return false
    return (
      nes(x.text) &&
      Array.isArray(x.options) &&
      x.options.length === 4 &&
      x.options.every(nes) &&
      typeof x.correctIndex === 'number' &&
      Number.isInteger(x.correctIndex) &&
      x.correctIndex >= 0 &&
      x.correctIndex <= 3
    )
  })
}

const word = fc.string({ minLength: 1, maxLength: 12 }).filter((s) => s.trim().length > 0)
const questionArb = fc.record({
  text: word,
  options: fc.tuple(word, word, word, word).map((t) => [...t]),
  correctIndex: fc.integer({ min: 0, max: 3 }),
})
const packArb = fc.record({
  title: word,
  questions: fc.array(questionArb, { minLength: 10, maxLength: 30 }),
})

const junk = fc.oneof(
  fc.constant(undefined),
  fc.constant(null),
  fc.constant(''),
  fc.constant('   '),
  fc.integer(),
  fc.double({ noNaN: false }),
  fc.boolean(),
  fc.string(),
  fc.array(fc.string(), { maxLength: 5 }),
  fc.constant({}),
)

const mutatedArb = fc
  .tuple(packArb, fc.nat(), junk, fc.constantFrom('title', 'questions', 'text', 'options', 'correctIndex', 'option0', 'drop', 'truncate', 'extend'))
  .map(([pack, idx, bad, kind]) => {
    const p = JSON.parse(JSON.stringify(pack)) as { title: unknown; questions: any[] }
    const i = idx % p.questions.length
    switch (kind) {
      case 'title': p.title = bad; break
      case 'questions': (p as any).questions = bad; break
      case 'text': p.questions[i].text = bad; break
      case 'options': p.questions[i].options = bad; break
      case 'correctIndex': p.questions[i].correctIndex = bad; break
      case 'option0': p.questions[i].options[0] = bad; break
      case 'drop': p.questions[i].options.pop(); break
      case 'truncate': p.questions = p.questions.slice(0, 9); break
      case 'extend': p.questions = Array.from({ length: 201 }, () => p.questions[0]); break
    }
    return p as unknown
  })

describe('Property 28: Pack validation accepts only well-formed packs and never throws', () => {
  it('never throws and matches the oracle on arbitrary JSON values', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (v) => {
        const r = validatePack(v)
        expect(r.valid).toBe(oracle(v))
        expect(Array.isArray(r.errors)).toBe(true)
      }),
      { numRuns: 200 },
    )
  })

  it('never throws on arbitrary values (fc.anything)', () => {
    fc.assert(
      fc.property(fc.anything(), (v) => {
        const r = validatePack(v)
        expect(typeof r.valid).toBe('boolean')
        expect(r.valid).toBe(oracle(v))
      }),
      { numRuns: 200 },
    )
  })

  it('accepts every well-formed pack', () => {
    fc.assert(
      fc.property(packArb, (p) => {
        const r = validatePack(p)
        expect(r.valid).toBe(true)
        expect(r.errors).toEqual([])
        expect(r.pack?.questions.length).toBe(p.questions.length)
      }),
      { numRuns: 100 },
    )
  })

  it('agrees with the oracle for valid packs with one mutated field', () => {
    fc.assert(
      fc.property(mutatedArb, (v) => {
        const r = validatePack(v)
        expect(r.valid).toBe(oracle(v))
        if (!r.valid) expect(r.errors.length).toBeGreaterThan(0)
      }),
      { numRuns: 300 },
    )
  })

  it('parsePack never throws on arbitrary strings', () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.string({ unit: 'binary' }), fc.jsonValue().map((v) => JSON.stringify(v))), (s) => {
        const r = parsePack(s)
        expect(typeof r.valid).toBe('boolean')
        expect(Array.isArray(r.errors)).toBe(true)
      }),
      { numRuns: 200 },
    )
  })
})
