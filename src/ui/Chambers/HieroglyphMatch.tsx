import { useEffect, useRef, useState } from 'react'
import { clueName } from '../../core/clueDisplay'
import type { HieroglyphState } from '../../core/hieroglyph'
import { GlyphCanvas } from './GlyphCanvas'
import { nextFocusIndex, PAIR_REVEAL_MS } from './chamberLogic'

const COLS = 4

export interface HieroglyphMatchProps {
  state: HieroglyphState
  onFlip: (cardId: number) => void
  disabled?: boolean
}

/** Chamber 1: 12 face-down cards in a 4x3 grid. Arrow keys move focus; Enter/Space flips. */
export function HieroglyphMatch({ state, onFlip, disabled = false }: HieroglyphMatchProps) {
  const [revealed, setRevealed] = useState<readonly number[]>([])
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const [focusIdx, setFocusIdx] = useState(0)

  // The core resolves a pair synchronously; show a mismatched pair face-up briefly.
  useEffect(() => {
    const pair = state.lastPair
    if (!pair) {
      setRevealed([])
      return
    }
    const shown = pair.filter((id) => !state.cards[id]?.faceUp && !state.cards[id]?.matched)
    if (shown.length === 0) return
    setRevealed(shown)
    const t = setTimeout(() => setRevealed([]), PAIR_REVEAL_MS)
    return () => clearTimeout(t)
  }, [state.lastPair, state.cards])

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const next = nextFocusIndex(index, e.key, state.cards.length, COLS)
    if (next !== index) {
      e.preventDefault()
      setFocusIdx(next)
      refs.current[next]?.focus()
    }
  }

  return (
    <div
      role="group"
      aria-label="Hieroglyph matching chamber. Find the matching pairs."
      className="mx-auto grid w-full max-w-md grid-cols-4 gap-2 p-2"
    >
      {state.cards.map((card, i) => {
        const up = card.faceUp || card.matched || revealed.includes(card.id)
        const name = clueName(card.symbol)
        const label = card.matched
          ? `Card ${i + 1}: ${name}, matched`
          : up
            ? `Card ${i + 1}: ${name}, face up`
            : `Card ${i + 1}: face down`
        return (
          <button
            key={card.id}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            tabIndex={i === focusIdx ? 0 : -1}
            aria-label={label}
            aria-disabled={card.matched || undefined}
            disabled={disabled}
            onFocus={() => setFocusIdx(i)}
            onKeyDown={(e) => onKeyDown(e, i)}
            onClick={() => {
              if (!card.matched && !card.faceUp) onFlip(card.id)
            }}
            className={`flex min-h-[44px] min-w-[44px] touch-manipulation overflow-hidden break-words flex-col items-center justify-center rounded border p-1 font-display focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 ${
              card.matched ? 'border-amber-200 bg-amber-200/10' : 'border-amber-200/60 bg-ink'
            }`}
          >
            {up ? (
              <>
                <GlyphCanvas id={card.symbol} size={48} />
                <span className="text-xs text-amber-200">{name}</span>
              </>
            ) : (
              <span aria-hidden="true" className="text-amber-200/60">
                ?
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export default HieroglyphMatch
