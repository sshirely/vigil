import { describe, expect, it } from 'vitest'
import {
  ANSWER_BEAT_MS,
  EMPTY_LOG_LINE,
  FADE_MS,
  GHOST_LINE_MS,
  QUESTION_BEAT_MS,
  answerText,
  correctCountFor,
  endingResult,
  endingStageAt,
  endingStagedDurationMs,
  readBackLine,
  totalTimeMs,
} from '../endingLogic'
import { computeScore } from '../../core/ending'

describe('endingStageAt', () => {
  it('runs ghost, question/answer pairs, fade, results', () => {
    expect(endingStageAt(0, 2)).toEqual({ kind: 'ghost' })
    expect(endingStageAt(GHOST_LINE_MS, 2)).toEqual({ kind: 'question', index: 0 })
    expect(endingStageAt(GHOST_LINE_MS + QUESTION_BEAT_MS, 2)).toEqual({ kind: 'answer', index: 0 })
    expect(endingStageAt(GHOST_LINE_MS + QUESTION_BEAT_MS + ANSWER_BEAT_MS, 2)).toEqual({ kind: 'question', index: 1 })
    const end = endingStagedDurationMs(2)
    expect(endingStageAt(end - FADE_MS, 2)).toEqual({ kind: 'fade', progress: 0 })
    expect(endingStageAt(end, 2)).toEqual({ kind: 'results' })
  })
  it('shows the empty line when there are no entries', () => {
    expect(endingStageAt(GHOST_LINE_MS, 0)).toEqual({ kind: 'empty' })
    expect(endingStageAt(endingStagedDurationMs(0), 0)).toEqual({ kind: 'results' })
  })
})

describe('empty Wrong_Log ending (Requirement 14.4)', () => {
  it('shows the "nothing to remember" line and no read-back entries when the log is empty', () => {
    expect(EMPTY_LOG_LINE).toBe('You have nothing for me to remember.')
    expect(readBackLine(0)).toBe(EMPTY_LOG_LINE)
    // Between the ghost line and the fade, the only stage is 'empty'; never question/answer.
    const kinds = new Set<string>()
    for (let t = 0; t < endingStagedDurationMs(0); t += 100) kinds.add(endingStageAt(t, 0).kind)
    expect(kinds.has('empty')).toBe(true)
    expect(kinds.has('question')).toBe(false)
    expect(kinds.has('answer')).toBe(false)
  })

  it('does not show the "nothing to remember" line when the log is non-empty', () => {
    expect(readBackLine(1)).toBeNull()
    const kinds = new Set<string>()
    for (let t = 0; t < endingStagedDurationMs(3); t += 100) kinds.add(endingStageAt(t, 3).kind)
    expect(kinds.has('empty')).toBe(false)
    expect(kinds.has('question')).toBe(true)
  })
})

describe('helpers', () => {
  it('uses no-answer wording for timeouts', () => {
    expect(answerText({ questionText: 'q', chosenOptionText: null })).toBe('no answer')
    expect(answerText({ questionText: 'q', chosenOptionText: 'x' })).toBe('x')
  })
  it('selects the empty line only for an empty log', () => {
    expect(readBackLine(0)).toBe(EMPTY_LOG_LINE)
    expect(readBackLine(2)).toBeNull()
  })
  it('sums total time', () => {
    expect(totalTimeMs(1000, 2500)).toBe(3500)
    expect(totalTimeMs(NaN, -5)).toBe(0)
  })
  it('derives score inputs', () => {
    expect(correctCountFor(3)).toBe(7)
    expect(correctCountFor(0)).toBe(10)
    expect(endingResult(3, 1000, 2000, 2).score).toBe(computeScore({ correctCount: 7, totalTimeMs: 3000, mistakes: 2 }))
  })
})
