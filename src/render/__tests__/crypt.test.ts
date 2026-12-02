import { describe, it, expect } from 'vitest'
import { computeCryptParams } from '../crypt'

const base = { timeMs: 12345, eyesOpen: 1 }

describe('computeCryptParams', () => {
  it('grain, vignette and coverage do not decrease with wrap', () => {
    let prev = computeCryptParams({ ...base, wrap: 0 })
    for (let w = 1; w <= 100; w++) {
      const cur = computeCryptParams({ ...base, wrap: w })
      expect(cur.grain).toBeGreaterThanOrEqual(prev.grain)
      expect(cur.vignette).toBeGreaterThanOrEqual(prev.vignette)
      expect(cur.bandageCoverage).toBeGreaterThanOrEqual(prev.bandageCoverage)
      prev = cur
    }
  })

  it('half_wrapped has the strongest horror before sealed', () => {
    const h = computeCryptParams({ ...base, wrap: 60 }).horror
    for (const w of [0, 30, 80]) expect(h).toBeGreaterThan(computeCryptParams({ ...base, wrap: w }).horror)
  })

  it('reducedMotion and calmMode remove shake and flicker', () => {
    for (const opt of [{ reducedMotion: true }, { calmMode: true }]) {
      const p = computeCryptParams({ ...base, wrap: 60, ...opt })
      expect(p.shakePx).toBe(0)
      expect(p.flicker).toBe(1)
    }
    expect(computeCryptParams({ ...base, wrap: 60, reducedMotion: true }).fogDrift).toBe(0)
  })

  it('clamps eyesOpen and does not mutate input', () => {
    const input = Object.freeze({ ...base, wrap: 50, eyesOpen: 3 })
    expect(computeCryptParams(input).eyesOpen).toBe(1)
    expect(computeCryptParams({ ...input, eyesOpen: NaN }).eyesOpen).toBe(0)
  })
})
