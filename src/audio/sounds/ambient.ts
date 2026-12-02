import { registerSound, type SoundBuilder } from '../AudioEngine'
import { intervalLoop, noiseLoop, tone } from './act2'

/**
 * Act 1 ambient loops. Both return a LoopHandle (stop + setLevel).
 *  - wind: low band-passed noise with a slow gusting swell.
 *  - drips: sparse water drops with a little reverb send.
 */

/** Looping wind. */
export const wind: SoundBuilder = (ctx, out, level) =>
  noiseLoop(ctx, out.input, level, { freq: 420, q: 0.9, type: 'bandpass', base: 0.3, lfoHz: 0.12, lfoDepth: 0.7 })

/** Looping drips: random high blips that fall in pitch. */
export const drips: SoundBuilder = (ctx, out, level) =>
  intervalLoop(
    900,
    level,
    (l) => {
      if (Math.random() > 0.55) return
      const t = ctx.currentTime
      const f = 900 + Math.random() * 700
      tone(ctx, out.input, { start: t, dur: 0.12, from: f, to: f * 0.5, peak: 0.22 * l })
    },
    false,
  )

export const AMBIENT_SOUNDS: Record<string, SoundBuilder> = { wind, drips }

/** Register the Act 1 ambient loops. Idempotent. */
export function registerAmbientSounds(): void {
  for (const [name, builder] of Object.entries(AMBIENT_SOUNDS)) registerSound(name, builder)
}
