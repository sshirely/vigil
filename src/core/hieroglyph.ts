import { HIEROGLYPHS, type HieroglyphId } from './clue'
import { shuffle, type RngState } from './rng'

export interface HieroglyphCard {
  readonly id: number
  readonly symbol: HieroglyphId
  readonly matched: boolean
  readonly faceUp: boolean
}

export interface HieroglyphState {
  readonly cards: readonly HieroglyphCard[]
  readonly firstFlippedId: number | null
  readonly mistakes: number
  readonly solved: boolean
  /** Ids of the two cards resolved by the most recent second flip (for UI reveal), else null. */
  readonly lastPair: readonly [number, number] | null
}

export interface FlipResult {
  readonly state: HieroglyphState
  /** True when this flip resolved a non-matching pair (one Mistake). */
  readonly mistake: boolean
  /** True when this flip resolved a matching pair. */
  readonly matched: boolean
}

/** Deals 12 shuffled face-down cards: each of the 6 symbols exactly twice. */
export function dealCards(rng: RngState): { value: HieroglyphState; rng: RngState } {
  const symbols = [...HIEROGLYPHS, ...HIEROGLYPHS]
  const r = shuffle(rng, symbols)
  const cards = r.value.map((symbol, id) => ({ id, symbol, matched: false, faceUp: false }))
  return {
    value: { cards, firstFlippedId: null, mistakes: 0, solved: false, lastPair: null },
    rng: r.rng,
  }
}

/** Flips a card. A second flip resolves the pair synchronously. Invalid flips are no-ops. */
export function flip(state: HieroglyphState, cardId: number): FlipResult {
  const card = state.cards.find((c) => c.id === cardId)
  if (!card || card.matched || card.faceUp || state.solved) {
    return { state, mistake: false, matched: false }
  }
  if (state.firstFlippedId === null) {
    return {
      state: {
        ...state,
        cards: state.cards.map((c) => (c.id === cardId ? { ...c, faceUp: true } : c)),
        firstFlippedId: cardId,
        lastPair: null,
      },
      mistake: false,
      matched: false,
    }
  }
  const first = state.cards.find((c) => c.id === state.firstFlippedId)!
  const isMatch = first.symbol === card.symbol
  const cards = state.cards.map((c) =>
    c.id === first.id || c.id === cardId
      ? { ...c, matched: isMatch ? true : c.matched, faceUp: isMatch }
      : c,
  )
  return {
    state: {
      cards,
      firstFlippedId: null,
      mistakes: state.mistakes + (isMatch ? 0 : 1),
      solved: cards.every((c) => c.matched),
      lastPair: [first.id, cardId],
    },
    mistake: !isMatch,
    matched: isMatch,
  }
}
