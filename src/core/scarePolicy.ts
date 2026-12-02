import { stingerGain } from './audioMap'

/** What the sealed game over shows before the Retry screen. */
export interface GameOverPresentation {
  /** Sudden full-screen ghost with a scream (Calm Mode off). */
  jumpScare: boolean
  /** Fade to black instead of the scare (Calm Mode on). */
  fade: boolean
}

export function gameOverPresentation(calmMode: boolean): GameOverPresentation {
  return { jumpScare: !calmMode, fade: calmMode }
}

/** How long the scare or fade lasts before the game over screen appears. A single flash, well under 2 per second. */
export const SCARE_DURATION_MS = 1100
export const FADE_DURATION_MS = 1500

/** Full scare policy (Property 32). */
export interface ScarePolicy {
  jumpScare: boolean
  strobe: boolean
  shake: boolean
  stingerGain: number
}

/**
 * Calm Mode removes the jump scare, strobe and shake and halves the stinger.
 * With Calm Mode off, `jumpScare` follows the triggering event.
 */
export function scarePolicy(calmMode: boolean, triggerJumpScare: boolean): ScarePolicy {
  if (calmMode) return { jumpScare: false, strobe: false, shake: false, stingerGain: stingerGain(true) }
  return { jumpScare: triggerJumpScare, strobe: true, shake: true, stingerGain: stingerGain(false) }
}

/** Whether a named sound may play. The scream is a jump-scare sound, so it is skipped in Calm Mode. */
export function soundAllowed(sound: string, calmMode: boolean): boolean {
  return !(calmMode && sound === 'scream')
}
