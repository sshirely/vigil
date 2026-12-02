// Pure audio mapping helpers (no DOM / WebAudio).
import { CONFIG } from './config'
import { intensityOf } from './wrap'

/** Heartbeat rate in beats per second for a wrap value. */
export function heartbeatHz(wrap: number): number {
  return intensityOf(wrap).heartbeatHz
}

/**
 * Combine individual sound levels (each clamped to 0..1, non-finite -> 0)
 * by summation, then clamp to [0, cap]. Never negative or NaN.
 */
export function masterGain(levels: readonly number[], cap: number = CONFIG.VOLUME_CAP): number {
  const safeCap = Number.isFinite(cap) ? Math.max(0, cap) : CONFIG.VOLUME_CAP
  let sum = 0
  for (const l of levels) {
    if (Number.isFinite(l)) sum += Math.min(1, Math.max(0, l))
  }
  return Math.min(safeCap, Math.max(0, sum))
}

export interface MuteState {
  /** Gain to apply now. */
  gain: number
  muted: boolean
  /** Gain to restore on unmute. */
  savedGain: number
}

/**
 * Toggle mute. `prevGain` is the current gain; `isMuted` the current state;
 * `savedGain` the gain remembered from a previous mute (used when unmuting).
 * Mute -> gain 0, savedGain = prevGain. Unmute -> gain = savedGain exactly.
 */
export function toggleMute(prevGain: number, isMuted: boolean, savedGain: number = prevGain): MuteState {
  if (isMuted) return { gain: savedGain, muted: false, savedGain }
  return { gain: 0, muted: true, savedGain: prevGain }
}

/** Stinger level: at most half gain in Calm Mode (Requirement 9.x / 10). */
export function stingerGain(calmMode: boolean): number {
  return calmMode ? 0.5 : 1
}

/** Clamp a 0..100 meter to [0,1]; non-finite -> 0. */
function unitMeter(v: number): number {
  if (!Number.isFinite(v)) return 0
  return Math.min(1, Math.max(0, v / 100))
}

/**
 * Breath gain from the ghost meter (0..100): quadratic ramp
 * 0.05 + 0.95 * (g/100)^2. Faint at rest, loud when the ghost is close.
 * Range [0.05, 1], monotonically non-decreasing.
 */
export function breathGain(ghost: number): number {
  const g = unitMeter(ghost)
  return 0.05 + 0.95 * g * g
}

/**
 * Footstep gain from the ghost meter (0..100): silent at 0, then a
 * cubic ramp (g/100)^3 so steps only become audible as the ghost nears.
 * Range [0, 1], monotonically non-decreasing.
 */
export function footstepGain(ghost: number): number {
  const g = unitMeter(ghost)
  return g * g * g
}

/**
 * Bubble gain from the water meter (0..100): linear ramp (w/100), silent
 * when dry, full when submerged. Range [0, 1], monotonically non-decreasing.
 */
export function bubbleGain(water: number): number {
  return unitMeter(water)
}
