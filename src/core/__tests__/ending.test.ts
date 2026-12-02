import { describe, it, expect } from 'vitest'
import { computeScore, pickWrongLogSample } from '../ending'
import type { WrongLogEntry } from '../act1'

const mk = (n: number): WrongLogEntry[] =>
  Array.from({ length: n }, (_, i) => ({ questionText: `q${i}` }) as unknown as WrongLogEntry)

describe('pickWrongLogSample', () => {
  it('returns empty for empty log', () => {
    expect(pickWrongLogSample([])).toEqual([])
    expect(pickWrongLogSample([], 5)).toEqual([])
  })
  it('returns all when fewer than 3', () => {
    expect(pickWrongLogSample(mk(2), 1)).toEqual(mk(2))
  })
  it('returns 3 in original order, deterministic per seed', () => {
    const log = mk(8)
    const a = pickWrongLogSample(log, 42)
    expect(a).toHaveLength(3)
    expect(pickWrongLogSample(log, 42)).toEqual(a)
    const idx = a.map((e) => log.indexOf(e))
    expect(idx).toEqual([...idx].sort((x, y) => x - y))
    expect(pickWrongLogSample(log)).toEqual(log.slice(0, 3))
  })
})

describe('computeScore', () => {
  const base = { correctCount: 5, totalTimeMs: 100000, mistakes: 1 }
  it('is a non-negative integer', () => {
    const s = computeScore({ correctCount: 0, totalTimeMs: 1e9, mistakes: 99 })
    expect(s).toBe(0)
    expect(Number.isInteger(computeScore(base))).toBe(true)
  })
  it('does not decrease with more correct answers', () => {
    expect(computeScore({ ...base, correctCount: 6 })).toBeGreaterThanOrEqual(computeScore(base))
  })
  it('does not decrease with less time', () => {
    expect(computeScore({ ...base, totalTimeMs: 50000 })).toBeGreaterThanOrEqual(computeScore(base))
  })
})
