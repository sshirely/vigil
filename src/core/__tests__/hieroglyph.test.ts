import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { HIEROGLYPHS } from '../clue'
import { createRng } from '../rng'
import { dealCards, flip } from '../hieroglyph'

describe('hieroglyph match', () => {
  it('deals 12 cards, each symbol exactly twice, deterministically', () => {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        const a = dealCards(createRng(seed)).value
        const b = dealCards(createRng(seed)).value
        expect(a).toEqual(b)
        expect(a.cards).toHaveLength(12)
        for (const h of HIEROGLYPHS) expect(a.cards.filter((c) => c.symbol === h)).toHaveLength(2)
      }),
    )
  })

  it('matches pairs, counts mistakes, ignores invalid flips, solves', () => {
    let s = dealCards(createRng(3)).value
    const first = s.cards[0]
    const other = s.cards.find((c) => c.id !== 0 && c.symbol !== first.symbol)!
    const twin = s.cards.find((c) => c.id !== 0 && c.symbol === first.symbol)!

    s = flip(s, 0).state
    expect(flip(s, 0).state).toBe(s)
    const bad = flip(s, other.id)
    expect(bad.mistake).toBe(true)
    expect(bad.state.mistakes).toBe(1)
    expect(bad.state.cards.every((c) => !c.faceUp)).toBe(true)
    s = bad.state

    s = flip(s, 0).state
    const good = flip(s, twin.id)
    expect(good.mistake).toBe(false)
    expect(good.state.mistakes).toBe(1)
    s = good.state
    expect(flip(s, 0).state).toBe(s)

    for (const sym of HIEROGLYPHS) {
      const ids = s.cards.filter((c) => c.symbol === sym && !c.matched).map((c) => c.id)
      if (ids.length) {
        s = flip(s, ids[0]).state
        s = flip(s, ids[1]).state
      }
    }
    expect(s.solved).toBe(true)
  })
})
