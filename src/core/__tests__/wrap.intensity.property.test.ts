import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { intensityOf } from '../wrap'

// Feature: the-wrapping, Property 3: Intensity profile is monotone and strictly increasing across stage boundaries
// **Validates: Requirements 5.3, 5.4**

const FIELDS = ['grain', 'vignette', 'heartbeatHz', 'bandageCoverage'] as const
const STAGE_STARTS = [0, 25, 50, 75, 100]

describe('Property 3: intensity monotonicity', () => {
  it('every field is non-decreasing in wrap level', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 100, noNaN: true }),
        fc.double({ min: 0, max: 100, noNaN: true }),
        (x, y) => {
          const a = Math.min(x, y)
          const b = Math.max(x, y)
          const ia = intensityOf(a)
          const ib = intensityOf(b)
          for (const f of FIELDS) expect(ia[f]).toBeLessThanOrEqual(ib[f])
        },
      ),
      { numRuns: 200 },
    )
  })

  it('lowest level of each stage has a strictly greater field than the previous stage lowest level', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: STAGE_STARTS.length - 1 }), (i) => {
        const prev = intensityOf(STAGE_STARTS[i - 1])
        const cur = intensityOf(STAGE_STARTS[i])
        expect(FIELDS.some((f) => cur[f] > prev[f])).toBe(true)
      }),
      { numRuns: 100 },
    )
  })
})
