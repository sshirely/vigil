import { useEffect, useMemo } from 'react'
import { createNarrator } from './narration'
import { timerAriaText } from './a11y'
import type { Act1State } from '../core/act1'
import { CONFIG } from '../core/config'
import { remainingSec } from '../core/timer'

const LETTERS = ['A', 'B', 'C', 'D'] as const

/** Maps a KeyboardEvent.key to a shuffled option position (0..3): keys 1-4 and A-D (any case). */
export function keyToOptionIndex(key: string): number | null {
  if (key.length !== 1) return null
  if (key >= '1' && key <= '4') return Number(key) - 1
  const i = LETTERS.indexOf(key.toUpperCase() as (typeof LETTERS)[number])
  return i >= 0 ? i : null
}

/** Timer bar fill as a fraction 0..1. */
export function timerFraction(
  startMs: number,
  nowMs: number,
  durationSec: number = CONFIG.QUESTION_TIMER_SEC,
): number {
  if (!(durationSec > 0)) return 0
  return Math.min(1, Math.max(0, remainingSec(startMs, nowMs, durationSec) / durationSec))
}

export interface QuestionView {
  text: string
  options: string[]
  remaining: number
  fraction: number
}

/** Derives what the panel shows from Act1State. */
export function questionView(state: Act1State): QuestionView {
  const q = state.pack.questions[state.order[state.currentIndex]]
  return {
    text: q.text,
    options: state.currentOptions.map((o) => q.options[o]),
    remaining: remainingSec(state.questionStartMs, state.nowMs),
    fraction: timerFraction(state.questionStartMs, state.nowMs),
  }
}

/** Narration port. Task 9.1 provides the real implementation; the default does nothing. */
export type QuestionShownHandler = (text: string) => void
export const noopOnQuestionShown: QuestionShownHandler = () => {}

export interface QuestionPanelProps {
  state: Act1State
  /** Called with the shuffled option position (0..3). */
  onAnswer: (index: number) => void
  /** Narration hook, called once per question when it is shown. */
  onQuestionShown?: QuestionShownHandler
  /** Quip text shown after answering. */
  quip?: string | null
  /** Mute_Button state; the Narrator stays silent while true. */
  muted?: boolean
}

const OPTION_BTN =
  'min-h-[44px] min-w-[44px] w-full break-words rounded border border-amber-200 px-4 py-2 text-left font-body text-stone-200 hover:bg-amber-200/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 disabled:cursor-default disabled:opacity-60'

export function QuestionPanel({
  state,
  onAnswer,
  onQuestionShown = noopOnQuestionShown,
  quip,
  muted = false,
}: QuestionPanelProps) {
  const view = questionView(state)
  const locked = state.answeredCurrent || state.phase !== 'question'
  const narrator = useMemo(() => createNarrator(), [])

  // Mute toggle: silent while muted, cancel immediately when muting.
  useEffect(() => {
    narrator.setMuted(muted)
  }, [narrator, muted])

  // Speak once per question; stop on answer/timeout/phase change/unmount.
  useEffect(() => {
    onQuestionShown(view.text)
    // Once per question.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.currentIndex, view.text])

  useEffect(() => {
    if (!locked) narrator.speak(view.text)
    return () => narrator.stop()
  }, [narrator, state.currentIndex, view.text, locked])

  useEffect(() => {
    if (locked) return
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      const i = keyToOptionIndex(e.key)
      if (i === null || i >= view.options.length) return
      e.preventDefault()
      onAnswer(i)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [locked, view.options.length, onAnswer])

  return (
    <section
      aria-labelledby="question-text"
      className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 py-6 text-stone-200"
    >
      <div
        role="progressbar"
        aria-label="Time remaining"
        aria-valuemin={0}
        aria-valuemax={CONFIG.QUESTION_TIMER_SEC}
        aria-valuenow={Math.ceil(view.remaining)}
        aria-valuetext={timerAriaText(view.remaining)}
        className="h-2 w-full overflow-hidden rounded bg-stone-800"
      >
        <div className="h-full bg-amber-200" style={{ width: `${view.fraction * 100}%` }} />
      </div>
      <h2 id="question-text" className="break-words font-display text-xl text-amber-200">
        {view.text}
      </h2>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {view.options.map((text, i) => (
          <li key={i}>
            <button
              type="button"
              className={OPTION_BTN}
              disabled={locked}
              aria-keyshortcuts={`${i + 1} ${LETTERS[i]}`}
              onClick={() => onAnswer(i)}
            >
              <span aria-hidden="true">{LETTERS[i]}. </span>
              {text}
            </button>
          </li>
        ))}
      </ul>
      <p role="status" aria-live="polite" className="min-h-[1.5em] italic">
        {quip ?? ''}
      </p>
    </section>
  )
}

export default QuestionPanel
