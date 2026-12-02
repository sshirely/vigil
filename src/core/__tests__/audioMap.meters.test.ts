import { describe, it, expect } from 'vitest'
import { breathGain, footstepGain, bubbleGain } from '../audioMap'

describe('meter-driven gains', () => {
  const fns = [breathGain, footstepGain, bubbleGain]

  it('endpoints', () => {
    expect(breathGain(0)).toBeCloseTo(0.05)
    expect(breathGain(100)).toBeCloseTo(1)
    expect(footstepGain(0)).toBe(0)
    expect(footstepGain(100)).toBe(1)
    expect(bubbleGain(0)).toBe(0)
    expect(bubbleGain(100)).toBe(1)
  })

  it('clamps and handles NaN', () => {
    for (const f of fns) {
      expect(f(NaN)).toBe(f(0))
      expect(f(-50)).toBe(f(0))
      expect(f(500)).toBe(f(100))
    }
  })

  it('is monotonic within [0,1]', () => {
    for (const f of fns) {
      let prev = -1
      for (let v = 0; v <= 100; v += 5) {
        const y = f(v)
        expect(y).toBeGreaterThanOrEqual(prev)
        expect(y).toBeLessThanOrEqual(1)
        prev = y
      }
    }
  })
})
