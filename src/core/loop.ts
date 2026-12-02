import { CONFIG } from './config'

/**
 * Fixed-timestep accumulator. Pure.
 * steps = floor((accumulatorMs + dtMs) / stepMs); remainderMs is the leftover.
 * Non-finite or negative dt counts as 0.
 */
export function fixedStep(
  accumulatorMs: number,
  dtMs: number,
  stepMs: number = CONFIG.STEP_MS,
): { steps: number; remainderMs: number } {
  const dt = Number.isFinite(dtMs) ? Math.max(0, dtMs) : 0
  const acc = Number.isFinite(accumulatorMs) ? Math.max(0, accumulatorMs) : 0
  if (!(Number.isFinite(stepMs) && stepMs > 0)) return { steps: 0, remainderMs: acc + dt }
  const total = acc + dt
  const steps = Math.floor(total / stepMs)
  const remainderMs = Math.max(0, total - steps * stepMs)
  return { steps, remainderMs }
}
