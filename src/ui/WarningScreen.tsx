import { useState } from 'react'
import { AudioEngine } from '../audio/AudioEngine'
import { registerAct1Sounds } from '../audio/sounds/act1'
import type { GameStore } from '../game/store'

export interface EnterResult {
  calmMode: boolean
  engine: AudioEngine
}

export type WarningStore = Pick<GameStore, 'setCalmMode'>

export interface EnterDeps {
  store: WarningStore
  /** Engine factory injection. Defaults to `new AudioEngine()`. */
  createEngine?: () => AudioEngine
  onEnter?: (result: EnterResult) => void
}

/**
 * Runs the Enter gesture: registers sounds, creates and unlocks the engine,
 * carries the Calm Mode flag into the run. The Intro is driven by the game loop (see GameScreen).
 * Must only be called from the Enter click handler.
 */
export function performEnter(calmMode: boolean, deps: EnterDeps): EnterResult {
  registerAct1Sounds()
  const engine = (deps.createEngine ?? (() => new AudioEngine()))()
  engine.unlock()
  deps.store.setCalmMode(calmMode)
  const result = { calmMode, engine }
  deps.onEnter?.(result)
  return result
}

export const WARNING_TEXT = 'This game contains loud sound, flashing and a jump scare.'

const BTN =
  'min-h-[44px] min-w-[44px] rounded border border-amber-200 px-6 font-display text-amber-200 hover:bg-amber-200/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200'

export function WarningScreen(props: EnterDeps) {
  const [calm, setCalm] = useState(false)
  return (
    <main
      role="dialog"
      aria-labelledby="warning-title"
      className="flex min-h-full w-full flex-col items-center justify-center gap-6 bg-[#0b0a14] px-4 py-8 text-center font-body text-stone-200"
    >
      <h1 id="warning-title" className="font-display text-3xl text-amber-200">
        Warning
      </h1>
      <p className="max-w-md break-words">{WARNING_TEXT}</p>
      <label className="flex min-h-[44px] cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          role="switch"
          checked={calm}
          onChange={(e) => setCalm(e.target.checked)}
          className="h-6 min-h-[44px] w-6 min-w-[44px] accent-amber-200"
        />
        <span>Calm Mode</span>
      </label>
      <button type="button" className={BTN} onClick={() => performEnter(calm, props)}>
        Enter
      </button>
    </main>
  )
}

export default WarningScreen
