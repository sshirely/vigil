import { describe, it, expect } from 'vitest'
import * as fc from 'fast-check'
import { tryFlash, createFlashGate } from '../flashLimiter'

// Sorted non-decreasing integer ms timestamps, with dense clusters to stress the window.
const timestamps = fc
  .array(fc.integer({ min: 0, max: 5000 }), { maxLength: 80 })
  .map((a) => [...a].sort((x, y) => x - y))

function maxInAnyWindow(accepted: number[]): number {
  let max = 0
  for (const start of accepted) {
    // The densest [t, t+1000) window can always be anchored at an accepted flash.
    const count = accepted.filter((t) => t >= start && t < start + 1000).length
    max = Math.max(max, count)
  }
  return max
}

describe('Feature: the-wrapping, Property 33: Flash limiter never allows more than the configured rate', () => {
  it('tryFlash accepts at most 2 flashes in any sliding 1-second window', () => {
    // **Validates: Requirements 3.4**
    fc.assert(
      fc.property(timestamps, (times) => {
        let history: number[] = []
        const accepted: number[] = []
        for (const t of times) {
          const r = tryFlash(history, t)
          history = r.history
          if (r.allowed) accepted.push(t)
        }
        expect(maxInAnyWindow(accepted)).toBeLessThanOrEqual(2)
      }),
      { numRuns: 200 },
    )
  })

  it('createFlashGate accepts at most 2 flashes in any sliding 1-second window', () => {
    // **Validates: Requirements 3.4**
    fc.assert(
      fc.property(timestamps, (times) => {
        const gate = createFlashGate()
        const accepted = times.filter((t) => gate.request(t))
        expect(maxInAnyWindow(accepted)).toBeLessThanOrEqual(2)
      }),
      { numRuns: 200 },
    )
  })
})
