import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { breathGain, footstepGain, bubbleGain } from '../audioMap'

// Feature: the-wrapping, Property 22: Breath, footstep and bubbling gain never decrease as their driving meter rises
// **Validates: Requirements 12.8, 12.9**
describe('Feature: the-wrapping, Property 22: Breath, footstep and bubbling gain never decrease as their driving meter rises', () => {
  const meter = fc.double({ min: 0, max: 100, noNaN: true })
  const ordered = fc.tuple(meter, meter).map(([x, y]) => (x <= y ? [x, y] : [y, x]) as [number, number])

  it('breath and footstep gain are non-decreasing in ghost', () => {
    fc.assert(
      fc.property(ordered, ([a, b]) => {
        expect(breathGain(a)).toBeLessThanOrEqual(breathGain(b))
        expect(footstepGain(a)).toBeLessThanOrEqual(footstepGain(b))
      }),
      { numRuns: 200 },
    )
  })

  it('bubble gain is non-decreasing in water', () => {
    fc.assert(
      fc.property(ordered, ([a, b]) => {
        expect(bubbleGain(a)).toBeLessThanOrEqual(bubbleGain(b))
      }),
      { numRuns: 200 },
    )
  })
})
