import { CONFIG } from './config'
import { pickClue, type HieroglyphId } from './clue'
import { selectQuestions, shuffleOptions, type QuizPack } from './quiz'
import { createRng, type RngState } from './rng'
import { remainingSec } from './timer'
import { applyCorrect, applyCreep, applyWrong } from './wrap'

export const ACT1_QUESTION_COUNT = 10

export interface WrongLogEntry {
  questionText: string
  /** null means timeout. */
  chosenOptionText: string | null
}

export interface Act1State {
  phase: 'intro' | 'question' | 'sealed' | 'survived'
  /** 0..100 */
  wrap: number
  rng: RngState
  pack: QuizPack
  /** Indices into pack.questions, length 10. */
  order: number[]
  /** 0..9 */
  currentIndex: number
  /** order[i] is the original option index shown at position i of the current question. */
  currentOptions: number[]
  /** Position (in the shuffled options) of the correct answer for the current question. */
  currentCorrectIndex: number
  /** Core-time (ms) at which the current question started. */
  questionStartMs: number
  /** Core-time (ms), advanced by tick events. */
  nowMs: number
  answeredCurrent: boolean
  wrongLog: WrongLogEntry[]
  clueId: HieroglyphId
}

export type SoundId =
  | 'tearing'
  | 'rustle'
  | 'coffinSlam'
  | 'stinger'
  | 'wind'
  | 'drips'
  | 'scream'
  // Act 2
  | 'stoneDoor'
  | 'pedestalThud'
  | 'exitDoor'
  | 'whispers'
  | 'footsteps'
  | 'ghostBreath'
  | 'waterBubbling'

export type Act1Effect =
  | { type: 'play'; sound: SoundId }
  | { type: 'quip'; kind: 'correct' | 'wrong' }

export type Act1Event =
  /** Skip the intro (Enter/Space) and show the first question. Also what the intro timer does. */
  | { type: 'start' }
  /** Advance time by dtMs. In the intro, opens question 1 once INTRO_DURATION_MS has elapsed. */
  | { type: 'tick'; dtMs: number }
  /** Player chose the option at this shuffled position (0..3). */
  | { type: 'answer'; index: number }
  /** Move to the next question after the answer has been shown. */
  | { type: 'next' }

export interface Act1Result {
  state: Act1State
  effects: Act1Effect[]
}

/** Creates the Act 1 state in the intro phase. Throws RangeError if the pack has < 10 questions. */
export function createAct1State(pack: QuizPack, seed: number): Act1State {
  const sel = selectQuestions(pack, createRng(seed), ACT1_QUESTION_COUNT)
  const clue = pickClue(sel.rng)
  return {
    phase: 'intro',
    wrap: CONFIG.WRAP_MIN,
    rng: clue.rng,
    pack,
    order: sel.value,
    currentIndex: 0,
    currentOptions: [],
    currentCorrectIndex: 0,
    questionStartMs: 0,
    nowMs: 0,
    answeredCurrent: false,
    wrongLog: [],
    clueId: clue.value,
  }
}

function openQuestion(state: Act1State, index: number): Act1State {
  const question = state.pack.questions[state.order[index]]
  const sh = shuffleOptions(question, state.rng)
  return {
    ...state,
    phase: 'question',
    rng: sh.rng,
    currentIndex: index,
    currentOptions: sh.value.order,
    currentCorrectIndex: sh.value.correctIndex,
    questionStartMs: state.nowMs,
    answeredCurrent: false,
  }
}

function sealedEffects(): Act1Effect[] {
  return [
    { type: 'play', sound: 'coffinSlam' },
    { type: 'play', sound: 'stinger' },
  ]
}

/** Resolves the current question. chosen is the shuffled position, or null for a timeout. */
function resolve(state: Act1State, chosen: number | null): Act1Result {
  const question = state.pack.questions[state.order[state.currentIndex]]
  const correct = chosen !== null && chosen === state.currentCorrectIndex
  const wrap = correct ? applyCorrect(state.wrap) : applyWrong(state.wrap)
  const wrongLog = correct
    ? state.wrongLog
    : [
        ...state.wrongLog,
        {
          questionText: question.text,
          chosenOptionText: chosen === null ? null : question.options[state.currentOptions[chosen]],
        },
      ]
  const effects: Act1Effect[] = correct
    ? [
        { type: 'play', sound: 'tearing' },
        { type: 'quip', kind: 'correct' },
      ]
    : [
        { type: 'play', sound: 'rustle' },
        { type: 'quip', kind: 'wrong' },
      ]

  let phase: Act1State['phase'] = 'question'
  if (wrap >= CONFIG.WRAP_MAX) {
    phase = 'sealed'
    effects.push(...sealedEffects())
  } else if (state.currentIndex >= ACT1_QUESTION_COUNT - 1) {
    phase = 'survived'
  }
  return { state: { ...state, phase, wrap, wrongLog, answeredCurrent: true }, effects }
}

function tick(state: Act1State, dtMs: number): Act1Result {
  if (state.phase === 'intro') {
    if (!Number.isFinite(dtMs) || dtMs <= 0) return { state, effects: [] }
    const advanced = { ...state, nowMs: state.nowMs + dtMs }
    if (advanced.nowMs >= CONFIG.INTRO_DURATION_MS) return { state: openQuestion(advanced, 0), effects: [] }
    return { state: advanced, effects: [] }
  }
  if (state.phase !== 'question' || state.answeredCurrent) return { state, effects: [] }
  if (!Number.isFinite(dtMs) || dtMs <= 0) return { state, effects: [] }

  // Only the time left on the timer counts toward creep and the clock.
  const remainingMs = remainingSec(state.questionStartMs, state.nowMs) * 1000
  const usedMs = Math.min(dtMs, remainingMs)
  const wrap = applyCreep(state.wrap, usedMs / 1000)
  const advanced: Act1State = { ...state, wrap, nowMs: state.nowMs + usedMs }

  if (wrap >= CONFIG.WRAP_MAX) {
    return { state: { ...advanced, phase: 'sealed' }, effects: sealedEffects() }
  }
  if (usedMs >= remainingMs) return resolve(advanced, null)
  return { state: advanced, effects: [] }
}

/** Pure reducer for Act 1. Effects are descriptors for the caller to perform. */
export function act1Step(state: Act1State, event: Act1Event): Act1Result {
  switch (event.type) {
    case 'start':
      if (state.phase !== 'intro') return { state, effects: [] }
      return { state: openQuestion(state, 0), effects: [] }
    case 'tick':
      return tick(state, event.dtMs)
    case 'answer': {
      if (state.phase !== 'question' || state.answeredCurrent) return { state, effects: [] }
      if (!Number.isInteger(event.index) || event.index < 0 || event.index > 3) {
        return { state, effects: [] }
      }
      return resolve(state, event.index)
    }
    case 'next':
      if (state.phase !== 'question' || !state.answeredCurrent) return { state, effects: [] }
      return { state: openQuestion(state, state.currentIndex + 1), effects: [] }
  }
}
