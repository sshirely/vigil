/** Narrator: reads question text aloud via SpeechSynthesis. Always optional and never throws. */

export const NARRATION_PITCH = 0.6
export const NARRATION_RATE = 0.8

export interface SynthLike {
  speak(utterance: unknown): void
  cancel(): void
}

export interface UtteranceLike {
  text?: string
  pitch: number
  rate: number
  onerror?: ((e?: unknown) => void) | null
}

export interface NarratorOptions {
  /** Defaults to window.speechSynthesis when available, otherwise narration is disabled. */
  synth?: SynthLike | null
  /** Defaults to `new SpeechSynthesisUtterance(text)`. */
  makeUtterance?: (text: string) => UtteranceLike
}

export interface Narrator {
  speak(text: string): void
  stop(): void
  setMuted(muted: boolean): void
}

function detectSynth(): SynthLike | null {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    return (window as unknown as { speechSynthesis: SynthLike }).speechSynthesis ?? null
  }
  return null
}

function defaultMakeUtterance(text: string): UtteranceLike {
  return new SpeechSynthesisUtterance(text) as unknown as UtteranceLike
}

export function createNarrator(opts: NarratorOptions = {}): Narrator {
  const synth = opts.synth === undefined ? detectSynth() : opts.synth
  const makeUtterance = opts.makeUtterance ?? defaultMakeUtterance
  let muted = false

  const stop = () => {
    if (!synth) return
    try {
      synth.cancel()
    } catch {
      // continue silently
    }
  }

  return {
    speak(text) {
      if (!synth || muted || !text) return
      try {
        const u = makeUtterance(text)
        u.pitch = NARRATION_PITCH
        u.rate = NARRATION_RATE
        u.onerror = () => {
          // continue silently
        }
        synth.cancel()
        synth.speak(u)
      } catch {
        // continue silently
      }
    },
    stop,
    setMuted(m) {
      muted = m
      if (m) stop()
    },
  }
}
