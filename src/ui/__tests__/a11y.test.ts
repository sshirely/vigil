import { describe, expect, it } from 'vitest'
import { gaugeAriaText, screenAnnouncement, screenKey, timerAriaText } from '../a11y'

describe('a11y helpers', () => {
  it('builds gauge text, clamped', () => {
    expect(gaugeAriaText('Wrap', 42.9)).toBe('Wrap 42 of 100')
    expect(gaugeAriaText('Ghost', 500)).toBe('Ghost 100 of 100')
    expect(gaugeAriaText('Water', NaN)).toBe('Water 0 of 100')
  })
  it('builds timer text', () => {
    expect(timerAriaText(1)).toBe('1 second remaining')
    expect(timerAriaText(9.2)).toBe('10 seconds remaining')
    expect(timerAriaText(-3)).toBe('0 seconds remaining')
  })
  it('keys screens and announces them', () => {
    expect(screenKey({ act1Phase: 'question' })).toBe('act1:question')
    expect(screenKey({ act1Phase: 'survived', act2Phase: 'chamber2' })).toBe('act2:chamber2')
    expect(screenAnnouncement('act2:chamber2')).toContain('light')
    expect(screenAnnouncement('nope')).toBe('')
  })
})
