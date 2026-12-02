import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { toggleMute } from '../audioMap'

describe('audioMap mute', () => {
  it('Feature: the-wrapping, Property 31: Mute then unmute restores the prior gain', () => {
    // **Validates: Requirements 2.2, 2.3**
    fc.assert(
      fc.property(fc.double({ min: 0, max: 0.8, noNaN: true }), (gain) => {
        const muted = toggleMute(gain, false)
        expect(muted.muted).toBe(true)
        expect(muted.gain).toBe(0)
        const restored = toggleMute(muted.gain, true, muted.savedGain)
        expect(restored.muted).toBe(false)
        expect(restored.gain).toBe(gain)
      }),
      { numRuns: 100 },
    )
  })
})
