import type { Act1Effect, SoundId } from '../core/act1'

/** Audio sink. Task wiring to the real AudioEngine replaces the no-op. */
export interface AudioPort {
  play(sound: SoundId): void
}

/** Narration sink. Later tasks wire this to speech synthesis. */
export interface NarrationPort {
  quip(kind: 'correct' | 'wrong'): void
}

export interface EffectPorts {
  audio: AudioPort
  narration: NarrationPort
}

export const noopAudio: AudioPort = { play() {} }
export const noopNarration: NarrationPort = { quip() {} }

export function createNoopPorts(): EffectPorts {
  return { audio: noopAudio, narration: noopNarration }
}

/** Performs effect descriptors returned by the Core reducers. */
export function performEffects(effects: readonly Act1Effect[], ports: EffectPorts): void {
  for (const e of effects) {
    if (e.type === 'play') ports.audio.play(e.sound)
    else ports.narration.quip(e.kind)
  }
}
