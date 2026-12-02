import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { act2Step, createAct2State, type Act2State } from '../act2'
import { HIEROGLYPHS } from '../clue'
import { CONFIG } from '../config'

// Feature: the-wrapping, Property 24: Final pedestal placement follows the same clue rule as Chamber 3
// **Validates: Requirements 13.1, 13.2, 13.3**

/** Drives chambers 1-3 with correct moves (no Mistakes) to reach the final room. */
function reachFinalRoom(clue: (typeof HIEROGLYPHS)[number], seed: number): Act2State {
  let s = createAct2State(clue, seed)
  // Chamber 1: flip matching pairs.
  for (const sym of HIEROGLYPHS) {
    const ids = s.hieroglyph.cards.filter((c) => c.symbol === sym).map((c) => c.id)
    for (const id of ids) s = act2Step(s, { type: 'flipCard', cardId: id }).state
  }
  expect(s.phase).toBe('chamber2')
  // Chamber 2: press the sequence.
  for (const pad of s.sequence.sequence) s = act2Step(s, { type: 'pressPad', pad }).state
  expect(s.phase).toBe('chamber3')
  // Chamber 3: choose the clue pedestal.
  const id = s.pedestal.pedestals.indexOf(clue)
  s = act2Step(s, { type: 'choosePedestal', id }).state
  expect(s.phase).toBe('finalRoom')
  return s
}

describe('Property 24: Final pedestal placement follows the same clue rule as Chamber 3', () => {
  it('clue pedestal starts the Exit_Run; any other registers one Mistake and leaves the coffin unplaced', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...HIEROGLYPHS),
        fc.integer({ min: 1, max: 1_000_000 }),
        fc.integer({ min: 0, max: 3 }),
        (clue, seed, pick) => {
          const s = reachFinalRoom(clue, seed)
          const fp = s.finalPedestal!
          // Layout: 4 distinct symbols, clue exactly once.
          expect(fp.pedestals).toHaveLength(4)
          expect(new Set(fp.pedestals).size).toBe(4)
          expect(fp.pedestals.filter((p) => p === clue)).toHaveLength(1)
          expect(s.coffinPlaced).toBe(false)

          const r = act2Step(s, { type: 'placeCoffin', id: pick }).state
          if (fp.pedestals[pick] === clue) {
            expect(r.phase).toBe('exitRun')
            expect(r.coffinPlaced).toBe(true)
            expect(r.mistakes).toBe(s.mistakes)
          } else {
            expect(r.phase).toBe('finalRoom')
            expect(r.coffinPlaced).toBe(false)
            expect(r.mistakes).toBe(s.mistakes + 1)
            expect(r.ghost).toBe(Math.min(CONFIG.METER_MAX, s.ghost + CONFIG.MISTAKE_GHOST_DELTA))
            expect(r.water).toBe(Math.min(CONFIG.METER_MAX, s.water + CONFIG.MISTAKE_WATER_DELTA))
          }
        },
      ),
      { numRuns: 150 },
    )
  })
})
