// @vitest-environment node
import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { scarePolicy, soundAllowed } from '../scarePolicy'

// Feature: the-wrapping, Property 32: Calm Mode disables scares and halves the stinger
describe('Property 32: Calm Mode disables scares and halves the stinger', () => {
  /** **Validates: Requirements 3.1, 3.2, 3.3** */
  it('with Calm Mode on, scares are off and the stinger is at most half', () => {
    fc.assert(
      fc.property(fc.boolean(), (trigger) => {
        const calm = scarePolicy(true, trigger)
        const normal = scarePolicy(false, trigger)
        expect(calm.jumpScare).toBe(false)
        expect(calm.strobe).toBe(false)
        expect(calm.shake).toBe(false)
        expect(calm.stingerGain).toBeLessThanOrEqual(normal.stingerGain / 2)
        expect(soundAllowed('scream', true)).toBe(false)
      }),
      { numRuns: 100 },
    )
  })

  it('with Calm Mode off, jumpScare follows the triggering event', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.string(), (trigger, sound) => {
        expect(scarePolicy(false, trigger).jumpScare).toBe(trigger)
        expect(soundAllowed(sound, false)).toBe(true)
      }),
      { numRuns: 100 },
    )
  })
})
