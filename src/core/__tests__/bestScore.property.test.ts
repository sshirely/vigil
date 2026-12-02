import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { nextBestScore, readBestScore } from '../bestScore'

// Feature: the-wrapping, Property 27: Best score only increases, and invalid stored values are treated as zero
// **Validates: Requirements 14.7, 14.8**
describe('Property 27: Best score only increases, and invalid stored values are treated as zero', () => {
  it('nextBestScore returns the greater of current and new score', () => {
    fc.assert(
      fc.property(fc.nat(100000), fc.nat(100000), (current, score) => {
        const next = nextBestScore(current, score)
        expect(next).toBe(Math.max(current, score))
        expect(next).toBeGreaterThanOrEqual(current)
      }),
      { numRuns: 100 },
    )
  })

  it('readBestScore returns 0 for missing, non-numeric or negative values', () => {
    expect(readBestScore(null)).toBe(0)
    expect(readBestScore(undefined)).toBe(0)
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constantFrom<unknown>(null, undefined, NaN, Infinity, -Infinity, 'abc', ''),
          fc.integer({ min: -100000, max: -1 }),
          fc.integer({ min: -100000, max: -1 }).map(String),
          fc.string().filter((s) => !/^\s*\d+(\.\d+)?\s*$/.test(s)),
        ),
        (raw) => readBestScore(raw) === 0,
      ),
      { numRuns: 100 },
    )
  })

  it('readBestScore never throws and always returns a non-negative finite number', () => {
    fc.assert(
      fc.property(fc.anything(), (raw) => {
        const result = readBestScore(raw)
        expect(Number.isFinite(result)).toBe(true)
        expect(result).toBeGreaterThanOrEqual(0)
      }),
      { numRuns: 200 },
    )
  })

  it('readBestScore round-trips valid non-negative integers', () => {
    fc.assert(
      fc.property(fc.nat(1000000), (n) => {
        expect(readBestScore(n)).toBe(n)
        expect(readBestScore(String(n))).toBe(n)
      }),
      { numRuns: 100 },
    )
  })
})
