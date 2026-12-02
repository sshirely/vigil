import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { HIEROGLYPHS } from '../clue'
import { createRng } from '../rng'
import { layoutPedestals, choosePedestal } from '../pedestal'

describe('pedestal', () => {
  it('lays out 4 distinct symbols including the clue', () => {
    fc.assert(
      fc.property(fc.integer(), fc.constantFrom(...HIEROGLYPHS), (seed, clue) => {
        const { value } = layoutPedestals(createRng(seed), clue)
        expect(value.pedestals).toHaveLength(4)
        expect(new Set(value.pedestals).size).toBe(4)
        expect(value.pedestals.filter((p) => p === clue)).toHaveLength(1)
      }),
    )
  })

  it('correct choice solves; wrong choice is a mistake; solved is final', () => {
    const { value } = layoutPedestals(createRng(7), 'eye')
    const good = value.pedestals.indexOf('eye')
    const bad = (good + 1) % 4
    const m = choosePedestal(value, bad)
    expect(m.mistake).toBe(true)
    expect(m.state.mistakes).toBe(1)
    expect(m.state.solved).toBe(false)
    const s = choosePedestal(m.state, good)
    expect(s.state.solved).toBe(true)
    expect(s.mistake).toBe(false)
    const after = choosePedestal(s.state, bad)
    expect(after.state).toBe(s.state)
    expect(after.mistake).toBe(false)
  })
})
