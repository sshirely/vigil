import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { pickWrongLogSample } from '../ending'
import type { WrongLogEntry } from '../act1'

const mk = (n: number): WrongLogEntry[] =>
  Array.from({ length: n }, (_, i) => ({ questionText: `q${i}` }) as unknown as WrongLogEntry)

// Feature: the-wrapping, Property 25: Wrong log sample is a bounded, order-preserving prefix-equivalent subset
describe('Feature: the-wrapping, Property 25: Wrong log sample is a bounded, order-preserving prefix-equivalent subset', () => {
  it('**Validates: Requirements 14.3** returns min(3,n) ordered entries from the log (with seed)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 30 }), fc.integer(), (n, seed) => {
        const log = mk(n)
        const out = pickWrongLogSample(log, seed)
        expect(out).toHaveLength(Math.min(3, n))
        const idx = out.map((e) => log.indexOf(e))
        expect(idx.every((i) => i >= 0)).toBe(true)
        for (let i = 1; i < idx.length; i++) expect(idx[i]).toBeGreaterThan(idx[i - 1])
        if (n === 0) expect(out).toEqual([])
      }),
      { numRuns: 100 },
    )
  })

  it('**Validates: Requirements 14.3** returns min(3,n) ordered entries from the log (no rng)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 30 }), (n) => {
        const log = mk(n)
        const out = pickWrongLogSample(log)
        expect(out).toHaveLength(Math.min(3, n))
        expect(out).toEqual(log.slice(0, Math.min(3, n)))
      }),
      { numRuns: 100 },
    )
  })
})
