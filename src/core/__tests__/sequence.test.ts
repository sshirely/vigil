import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { createRng } from '../rng'
import { generateSequence, pressPad } from '../sequence'

describe('sequence', () => {
  it('generates 5 pads in 0..3, deterministically', () => {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        const a = generateSequence(createRng(seed), 5).value
        const b = generateSequence(createRng(seed), 5).value
        expect(a).toEqual(b)
        expect(a.sequence).toHaveLength(5)
        expect(a.sequence.every((p) => p >= 0 && p <= 3)).toBe(true)
      }),
    )
  })

  it('solves on correct entry and ignores later presses', () => {
    const s0 = generateSequence(createRng(1), 5).value
    let s = s0
    for (const p of s0.sequence) s = pressPad(s, p).state
    expect(s.solved).toBe(true)
    const after = pressPad(s, (s0.sequence[0] + 1) % 4)
    expect(after.state).toBe(s)
    expect(after.mistake).toBe(false)
  })

  it('a wrong press is one mistake and resets progress, keeping the sequence', () => {
    const s0 = generateSequence(createRng(2), 5).value
    const afterOne = pressPad(s0, s0.sequence[0]).state
    expect(afterOne.progress).toBe(1)
    const wrong = (s0.sequence[1] + 1) % 4
    const r = pressPad(afterOne, wrong)
    expect(r.mistake).toBe(true)
    expect(r.state.mistakes).toBe(1)
    expect(r.state.progress).toBe(0)
    expect(r.state.sequence).toEqual(s0.sequence)
    expect(r.state.solved).toBe(false)
  })
})
