import { describe, expect, it } from 'vitest'
import { CONFIG } from '../config'
import { HIEROGLYPHS } from '../clue'
import { clueDisplayDone, clueDisplayRemainingMs, clueName } from '../clueDisplay'

describe('clue display timing (Req 10.4)', () => {
  it('is at least 3 seconds', () => {
    expect(CONFIG.CLUE_MIN_DISPLAY_MS).toBeGreaterThanOrEqual(3000)
  })
  it('is done only at or after the minimum', () => {
    expect(clueDisplayDone(0)).toBe(false)
    expect(clueDisplayDone(CONFIG.CLUE_MIN_DISPLAY_MS - 1)).toBe(false)
    expect(clueDisplayDone(CONFIG.CLUE_MIN_DISPLAY_MS)).toBe(true)
    expect(clueDisplayDone(NaN)).toBe(false)
  })
  it('remaining counts down to 0', () => {
    expect(clueDisplayRemainingMs(0)).toBe(CONFIG.CLUE_MIN_DISPLAY_MS)
    expect(clueDisplayRemainingMs(1000)).toBe(CONFIG.CLUE_MIN_DISPLAY_MS - 1000)
    expect(clueDisplayRemainingMs(99999)).toBe(0)
  })
  it('names every symbol', () => {
    for (const id of HIEROGLYPHS) expect(clueName(id).length).toBeGreaterThan(0)
  })
})
