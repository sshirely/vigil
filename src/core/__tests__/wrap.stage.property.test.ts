import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { stageOf, type WrapStage } from '../wrap'

const ORDER: WrapStage[] = ['clear', 'arms', 'half_wrapped', 'almost_sealed', 'sealed']

function expectedStage(w: number): WrapStage {
  if (w >= 100) return 'sealed'
  if (w >= 75) return 'almost_sealed'
  if (w >= 50) return 'half_wrapped'
  if (w >= 25) return 'arms'
  return 'clear'
}

const level = fc.double({ min: 0, max: 100, noNaN: true })

describe('wrap stage mapping', () => {
  // Feature: the-wrapping, Property 2: Wrap stage mapping is total and ordered
  // **Validates: Requirements 5.2**
  it('returns exactly one stage consistent with the bands', () => {
    fc.assert(
      fc.property(level, (w) => {
        const s = stageOf(w)
        expect(ORDER.filter((x) => x === s)).toHaveLength(1)
        expect(s).toBe(expectedStage(w))
      }),
      { numRuns: 200 },
    )
  })

  // Feature: the-wrapping, Property 2: Wrap stage mapping is total and ordered
  // **Validates: Requirements 5.2**
  it('never maps a lower level to a later stage than a higher level', () => {
    fc.assert(
      fc.property(level, level, (x, y) => {
        const a = Math.min(x, y)
        const b = Math.max(x, y)
        expect(ORDER.indexOf(stageOf(a))).toBeLessThanOrEqual(ORDER.indexOf(stageOf(b)))
      }),
      { numRuns: 200 },
    )
  })

  it('maps band boundaries to the expected stages', () => {
    expect([0, 24.99, 25, 49.99, 50, 74.99, 75, 99.99, 100].map(stageOf)).toEqual([
      'clear', 'clear', 'arms', 'arms', 'half_wrapped', 'half_wrapped',
      'almost_sealed', 'almost_sealed', 'sealed',
    ])
  })
})
