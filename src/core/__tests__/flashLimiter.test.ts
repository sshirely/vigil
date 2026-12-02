import { describe, expect, it } from 'vitest'
import { canFlash, createFlashGate, recordFlash, tryFlash } from '../flashLimiter'

describe('flashLimiter', () => {
  it('allows up to 2 flashes per second, then blocks', () => {
    let h: number[] = []
    const a = tryFlash(h, 0)
    h = a.history
    const b = tryFlash(h, 100)
    h = b.history
    const c = tryFlash(h, 200)
    expect([a.allowed, b.allowed, c.allowed]).toEqual([true, true, false])
    expect(c.history).toEqual([0, 100])
  })

  it('window is half-open: t and t+1000 are different windows', () => {
    expect(canFlash([0, 500], 999)).toBe(false)
    expect(canFlash([0, 500], 1000)).toBe(true)
  })

  it('recordFlash prunes old entries', () => {
    expect(recordFlash([0, 5000], 5500)).toEqual([5000, 5500])
  })

  it('never accepts more than 2 in any 1s window under dense requests', () => {
    const gate = createFlashGate()
    const accepted: number[] = []
    for (let t = 0; t < 10000; t += 7) if (gate.request(t)) accepted.push(t)
    for (const s of accepted) expect(accepted.filter((t) => t >= s && t < s + 1000).length).toBeLessThanOrEqual(2)
    expect(accepted.length).toBeGreaterThan(0)
  })

  it('rejects non-finite time', () => {
    expect(canFlash([], NaN)).toBe(false)
  })
})
