import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CONFIG } from '../../core/config'
import type { SequenceState } from '../../core/sequence'
import { isPlaybackDone, litPadAt, nextFocusIndex, playbackSchedule } from './chamberLogic'
import { useDigitKeys } from './useDigitKeys'

const TICK_MS = 50
const PAD_COLORS = ['bg-red-700', 'bg-sky-700', 'bg-emerald-700', 'bg-yellow-600']

export interface LightSequenceProps {
  state: SequenceState
  onPad: (pad: number) => void
  disabled?: boolean
}

/**
 * Chamber 2: plays the sequence by lighting pads one by one, then accepts input.
 * Playback restarts after a Mistake or via the Replay button.
 */
export function LightSequence({ state, onPad, disabled = false }: LightSequenceProps) {
  const schedule = useMemo(() => playbackSchedule(state.sequence), [state.sequence])
  const [elapsed, setElapsed] = useState(0)
  const [replays, setReplays] = useState(0)
  const [focusIdx, setFocusIdx] = useState(0)
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const done = isPlaybackDone(schedule, elapsed)

  // UI timer drives playback; restarts on a Mistake (progress reset) or Replay.
  useEffect(() => {
    setElapsed(0)
    const startedAt = Date.now()
    const id = setInterval(() => {
      const e = Date.now() - startedAt
      setElapsed(e)
      if (isPlaybackDone(schedule, e)) clearInterval(id)
    }, TICK_MS)
    return () => clearInterval(id)
  }, [schedule, state.mistakes, replays])

  const lit = done ? null : litPadAt(schedule, elapsed)
  const canPress = done && !disabled && !state.solved
  const press = useCallback((pad: number) => onPad(pad), [onPad])
  useDigitKeys(CONFIG.PAD_COUNT, canPress, press)

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const next = nextFocusIndex(index, e.key, CONFIG.PAD_COUNT, 2)
    if (next !== index) {
      e.preventDefault()
      setFocusIdx(next)
      refs.current[next]?.focus()
    }
  }

  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-3 p-2">
      <p role="status" aria-live="polite" className="font-display text-amber-200">
        {state.solved
          ? 'The door opens.'
          : !done
            ? 'Watch the lights…'
            : `Repeat the lights: ${state.progress} of ${state.sequence.length}`}
      </p>
      <div role="group" aria-label="Light pads. Keys 1 to 4 press a pad." className="grid grid-cols-2 gap-3">
        {Array.from({ length: CONFIG.PAD_COUNT }, (_, pad) => (
          <button
            key={pad}
            ref={(el) => {
              refs.current[pad] = el
            }}
            type="button"
            tabIndex={pad === focusIdx ? 0 : -1}
            aria-label={`Pad ${pad + 1}${lit === pad ? ', lit' : ''}`}
            title={`Key ${pad + 1}`}
            disabled={!canPress}
            onFocus={() => setFocusIdx(pad)}
            onKeyDown={(e) => onKeyDown(e, pad)}
            onClick={() => press(pad)}
            className={`min-h-[64px] min-w-[64px] touch-manipulation rounded border-2 border-amber-200/60 font-display text-lg text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 ${
              PAD_COLORS[pad % PAD_COLORS.length]
            } ${lit === pad ? 'opacity-100 ring-4 ring-amber-100' : 'opacity-50'}`}
          >
            {pad + 1}
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={!done || state.solved}
        onClick={() => setReplays((n) => n + 1)}
        className="min-h-[44px] min-w-[44px] rounded border border-amber-200 px-3 font-display text-amber-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 disabled:opacity-40"
      >
        Replay lights
      </button>
    </div>
  )
}

export default LightSequence
