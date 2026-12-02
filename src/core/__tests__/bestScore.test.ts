import { describe, it, expect } from 'vitest'
import { nextBestScore, readBestScore } from '../bestScore'

describe('readBestScore', () => {
  it('parses numeric strings and numbers', () => {
    expect(readBestScore('120')).toBe(120)
    expect(readBestScore(45)).toBe(45)
    expect(readBestScore('0')).toBe(0)
  })
  it('returns 0 for missing, non-numeric, negative, NaN, Infinity', () => {
    for (const v of [null, undefined, '', 'abc', '12abc', '-5', -5, NaN, Infinity, '{}', {}, [], true]) {
      expect(readBestScore(v)).toBe(0)
    }
  })
})

describe('nextBestScore', () => {
  it('returns the greater value', () => {
    expect(nextBestScore(10, 20)).toBe(20)
    expect(nextBestScore(30, 20)).toBe(30)
  })
  it('sanitizes invalid inputs to 0', () => {
    expect(nextBestScore(NaN, 5)).toBe(5)
    expect(nextBestScore(5, -1)).toBe(5)
    expect(nextBestScore(-3, Infinity)).toBe(0)
  })
})
