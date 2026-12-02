// Pure ending helpers (Requirements 14.3, 14.5). No DOM, Date or Math.random.
import type { WrongLogEntry } from './act1'
import { CONFIG } from './config'
import { createRng, shuffle, type RngState } from './rng'

export interface RunSummary {
  /** Correct Act 1 answers (0..10). */
  correctCount: number
  /** Total run time in milliseconds. */
  totalTimeMs: number
  /** Act 2 mistakes. */
  mistakes: number
}

/**
 * Selects min(3, n) Wrong_Log entries, in original order. Returns [] when empty.
 * Without an rng the first min(3, n) entries are taken. With an rng, indices are
 * chosen by a seeded shuffle and then sorted ascending, so order is preserved.
 */
export function pickWrongLogSample(
  wrongLog: readonly WrongLogEntry[],
  rng?: RngState | number,
): WrongLogEntry[] {
  const k = Math.min(CONFIG.ENDING_WRONG_LOG_SAMPLE, wrongLog.length)
  if (k === 0) return []
  if (rng === undefined) return wrongLog.slice(0, k)
  const state = typeof rng === 'number' ? createRng(rng) : rng
  const indices = shuffle(state, wrongLog.map((_, i) => i)).value
    .slice(0, k)
    .sort((a, b) => a - b)
  return indices.map((i) => wrongLog[i])
}

const safe = (n: number): number => (Number.isFinite(n) ? Math.max(0, n) : 0)

/**
 * Non-negative integer score. Increases with correctCount, decreases with
 * totalTimeMs (via a bounded time bonus) and with mistakes.
 */
export function computeScore(run: RunSummary): number {
  const correct = safe(run.correctCount)
  const seconds = safe(run.totalTimeMs) / 1000
  const bonus = Math.max(0, CONFIG.SCORE_TIME_BONUS_MAX - CONFIG.SCORE_TIME_DECAY_PER_SEC * seconds)
  const raw = correct * CONFIG.SCORE_PER_CORRECT + bonus - safe(run.mistakes) * CONFIG.SCORE_MISTAKE_PENALTY
  return Math.max(0, Math.floor(raw))
}
