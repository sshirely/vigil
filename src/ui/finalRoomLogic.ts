import { CONFIG } from '../core/config'
import type { Act2Phase } from '../core/act2'
import { bubbleGain, breathGain, footstepGain } from '../core/audioMap'

/** Accessible progress text, e.g. "step 3 of 12". */
export function exitProgressText(steps: number): string {
  const n = Math.min(CONFIG.EXIT_STEPS, Math.max(0, Math.floor(Number.isFinite(steps) ? steps : 0)))
  return `step ${n} of ${CONFIG.EXIT_STEPS}`
}

/** Whole seconds left in the Exit_Run (rounded up, never negative). */
export function exitSecondsRemaining(elapsedMs: number): number {
  const left = CONFIG.EXIT_TIME_SEC - (Number.isFinite(elapsedMs) ? elapsedMs : 0) / 1000
  return Math.max(0, Math.ceil(left))
}

/** Space or Right arrow, unmodified and not auto-repeated, counts as one step. */
export function isStepKey(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'repeat'>): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return false
  return e.key === ' ' || e.key === 'Spacebar' || e.key === 'ArrowRight'
}

export const ACT2_LOOPS = ['whispers', 'ghostBreath', 'footsteps', 'waterBubbling'] as const

/** Loop levels for the Act 2 ambience given the current meters. */
export function act2LoopLevels(ghost: number, water: number): Record<(typeof ACT2_LOOPS)[number], number> {
  return {
    whispers: breathGain(ghost) * 0.5,
    ghostBreath: breathGain(ghost),
    footsteps: footstepGain(ghost),
    waterBubbling: bubbleGain(water),
  }
}

export function isAct2Active(phase: Act2Phase): boolean {
  return phase === 'chamber1' || phase === 'chamber2' || phase === 'chamber3' || phase === 'finalRoom' || phase === 'exitRun'
}

export interface Act2GameOverCopy {
  title: string
  message: string
}

export function act2GameOverCopy(phase: 'caught' | 'drowned'): Act2GameOverCopy {
  return phase === 'caught'
    ? { title: 'The ghost has caught you', message: 'Cold hands close around you. The pyramid keeps you now.' }
    : { title: 'The water has taken you', message: 'The chamber fills to the ceiling. The dark is quiet.' }
}
