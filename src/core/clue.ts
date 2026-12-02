import { nextInt, type RngState } from './rng'

export type HieroglyphId = 'ankh' | 'eye' | 'scarab' | 'feather' | 'sun' | 'serpent'

export const HIEROGLYPHS: readonly HieroglyphId[] = [
  'ankh',
  'eye',
  'scarab',
  'feather',
  'sun',
  'serpent',
]

/** Picks the Run's Symbol_Clue using the seeded RNG. */
export function pickClue(rng: RngState): { value: HieroglyphId; rng: RngState } {
  const r = nextInt(rng, HIEROGLYPHS.length)
  return { value: HIEROGLYPHS[r.value], rng: r.rng }
}

/** Carries the Run's Symbol_Clue from a finished Act 1 state into Act 2. */
export function carryClue(act1: { clueId: HieroglyphId }): HieroglyphId {
  return act1.clueId
}
