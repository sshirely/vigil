import { CONFIG } from './config'

/** Seconds left on a timer started at startMs. Never negative. */
export function remainingSec(
  startMs: number,
  nowMs: number,
  durationSec: number = CONFIG.QUESTION_TIMER_SEC,
): number {
  const elapsedSec = (nowMs - startMs) / 1000
  return Math.max(0, durationSec - elapsedSec)
}

/** True once elapsed time reaches the full duration. */
export function isExpired(
  startMs: number,
  nowMs: number,
  durationSec: number = CONFIG.QUESTION_TIMER_SEC,
): boolean {
  return (nowMs - startMs) / 1000 >= durationSec
}

/** Tick pitch: constant at base while remaining >= window, then rises linearly toward max. */
export function tickPitch(remaining: number): number {
  const riseWindow = CONFIG.TICK_RISE_WINDOW_SEC
  if (!(remaining < riseWindow)) return CONFIG.TICK_PITCH_BASE
  const r = Math.max(0, remaining)
  const t = (riseWindow - r) / riseWindow
  return CONFIG.TICK_PITCH_BASE + (CONFIG.TICK_PITCH_MAX - CONFIG.TICK_PITCH_BASE) * t
}
