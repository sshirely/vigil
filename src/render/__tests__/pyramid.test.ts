import { describe, it, expect } from 'vitest'
import { computePyramidParams } from '../pyramid'
import { gaugeValue } from '../../ui/Gauges'

const base = { ghost: 95, water: 40, timeMs: 777, chamber: 'cards' as const, reducedMotion: false, calmMode: false }

describe('computePyramidParams', () => {
  it('clamps and maps meters', () => {
    const p = computePyramidParams({ ...base, ghost: 150, water: -5 })
    expect(p.ghost).toBe(100)
    expect(p.water).toBe(0)
    expect(p.waterFraction).toBe(0)
  })
  it('water and ghost proximity rise monotonically', () => {
    let prev = computePyramidParams({ ...base, ghost: 0, water: 0 })
    for (let v = 1; v <= 100; v++) {
      const cur = computePyramidParams({ ...base, ghost: v, water: v })
      expect(cur.waterFraction).toBeGreaterThanOrEqual(prev.waterFraction)
      expect(cur.ghostProximity).toBeGreaterThanOrEqual(prev.ghostProximity)
      prev = cur
    }
  })
  it('animates when motion allowed', () => {
    const p = computePyramidParams(base)
    expect(p.isStatic).toBe(false)
    expect(p.wavePx).not.toBe(0)
  })
  it.each([{ reducedMotion: true }, { calmMode: true }])('is static with %o', (o) => {
    for (const timeMs of [0, 123, 9999]) {
      const p = computePyramidParams({ ...base, ...o, timeMs })
      expect(p.shakePx).toBe(0)
      expect(p.wavePx).toBe(0)
      expect(p.ghostBob).toBe(0)
    }
  })
  it('reduced motion has no flicker', () => {
    expect(computePyramidParams({ ...base, reducedMotion: true }).torchFlicker).toBe(1)
  })
})

describe('gaugeValue', () => {
  it('rounds down and clamps', () => {
    expect(gaugeValue(20.9)).toBe(20)
    expect(gaugeValue(120)).toBe(100)
    expect(gaugeValue(NaN)).toBe(0)
  })
})
