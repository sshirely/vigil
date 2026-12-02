import { useEffect, useMemo, useRef, useState } from 'react'
import { pickWrongLogSample } from '../core/ending'
import type { GameStore } from '../game/store'
import { drawGhost } from '../render/ghost'
import { useReducedMotion, fadeDurationMs } from './useReducedMotion'
import {
  FADE_MS,
  GHOST_LINE,
  answerText,
  endingResult,
  endingStageAt,
  formatTime,
  readBackLine,
} from './endingLogic'
import { createNarrator } from './narration'

function GhostCanvas() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (ctx) drawGhost(ctx, 640, 400)
  }, [])
  return (
    <canvas
      ref={ref}
      width={640}
      height={400}
      role="img"
      aria-label="A pale veiled ghost turns to look at you"
      className="mx-auto block h-auto w-full max-w-md"
    />
  )
}

/** The ending: ghost line, read-back of wrong answers, then time, score and Play again. */
export default function Ending({ game, onRetry }: { game: GameStore; onRetry?: () => void }) {
  const reduced = useReducedMotion()
  const state = game.getState()
  const wrongLog = state.act1.wrongLog
  const sample = useMemo(() => pickWrongLogSample(wrongLog, state.seed), [wrongLog, state.seed])
  const result = useMemo(
    () => endingResult(wrongLog.length, state.act1.nowMs, state.act2?.elapsedMs ?? 0, state.act2?.mistakes ?? 0),
    [wrongLog.length, state.act1.nowMs, state.act2],
  )
  const previousBest = useRef(state.bestScore)
  const recorded = useRef(false)
  const [elapsed, setElapsed] = useState(0)
  const [best, setBest] = useState(state.bestScore)

  useEffect(() => {
    if (recorded.current) return
    recorded.current = true
    game.recordScore(result.score)
    setBest(game.getState().bestScore)
  }, [game, result.score])

  useEffect(() => {
    const t0 = performance.now()
    const id = window.setInterval(() => setElapsed(performance.now() - t0), 100)
    return () => window.clearInterval(id)
  }, [])

  const stage = endingStageAt(elapsed, sample.length, fadeDurationMs(FADE_MS, reduced))
  const done = stage.kind === 'results'

  const narrator = useMemo(() => createNarrator(), [])
  useEffect(() => {
    narrator.setMuted(state.muted)
  }, [narrator, state.muted])
  const spoken = useRef('')
  let line: string | null = null
  if (stage.kind === 'ghost') line = GHOST_LINE
  else if (stage.kind === 'empty') line = readBackLine(0)
  else if (stage.kind === 'question') line = sample[stage.index].questionText
  else if (stage.kind === 'answer') line = answerText(sample[stage.index])
  useEffect(() => {
    if (line && line !== spoken.current) {
      spoken.current = line
      narrator.speak(line)
    }
  }, [line, narrator])
  useEffect(() => () => narrator.stop(), [narrator])

  useEffect(() => {
    if (!done) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      e.preventDefault()
      ;(onRetry ?? (() => game.retry()))()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [done, game, onRetry])

  const isNewBest = result.score > previousBest.current
  const fade = stage.kind === 'fade' ? 1 - stage.progress : 1
  const style = stage.kind !== 'fade' ? undefined : { opacity: fade }

  if (done) {
    return (
      <section aria-label="Results" className="mx-auto max-w-xl px-4 py-8 text-center">
        <h2 className="font-display text-3xl text-amber-200">You escaped the pyramid.</h2>
        <dl className="my-6 space-y-2 font-body text-lg">
          <div>
            <dt className="inline text-stone-400">Total time: </dt>
            <dd className="inline text-amber-100">{formatTime(result.totalTimeMs)}</dd>
          </div>
          <div>
            <dt className="inline text-stone-400">Score: </dt>
            <dd className="inline text-amber-100">{result.score}</dd>
          </div>
          <div>
            <dt className="inline text-stone-400">Best score: </dt>
            <dd className="inline text-amber-100">{best}</dd>
          </div>
        </dl>
        {isNewBest ? (
          <p role="status" className="mb-4 font-display text-xl text-amber-200">
            New best score!
          </p>
        ) : null}
        <button
          type="button"
          autoFocus
          onClick={() => (onRetry ?? (() => game.retry()))()}
          className="min-h-[44px] min-w-[44px] rounded border border-amber-200 px-6 font-display text-amber-200 hover:bg-amber-200/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
        >
          Play again (Enter)
        </button>
      </section>
    )
  }

  return (
    <section aria-label="The ghost speaks" className="mx-auto max-w-xl px-4 py-6 text-center" style={style}>
      <GhostCanvas />
      <p role="status" aria-live="polite" className="mt-4 min-h-[3rem] break-words font-display text-2xl text-stone-100">
        {line}
      </p>
    </section>
  )
}
