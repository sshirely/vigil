// Pure flash limiter (Requirement 3.4). No DOM, Date or Math.random; time is an input.
import { CONFIG } from './config'

/**
 * Window semantics: a flash at time f counts against a new flash at time n when
 * n - f < windowMs (half-open). So flashes at t and t + windowMs are in different windows.
 * Guarantee: any half-open interval [x, x + windowMs) contains at most maxPerWindow accepted flashes,
 * provided every flash is accepted through tryFlash with non-decreasing nowMs.
 */
export function canFlash(
  history: readonly number[],
  nowMs: number,
  maxPerWindow: number = CONFIG.MAX_FLASHES_PER_SEC,
  windowMs: number = CONFIG.FLASH_WINDOW_MS,
): boolean {
  if (!Number.isFinite(nowMs)) return false
  let recent = 0
  for (const t of history) {
    // Timestamps in the future (clock went backwards) count as recent: fail safe.
    if (nowMs - t < windowMs) recent++
  }
  return recent < maxPerWindow
}

/** Drops entries that can no longer count against a flash at nowMs, then appends nowMs. */
export function recordFlash(
  history: readonly number[],
  nowMs: number,
  windowMs: number = CONFIG.FLASH_WINDOW_MS,
): number[] {
  return [...history.filter((t) => nowMs - t < windowMs), nowMs]
}

/** Accepts the flash (and records it) only if allowed; otherwise returns history unchanged. */
export function tryFlash(
  history: readonly number[],
  nowMs: number,
  maxPerWindow: number = CONFIG.MAX_FLASHES_PER_SEC,
  windowMs: number = CONFIG.FLASH_WINDOW_MS,
): { allowed: boolean; history: number[] } {
  if (!canFlash(history, nowMs, maxPerWindow, windowMs)) return { allowed: false, history: [...history] }
  return { allowed: true, history: recordFlash(history, nowMs, windowMs) }
}

/** Stateful wrapper for UI/render code: every full-screen flash must pass through `request`. */
export function createFlashGate(): { request: (nowMs: number) => boolean } {
  let history: number[] = []
  return {
    request(nowMs: number): boolean {
      const r = tryFlash(history, nowMs)
      history = r.history
      return r.allowed
    },
  }
}
