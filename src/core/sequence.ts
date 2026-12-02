// Pure Light_Sequence chamber logic (no DOM).
import { CONFIG } from './config'
import { nextInt, type RngState } from './rng'

export interface SequenceState {
  readonly sequence: readonly number[]
  /** Index of the next expected pad (number correctly entered in a row). */
  readonly progress: number
  readonly mistakes: number
  readonly solved: boolean
}

/** Generates `length` pad indices in [0, PAD_COUNT) and the initial state. */
export function generateSequence(
  rng: RngState,
  length: number = CONFIG.SEQUENCE_LENGTH,
): { value: SequenceState; rng: RngState } {
  const sequence: number[] = []
  let state = rng
  for (let i = 0; i < length; i++) {
    const r = nextInt(state, CONFIG.PAD_COUNT)
    state = r.rng
    sequence.push(r.value)
  }
  return { value: { sequence, progress: 0, mistakes: 0, solved: false }, rng: state }
}

/** Registers a pad press. `mistake` is true when this press was a Mistake. */
export function pressPad(
  state: SequenceState,
  pad: number,
): { state: SequenceState; mistake: boolean } {
  if (state.solved) return { state, mistake: false }
  if (state.sequence[state.progress] === pad) {
    const progress = state.progress + 1
    return {
      state: { ...state, progress, solved: progress >= state.sequence.length },
      mistake: false,
    }
  }
  return { state: { ...state, progress: 0, mistakes: state.mistakes + 1 }, mistake: true }
}
