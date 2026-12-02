import { describe, it, expect, vi } from 'vitest'
import {
  createNarrator,
  NARRATION_PITCH,
  NARRATION_RATE,
  type SynthLike,
  type UtteranceLike,
} from '../narration'

function setup(synthOverrides: Partial<SynthLike> = {}) {
  const spoken: UtteranceLike[] = []
  const synth = {
    speak: vi.fn((u: unknown) => {
      spoken.push(u as UtteranceLike)
    }),
    cancel: vi.fn(),
    ...synthOverrides,
  }
  const makeUtterance = (text: string): UtteranceLike => ({ text, pitch: 1, rate: 1 })
  const narrator = createNarrator({ synth, makeUtterance })
  return { narrator, synth, spoken }
}

describe('narration', () => {
  it('speaks with low pitch and slow rate', () => {
    const { narrator, synth, spoken } = setup()
    narrator.speak('Who goes there?')
    expect(synth.speak).toHaveBeenCalledTimes(1)
    expect(spoken[0].text).toBe('Who goes there?')
    expect(spoken[0].pitch).toBe(NARRATION_PITCH)
    expect(spoken[0].rate).toBe(NARRATION_RATE)
    expect(NARRATION_PITCH).toBeLessThan(1)
    expect(NARRATION_RATE).toBeLessThan(1)
  })

  it('is silent and does not throw when synth is absent', () => {
    const narrator = createNarrator({ synth: null })
    expect(() => {
      narrator.speak('hello')
      narrator.stop()
      narrator.setMuted(true)
    }).not.toThrow()
  })

  it('does not throw when speak throws', () => {
    const { narrator } = setup({
      speak: () => {
        throw new Error('boom')
      },
    })
    expect(() => narrator.speak('hello')).not.toThrow()
  })

  it('does not throw when cancel throws', () => {
    const { narrator } = setup({
      cancel: () => {
        throw new Error('boom')
      },
    })
    expect(() => {
      narrator.speak('hello')
      narrator.stop()
      narrator.setMuted(true)
    }).not.toThrow()
  })

  it('does not throw when utterance creation throws', () => {
    const narrator = createNarrator({
      synth: { speak: vi.fn(), cancel: vi.fn() },
      makeUtterance: () => {
        throw new Error('no utterance')
      },
    })
    expect(() => narrator.speak('hello')).not.toThrow()
  })

  it('utterance error handler is silent', () => {
    const { narrator, spoken } = setup()
    narrator.speak('hello')
    expect(typeof spoken[0].onerror).toBe('function')
    expect(() => spoken[0].onerror?.(new Error('synthesis-failed'))).not.toThrow()
  })

  it('is silent while muted, and resumes after unmute', () => {
    const { narrator, synth } = setup()
    narrator.setMuted(true)
    narrator.speak('hello')
    expect(synth.speak).not.toHaveBeenCalled()
    narrator.setMuted(false)
    narrator.speak('hello')
    expect(synth.speak).toHaveBeenCalledTimes(1)
  })

  it('setMuted(true) cancels in-progress speech; setMuted(false) does not', () => {
    const { narrator, synth } = setup()
    narrator.setMuted(false)
    expect(synth.cancel).not.toHaveBeenCalled()
    narrator.setMuted(true)
    expect(synth.cancel).toHaveBeenCalledTimes(1)
  })

  it('stop() cancels speech', () => {
    const { narrator, synth } = setup()
    narrator.stop()
    expect(synth.cancel).toHaveBeenCalledTimes(1)
  })
})
