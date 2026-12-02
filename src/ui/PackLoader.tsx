import { useState, useSyncExternalStore } from 'react'
import type { QuizPack } from '../core/quiz'
import type { GameStore } from '../game/store'
import { FILE_TOO_LARGE_MESSAGE, fileTooLarge, loadPackFromText } from './packLoaderLogic'

const BTN =
  'min-h-[44px] min-w-[44px] rounded border border-amber-200 px-4 font-display text-amber-200 hover:bg-amber-200/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200'

export type PackLoaderStore = Pick<GameStore, 'getState' | 'subscribe' | 'setPack'>

export interface PackLoaderProps {
  game: PackLoaderStore
  defaultPack: QuizPack
  /** Called after the active pack changed (e.g. to restart a run that has not begun). */
  onPackChanged?: (pack: QuizPack) => void
}

/** Collapsible loader for custom quiz packs. All pack content is rendered as plain text. */
export function PackLoader({ game, defaultPack, onPackChanged }: PackLoaderProps) {
  const active = useSyncExternalStore(
    game.subscribe,
    () => game.getState().pack,
    () => game.getState().pack,
  )
  const [errors, setErrors] = useState<string[]>([])
  const [pasted, setPasted] = useState('')

  const apply = (text: string) => {
    const r = loadPackFromText(text, game.getState().pack)
    setErrors(r.errors)
    if (r.ok) {
      game.setPack(r.pack)
      onPackChanged?.(r.pack)
    }
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    if (fileTooLarge(file.size)) {
      setErrors([FILE_TOO_LARGE_MESSAGE])
      return
    }
    try {
      apply(await file.text())
    } catch {
      setErrors(['file could not be read'])
    }
  }

  return (
    <details className="mx-auto w-full max-w-md overflow-x-hidden break-words text-left">
      <summary className="min-h-[44px] min-w-[44px] cursor-pointer py-2 text-center font-display text-amber-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200">
        Load a quiz pack
      </summary>
      <div className="flex flex-col gap-3 py-2">
        <p>
          Active pack: <span data-testid="active-pack-title">{active.title}</span>
        </p>
        <label className="flex flex-col gap-1">
          <span>Pack file (.json, up to 256 KB)</span>
          <input
            type="file"
            accept=".json,application/json"
            className="min-h-[44px] w-full max-w-full"
            onChange={(e) => {
              const input = e.currentTarget
              void onFile(input.files?.[0]).then(() => {
                input.value = ''
              })
            }}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span>Or paste a pack</span>
          <textarea
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            rows={6}
            className="min-h-[44px] w-full max-w-full rounded border border-stone-600 bg-black/40 p-2 font-mono text-sm"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={BTN} onClick={() => apply(pasted)}>
            Load pasted pack
          </button>
          <button
            type="button"
            className={BTN}
            onClick={() => {
              setErrors([])
              game.setPack(defaultPack)
              onPackChanged?.(defaultPack)
            }}
          >
            Use default pack
          </button>
        </div>
        {errors.length > 0 && (
          <ul role="alert" className="list-disc pl-5 text-red-300">
            {errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        )}
      </div>
    </details>
  )
}

export default PackLoader
