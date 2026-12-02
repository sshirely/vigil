import { useEffect } from 'react'
import { CONFIG } from '../core/config'
import type { Act2State } from '../core/act2'
import PedestalChoice from './Chambers/PedestalChoice'
import { exitProgressText, exitSecondsRemaining, isStepKey } from './finalRoomLogic'

export interface FinalRoomProps {
  state: Act2State
  onPlaceCoffin: (id: number) => void
  onStep: () => void
}

/** Final room: place the coffin on the right pedestal, then the 12-step Exit_Run. */
export function FinalRoom({ state, onPlaceCoffin, onStep }: FinalRoomProps) {
  const running = state.phase === 'exitRun'
  useEffect(() => {
    if (!running) return
    const onKey = (e: KeyboardEvent) => {
      if (!isStepKey(e)) return
      // A focused button handles Space itself via click; avoid a double step.
      if (e.key !== 'ArrowRight' && e.target instanceof HTMLButtonElement) return
      e.preventDefault()
      onStep()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [running, onStep])

  if (!running) {
    if (!state.finalPedestal) return null
    return (
      <section aria-label="Final room" className="px-4 py-4 text-center">
        <p className="mb-2 font-display text-amber-200">Place the coffin on the pedestal with your symbol.</p>
        <PedestalChoice
          state={state.finalPedestal}
          onChoose={onPlaceCoffin}
          label="Final pedestals. Place the coffin on the symbol you were shown."
        />
      </section>
    )
  }

  const secs = exitSecondsRemaining(state.exit.elapsedMs)
  return (
    <section aria-label="Exit run" className="px-4 py-4 text-center">
      <p className="font-display text-2xl text-amber-200">Run!</p>
      <p role="status" aria-live="polite" className="mt-2 text-lg">
        {exitProgressText(state.exit.steps)}
      </p>
      <p className="text-stone-300">{secs} s remaining</p>
      <p className="text-sm text-stone-400">
        Press Space or Right arrow {CONFIG.EXIT_STEPS} times, or tap the button.
      </p>
      <button
        type="button"
        onClick={onStep}
        className="mt-3 min-h-[44px] min-w-[44px] touch-manipulation rounded border border-amber-200 px-8 py-3 font-display text-amber-200 hover:bg-amber-200/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
      >
        Step
      </button>
    </section>
  )
}

export default FinalRoom
