import { describe, expect, it } from 'vitest'
import {
  act2GameOverCopy,
  act2LoopLevels,
  exitProgressText,
  exitSecondsRemaining,
  isAct2Active,
  isStepKey,
} from '../finalRoomLogic'

const key = (k: string, extra = {}) => ({ key: k, ctrlKey: false, metaKey: false, altKey: false, repeat: false, ...extra })

describe('finalRoomLogic', () => {
  it('formats progress text', () => {
    expect(exitProgressText(0)).toBe('step 0 of 12')
    expect(exitProgressText(5)).toBe('step 5 of 12')
    expect(exitProgressText(99)).toBe('step 12 of 12')
  })
  it('rounds remaining seconds up and floors at 0', () => {
    expect(exitSecondsRemaining(0)).toBe(10)
    expect(exitSecondsRemaining(9100)).toBe(1)
    expect(exitSecondsRemaining(20000)).toBe(0)
  })
  it('accepts Space and ArrowRight only, unmodified and not repeated', () => {
    expect(isStepKey(key(' '))).toBe(true)
    expect(isStepKey(key('ArrowRight'))).toBe(true)
    expect(isStepKey(key('ArrowLeft'))).toBe(false)
    expect(isStepKey(key(' ', { repeat: true }))).toBe(false)
    expect(isStepKey(key(' ', { ctrlKey: true }))).toBe(false)
  })
  it('keeps loop levels within 0..1 and rising with meters', () => {
    const lo = act2LoopLevels(0, 0)
    const hi = act2LoopLevels(100, 100)
    for (const v of [...Object.values(lo), ...Object.values(hi)]) expect(v).toBeGreaterThanOrEqual(0)
    for (const v of Object.values(hi)) expect(v).toBeLessThanOrEqual(1)
    expect(hi.footsteps).toBeGreaterThan(lo.footsteps)
    expect(hi.waterBubbling).toBeGreaterThan(lo.waterBubbling)
  })
  it('identifies active phases and game over copy', () => {
    expect(isAct2Active('exitRun')).toBe(true)
    expect(isAct2Active('caught')).toBe(false)
    expect(act2GameOverCopy('caught').title).not.toBe(act2GameOverCopy('drowned').title)
  })
})
