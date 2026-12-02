import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { gameOverPresentation, SCARE_DURATION_MS, scarePolicy, soundAllowed } from '../scarePolicy'
import { stingerGain } from '../audioMap'

describe('gameOverPresentation', () => {
  it('uses the jump scare when Calm Mode is off', () => {
    expect(gameOverPresentation(false)).toEqual({ jumpScare: true, fade: false })
  })
  it('uses a fade to black when Calm Mode is on', () => {
    expect(gameOverPresentation(true)).toEqual({ jumpScare: false, fade: true })
  })
  it('keeps the scare to a single flash per second window', () => {
    expect(SCARE_DURATION_MS).toBeGreaterThan(500)
  })
})

describe('stingerGain', () => {
  it('is at most half in Calm Mode and full otherwise', () => {
    expect(stingerGain(true)).toBeLessThanOrEqual(0.5)
    expect(stingerGain(false)).toBe(1)
  })
})

describe('scarePolicy (Property 32)', () => {
  it('Calm Mode removes jump scare, strobe and shake and halves the stinger', () => {
    fc.assert(
      fc.property(fc.boolean(), (trigger) => {
        const p = scarePolicy(true, trigger)
        expect(p.jumpScare).toBe(false)
        expect(p.strobe).toBe(false)
        expect(p.shake).toBe(false)
        expect(p.stingerGain).toBeLessThanOrEqual(0.5 * scarePolicy(false, trigger).stingerGain)
      }),
    )
  })
  it('with Calm Mode off the jump scare follows the trigger', () => {
    fc.assert(
      fc.property(fc.boolean(), (trigger) => {
        expect(scarePolicy(false, trigger).jumpScare).toBe(trigger)
      }),
    )
    expect(scarePolicy(false, true)).toMatchObject({ strobe: true, shake: true, stingerGain: 1 })
  })
  it('skips the scream only in Calm Mode', () => {
    expect(soundAllowed('scream', true)).toBe(false)
    expect(soundAllowed('scream', false)).toBe(true)
    expect(soundAllowed('stinger', true)).toBe(true)
  })
})
