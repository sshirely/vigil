import { describe, expect, it } from 'vitest'
import pack from '../../data/defaultPack.json'
import { act1Step, createAct1State } from '../act1'
import { carryClue, HIEROGLYPHS, pickClue } from '../clue'
import { createRng } from '../rng'
import type { QuizPack } from '../quiz'

describe('pickClue', () => {
  it('is deterministic and always returns one of the 6 symbols', () => {
    expect(HIEROGLYPHS).toHaveLength(6)
    for (let seed = 0; seed < 200; seed++) {
      const a = pickClue(createRng(seed))
      const b = pickClue(createRng(seed))
      expect(a.value).toBe(b.value)
      expect(HIEROGLYPHS).toContain(a.value)
    }
  })
})

describe('Act1 clueId', () => {
  it('is stable through a run and carried unchanged', () => {
    let s = createAct1State(pack as unknown as QuizPack, 5)
    const id = s.clueId
    expect(HIEROGLYPHS).toContain(id)
    s = act1Step(s, { type: 'start' }).state
    for (let i = 0; i < 20 && s.phase !== 'survived' && s.phase !== 'sealed'; i++) {
      s = act1Step(s, { type: 'answer', index: 0 }).state
      expect(s.clueId).toBe(id)
      s = act1Step(s, { type: 'next' }).state
      s = act1Step(s, { type: 'tick', dtMs: 500 }).state
      expect(s.clueId).toBe(id)
    }
    expect(carryClue(s)).toBe(id)
  })
})
