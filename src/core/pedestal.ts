import { HIEROGLYPHS, type HieroglyphId } from './clue'
import { shuffle, type RngState } from './rng'

export const PEDESTAL_COUNT = 4

export interface PedestalState {
  /** Symbols on the pedestals, index = pedestal id. 4 distinct, one is the clue. */
  readonly pedestals: readonly HieroglyphId[]
  readonly clue: HieroglyphId
  readonly solved: boolean
  readonly mistakes: number
}

/** Places 4 distinct symbols (one being the clue) on pedestals in shuffled order. */
export function layoutPedestals(
  rng: RngState,
  clue: HieroglyphId,
): { value: PedestalState; rng: RngState } {
  const others = HIEROGLYPHS.filter((h) => h !== clue)
  const a = shuffle(rng, others)
  const symbols = [clue, ...a.value.slice(0, PEDESTAL_COUNT - 1)]
  const b = shuffle(a.rng, symbols)
  return {
    value: { pedestals: b.value, clue, solved: false, mistakes: 0 },
    rng: b.rng,
  }
}

/** Chooses a pedestal. `mistake` is true only when this choice registered a Mistake. */
export function choosePedestal(
  state: PedestalState,
  pedestalId: number,
): { state: PedestalState; mistake: boolean } {
  if (state.solved || !Number.isInteger(pedestalId) || pedestalId < 0 || pedestalId >= state.pedestals.length) {
    return { state, mistake: false }
  }
  if (state.pedestals[pedestalId] === state.clue) {
    return { state: { ...state, solved: true }, mistake: false }
  }
  return { state: { ...state, mistakes: state.mistakes + 1 }, mistake: true }
}
