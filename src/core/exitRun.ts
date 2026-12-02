// Pure Exit_Run rules (Requirement 13.4-13.6). Time is an input (accumulated tick ms), never Date.
import { CONFIG } from './config'

export type ExitOutcome = 'escaped' | 'caught'

export interface ExitState {
  readonly steps: number
  /** Accumulated time since the Exit_Run started. */
  readonly elapsedMs: number
  /** Set once; later inputs are ignored. */
  readonly outcome: ExitOutcome | null
}

const LIMIT_MS = CONFIG.EXIT_TIME_SEC * 1000

export function createExitState(): ExitState {
  return { steps: 0, elapsedMs: 0, outcome: null }
}

/** Adds one step per move input. Ignored after an outcome or once time has run out. */
export function advanceStep(state: ExitState): ExitState {
  if (state.outcome !== null) return state
  if (state.elapsedMs >= LIMIT_MS) return { ...state, outcome: 'caught' }
  const steps = state.steps + 1
  return { ...state, steps, outcome: steps >= CONFIG.EXIT_STEPS ? 'escaped' : null }
}

/** Accumulates time. If the limit is reached before 12 steps, the outcome becomes 'caught'. */
export function advanceTime(state: ExitState, dtMs: number): ExitState {
  if (state.outcome !== null || !Number.isFinite(dtMs) || dtMs <= 0) return state
  const elapsedMs = state.elapsedMs + dtMs
  return { ...state, elapsedMs, outcome: elapsedMs >= LIMIT_MS ? 'caught' : null }
}

/** 'escaped' iff 12 steps were reached while elapsed < 10s; 'caught' if 10s elapsed first; else null. */
export function exitOutcome(state: ExitState): ExitOutcome | null {
  if (state.outcome !== null) return state.outcome
  if (state.elapsedMs >= LIMIT_MS) return 'caught'
  return null
}
