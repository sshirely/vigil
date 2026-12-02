import { CONFIG } from './config'

export type WrapStage = 'clear' | 'arms' | 'half_wrapped' | 'almost_sealed' | 'sealed'

export interface IntensityProfile {
  /** 0..1 */
  grain: number
  /** 0..1 */
  vignette: number
  /** Beats per second. */
  heartbeatHz: number
  /** 0..1 */
  bandageCoverage: number
}

/** Clamp a Wrap_Level into [WRAP_MIN, WRAP_MAX]. Non-finite input maps to WRAP_MIN. */
export function clampWrap(wrap: number): number {
  if (Number.isNaN(wrap)) return CONFIG.WRAP_MIN
  return Math.min(CONFIG.WRAP_MAX, Math.max(CONFIG.WRAP_MIN, wrap))
}

/** Map a Wrap_Level to its Wrap_Stage. */
export function stageOf(wrap: number): WrapStage {
  const w = clampWrap(wrap)
  if (w >= 100) return 'sealed'
  if (w >= 75) return 'almost_sealed'
  if (w >= 50) return 'half_wrapped'
  if (w >= 25) return 'arms'
  return 'clear'
}

/**
 * Intensity profile as a strictly increasing linear function of Wrap_Level,
 * so every field is non-decreasing in wrap and strictly greater at each
 * stage's lowest level than at the previous stage's.
 */
export function intensityOf(wrap: number): IntensityProfile {
  const t = clampWrap(wrap) / CONFIG.WRAP_MAX
  return {
    grain: 0.1 + 0.9 * t,
    vignette: 0.15 + 0.85 * t,
    heartbeatHz: 0.8 + 2.2 * t,
    bandageCoverage: t,
  }
}

/** Correct answer: decrease by WRAP_CORRECT_DELTA magnitude, clamped. */
export function applyCorrect(wrap: number): number {
  return clampWrap(wrap + CONFIG.WRAP_CORRECT_DELTA)
}

/** Wrong answer or timeout: increase by WRAP_WRONG_DELTA, clamped. */
export function applyWrong(wrap: number): number {
  return clampWrap(wrap + CONFIG.WRAP_WRONG_DELTA)
}

/** Creep over `elapsedSec` seconds while a question is open, clamped. */
export function applyCreep(wrap: number, elapsedSec: number): number {
  const dt = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0
  return clampWrap(wrap + CONFIG.WRAP_CREEP_PER_SEC * dt)
}
