import { describe, it, expect } from 'vitest'
import samplePack from '../../data/samplePack.json'
import defaultPack from '../../data/defaultPack.json'
import type { QuizPack } from '../quiz'
import { CONFIG } from '../config'
import { parsePack, validatePack } from '../pack'
import { loadPackFromText } from '../../ui/packLoaderLogic'

const current = defaultPack as unknown as QuizPack
const sampleText = JSON.stringify(samplePack)

function mutated(fn: (p: any) => void): string {
  const p = JSON.parse(sampleText)
  fn(p)
  return JSON.stringify(p)
}

describe('sample pack', () => {
  it('passes parsePack and validatePack with at least 10 questions', () => {
    const r = parsePack(sampleText)
    expect(r.valid).toBe(true)
    expect(r.pack!.questions.length).toBeGreaterThanOrEqual(10)
    expect(validatePack(samplePack).valid).toBe(true)
  })

  it('loads through loadPackFromText with its title', () => {
    const r = loadPackFromText(sampleText, current)
    expect(r.ok).toBe(true)
    expect(r.title).toBe((samplePack as { title: string }).title)
    expect(r.pack).not.toBe(current)
    expect(r.errors).toEqual([])
  })
})

describe('malformed pasted packs', () => {
  const base = JSON.parse(sampleText)
  const cases: Array<[string, string, RegExp | null]> = [
    ['invalid JSON', '{not json', null],
    ['truncated JSON', sampleText.slice(0, Math.floor(sampleText.length / 2)), null],
    ['wrong types', JSON.stringify({ title: 5, questions: 'no' }), /title|questions/],
    [
      'question of wrong type',
      mutated((p) => {
        p.questions[2] = 'nope'
      }),
      /question 3/,
    ],
    ['9 questions', JSON.stringify({ ...base, questions: base.questions.slice(0, 9) }), /questions/],
    [
      '201 questions',
      JSON.stringify({
        ...base,
        questions: Array.from({ length: 201 }, (_, i) => base.questions[i % base.questions.length]),
      }),
      /questions/,
    ],
    [
      'option count 3',
      mutated((p) => {
        p.questions[3].options = p.questions[3].options.slice(0, 3)
      }),
      /question 4: options/,
    ],
    [
      'correctIndex 4',
      mutated((p) => {
        p.questions[4].correctIndex = 4
      }),
      /question 5: correctIndex/,
    ],
    [
      'oversize',
      mutated((p) => {
        p.questions[0].text = 'x'.repeat(CONFIG.MAX_PACK_BYTES + 1)
      }),
      /larger than 256 KB/,
    ],
  ]

  for (const [name, text, pattern] of cases) {
    it(`rejects ${name} without throwing and keeps the previous pack`, () => {
      let r!: ReturnType<typeof loadPackFromText>
      expect(() => {
        r = loadPackFromText(text, current)
      }).not.toThrow()
      expect(r.ok).toBe(false)
      expect(r.pack).toBe(current)
      expect(r.title).toBe(current.title)
      expect(r.errors.length).toBeGreaterThan(0)
      expect(r.errors.every((e) => e.length > 0)).toBe(true)
      if (pattern) expect(r.errors.join('\n')).toMatch(pattern)
    })
  }
})
