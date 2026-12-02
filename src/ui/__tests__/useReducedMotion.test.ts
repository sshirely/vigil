import { describe, expect, it } from 'vitest'
import { computeCryptParams } from '../../render/crypt'
import { computePyramidParams } from '../../render/pyramid'
import { endingStageAt, endingStagedDurationMs, FADE_MS } from '../endingLogic'
import { REDUCED_FADE_FACTOR, REDUCED_MOTION_QUERY, fadeDurationMs, readReducedMotion } from '../useReducedMotion'

describe('readReducedMotion', () => {
  it('reads matches from the reduce query', () => {
    let asked = ''
    const mm = (q: string) => ((asked = q), { matches: true })
    expect(readReducedMotion(mm)).toBe(true)
    expect(asked).toBe(REDUCED_MOTION_QUERY)
    expect(readReducedMotion(() => ({ matches: false }))).toBe(false)
  })
  it('is false when matchMedia is missing or throws', () => {
    expect(readReducedMotion(undefined)).toBe(false)
    expect(
      readReducedMotion(() => {
        throw new Error('x')
      }),
    ).toBe(false)
  })
})

describe('fadeDurationMs', () => {
  it('slows fades under reduced motion', () => {
    expect(fadeDurationMs(1500, false)).toBe(1500)
    expect(fadeDurationMs(1500, true)).toBe(1500 * REDUCED_FADE_FACTOR)
  })
  it('stretches the ending fade stage', () => {
    const fade = fadeDurationMs(FADE_MS, true)
    const start = endingStagedDurationMs(0, fade) - fade
    expect(endingStageAt(start + FADE_MS, 0, fade)).toEqual({ kind: 'fade', progress: 0.5 })
    expect(endingStageAt(start + FADE_MS, 0).kind).toBe('results')
  })
})

describe('reduced motion render params', () => {
  it('crypt: no shake/flicker/drift, grain and vignette still scale with wrap', () => {
    const at = (wrap: number, timeMs = 5000) => computeCryptParams({ wrap, timeMs, eyesOpen: 1, reducedMotion: true })
    const lo = at(10)
    const hi = at(90)
    expect(hi.shakePx).toBe(0)
    expect(hi.flicker).toBe(1)
    expect(hi.fogDrift).toBe(0)
    expect(hi.grain).toBeGreaterThan(lo.grain)
    expect(hi.vignette).toBeGreaterThan(lo.vignette)
    expect(at(90, 1).grain).toBe(at(90, 9999).grain)
  })
  it('pyramid: static under reduced motion', () => {
    const p = computePyramidParams({ ghost: 95, water: 40, timeMs: 777, chamber: 'cards', reducedMotion: true, calmMode: false })
    expect(p.shakePx).toBe(0)
    expect(p.torchFlicker).toBe(1)
    expect(p.wavePx).toBe(0)
  })
})

describe('reduced motion: Req 3.5 / 3.6 gaps', () => {
  const TIMES = [0, 1, 777, 5000, 123456]
  const WRAPS = [0, 10, 30, 50, 70, 90, 100]

  it('fade doubles and the reduce query is the standard media query', () => {
    expect(REDUCED_FADE_FACTOR).toBe(2)
    expect(fadeDurationMs(800, true)).toBe(1600)
    expect(REDUCED_MOTION_QUERY).toBe('(prefers-reduced-motion: reduce)')
  })

  it('crypt: shake 0, flicker 1, fogDrift 0 at every wrap and time', () => {
    for (const wrap of WRAPS)
      for (const timeMs of TIMES) {
        const p = computeCryptParams({ wrap, timeMs, eyesOpen: 1, reducedMotion: true })
        expect(p.shakePx).toBe(0)
        expect(p.flicker).toBe(1)
        expect(p.fogDrift).toBe(0)
      }
  })

  it('crypt: grain and vignette rise monotonically with wrap', () => {
    const ps = WRAPS.map((wrap) => computeCryptParams({ wrap, timeMs: 5000, eyesOpen: 1, reducedMotion: true }))
    for (let i = 1; i < ps.length; i++) {
      expect(ps[i].grain).toBeGreaterThanOrEqual(ps[i - 1].grain)
      expect(ps[i].vignette).toBeGreaterThanOrEqual(ps[i - 1].vignette)
    }
    expect(ps[ps.length - 1].grain).toBeGreaterThan(ps[0].grain)
    expect(ps[ps.length - 1].vignette).toBeGreaterThan(ps[0].vignette)
  })

  it('crypt: grain and vignette match the non-reduced amplitude and do not vary with time', () => {
    for (const wrap of WRAPS) {
      const normal = computeCryptParams({ wrap, timeMs: 5000, eyesOpen: 1, reducedMotion: false })
      for (const timeMs of TIMES) {
        const r = computeCryptParams({ wrap, timeMs, eyesOpen: 1, reducedMotion: true })
        expect(r.grain).toBe(normal.grain)
        expect(r.vignette).toBe(normal.vignette)
      }
    }
  })

  it('pyramid: shake 0, torchFlicker 1, wave 0 at every ghost level and time', () => {
    for (const ghost of [0, 50, 71, 95, 100])
      for (const timeMs of TIMES) {
        const p = computePyramidParams({ ghost, water: 40, timeMs, chamber: 'final', reducedMotion: true, calmMode: false })
        expect(p.shakePx).toBe(0)
        expect(p.torchFlicker).toBe(1)
        expect(p.wavePx).toBe(0)
        expect(p.ghostBob).toBe(0)
      }
  })

  it('pyramid: ghost proximity still scales with ghost and ignores time (Req 3.6)', () => {
    const at = (ghost: number, timeMs = 100) =>
      computePyramidParams({ ghost, water: 40, timeMs, chamber: 'cards', reducedMotion: true, calmMode: false })
    expect(at(80).ghostProximity).toBeGreaterThan(at(20).ghostProximity)
    expect(at(80, 1).ghostProximity).toBe(at(80, 99999).ghostProximity)
    const normal = computePyramidParams({ ghost: 80, water: 40, timeMs: 100, chamber: 'cards', reducedMotion: false, calmMode: false })
    expect(at(80).ghostProximity).toBe(normal.ghostProximity)
  })

  it('readReducedMotion is safe without window.matchMedia (default argument)', () => {
    expect(() => readReducedMotion()).not.toThrow()
    expect(typeof readReducedMotion()).toBe('boolean')
  })
})
