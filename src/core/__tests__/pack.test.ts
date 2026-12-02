import { describe, it, expect } from 'vitest'
import { validatePack, serializePack, parsePack } from '../pack'

const q = (i: number): Record<string, unknown> => ({
  text: `Question ${i}`,
  options: ['a', 'b', 'c', 'd'],
  correctIndex: i % 4,
})
const make = (n: number) => ({ title: 'T', questions: Array.from({ length: n }, (_, i) => q(i)) })

describe('pack', () => {
  it('accepts 10 and 200 questions, rejects 9 and 201', () => {
    expect(validatePack(make(10)).valid).toBe(true)
    expect(validatePack(make(200)).valid).toBe(true)
    expect(validatePack(make(9)).valid).toBe(false)
    expect(validatePack(make(201)).valid).toBe(false)
  })

  it('generates ids and round-trips', () => {
    const r = validatePack(make(10))
    expect(r.pack!.questions[6].id).toBe('q7')
    const back = parsePack(serializePack(r.pack!))
    expect(back.valid).toBe(true)
    expect(back.pack).toEqual(r.pack)
  })

  it('names question and field in errors', () => {
    const p = make(10) as { questions: Record<string, unknown>[] }
    p.questions[6].options = ['a', 'b']
    const r = validatePack(p)
    expect(r.errors).toContain('question 7: options must have exactly 4 entries')
    p.questions[6] = { ...q(7), correctIndex: 4 }
    expect(validatePack(p).errors[0]).toMatch(/^question 7: correctIndex/)
  })

  it('never throws on junk', () => {
    for (const v of [null, undefined, 5, 'x', [], {}, { title: 'a', questions: [null, 1] }]) {
      expect(validatePack(v).valid).toBe(false)
    }
  })

  it('rejects oversized and invalid JSON', () => {
    expect(parsePack('{nope').errors[0]).toMatch(/JSON/)
    expect(parsePack('x'.repeat(262145)).errors[0]).toMatch(/larger/)
  })
})
