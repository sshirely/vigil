// Pure helpers for the ending screen (Requirements 14.1, 14.2, 14.4, 14.6, 14.7).
import type { WrongLogEntry } from '../core/act1'
import { computeScore } from '../core/ending'

export const GHOST_LINE = 'I will not remember your face now'
export const EMPTY_LOG_LINE = 'You have nothing for me to remember.'
export const NO_ANSWER_TEXT = 'no answer'

export const GHOST_LINE_MS = 3000
export const QUESTION_BEAT_MS = 1500
export const ANSWER_BEAT_MS = 2000
export const EMPTY_LINE_MS = 2500
export const FADE_MS = 1500

export type EndingStage =
  | { kind: 'ghost' }
  | { kind: 'question'; index: number }
  | { kind: 'answer'; index: number }
  | { kind: 'empty' }
  | { kind: 'fade'; progress: number }
  | { kind: 'results' }

/** Total length of the staged part (ghost line, read-back or empty line, fade). */
export function endingStagedDurationMs(entryCount: number, fadeMs: number = FADE_MS): number {
  const middle = entryCount > 0 ? entryCount * (QUESTION_BEAT_MS + ANSWER_BEAT_MS) : EMPTY_LINE_MS
  return GHOST_LINE_MS + middle + fadeMs
}

/** Which stage is showing at `elapsedMs` since the ending began. `fadeMs` is longer under reduced motion. */
export function endingStageAt(elapsedMs: number, entryCount: number, fadeMs: number = FADE_MS): EndingStage {
  const t = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0
  if (t < GHOST_LINE_MS) return { kind: 'ghost' }
  let rest = t - GHOST_LINE_MS
  if (entryCount > 0) {
    const per = QUESTION_BEAT_MS + ANSWER_BEAT_MS
    const readEnd = entryCount * per
    if (rest < readEnd) {
      const index = Math.floor(rest / per)
      return rest - index * per < QUESTION_BEAT_MS ? { kind: 'question', index } : { kind: 'answer', index }
    }
    rest -= readEnd
  } else {
    if (rest < EMPTY_LINE_MS) return { kind: 'empty' }
    rest -= EMPTY_LINE_MS
  }
  if (rest < fadeMs) return { kind: 'fade', progress: rest / fadeMs }
  return { kind: 'results' }
}

/** Wording for a read-back answer; timeouts (null) read as "no answer". */
export function answerText(entry: WrongLogEntry): string {
  return entry.chosenOptionText ?? NO_ANSWER_TEXT
}

/** The ghost line shown in place of the read-back when the Wrong_Log is empty. */
export function readBackLine(wrongLogLength: number): string | null {
  return wrongLogLength === 0 ? EMPTY_LOG_LINE : null
}

/** Act 1 core time plus Act 2 elapsed time. */
export function totalTimeMs(act1NowMs: number, act2ElapsedMs: number): number {
  const a = Number.isFinite(act1NowMs) ? Math.max(0, act1NowMs) : 0
  const b = Number.isFinite(act2ElapsedMs) ? Math.max(0, act2ElapsedMs) : 0
  return a + b
}

/** Correct answers on escape: all 10 resolved, minus the wrong ones. */
export function correctCountFor(wrongLogLength: number, questionCount = 10): number {
  return Math.min(questionCount, Math.max(0, questionCount - wrongLogLength))
}

export interface EndingResult {
  totalTimeMs: number
  score: number
}

export function endingResult(
  wrongLogLength: number,
  act1NowMs: number,
  act2ElapsedMs: number,
  mistakes: number,
): EndingResult {
  const total = totalTimeMs(act1NowMs, act2ElapsedMs)
  return {
    totalTimeMs: total,
    score: computeScore({ correctCount: correctCountFor(wrongLogLength), totalTimeMs: total, mistakes }),
  }
}

/** "m:ss" for a duration in milliseconds. */
export function formatTime(ms: number): string {
  const s = Math.floor(Math.max(0, Number.isFinite(ms) ? ms : 0) / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
