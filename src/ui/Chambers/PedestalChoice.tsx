import { useCallback, useRef, useState } from 'react'
import { clueName } from '../../core/clueDisplay'
import type { PedestalState } from '../../core/pedestal'
import { GlyphCanvas } from './GlyphCanvas'
import { nextFocusIndex } from './chamberLogic'
import { useDigitKeys } from './useDigitKeys'

export interface PedestalChoiceProps {
  state: PedestalState
  onChoose: (id: number) => void
  disabled?: boolean
  /** Accessible group label. */
  label?: string
}

/** Pedestal chamber: pick the pedestal bearing the remembered symbol. Keys 1-4 choose directly. */
export function PedestalChoice({
  state,
  onChoose,
  disabled = false,
  label = 'Pedestals. Choose the symbol you were shown.',
}: PedestalChoiceProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const [focusIdx, setFocusIdx] = useState(0)
  const count = state.pedestals.length
  const choose = useCallback((i: number) => onChoose(i), [onChoose])
  useDigitKeys(count, !disabled && !state.solved, choose)

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const next = nextFocusIndex(index, e.key, count, count)
    if (next !== index) {
      e.preventDefault()
      setFocusIdx(next)
      refs.current[next]?.focus()
    }
  }

  return (
    <div role="group" aria-label={label} className="mx-auto flex max-w-xl flex-wrap justify-center gap-3 p-2">
      {state.pedestals.map((symbol, i) => {
        const name = clueName(symbol)
        return (
          <button
            key={i}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            tabIndex={i === focusIdx ? 0 : -1}
            aria-label={`Pedestal ${i + 1}: ${name}`}
            title={`Key ${i + 1}`}
            disabled={disabled || state.solved}
            onFocus={() => setFocusIdx(i)}
            onKeyDown={(e) => onKeyDown(e, i)}
            onClick={() => onChoose(i)}
            className="flex min-h-[44px] min-w-[44px] max-w-full touch-manipulation flex-col break-words items-center rounded border border-amber-200/60 bg-ink p-3 font-display text-amber-200 hover:bg-amber-200/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
          >
            <GlyphCanvas id={symbol} size={64} />
            <span className="mt-1 text-sm">
              {i + 1}. {name}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export default PedestalChoice
