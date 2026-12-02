import { describe, it, expect } from 'vitest'
import {
  digitKeyIndex,
  isPlaybackDone,
  litPadAt,
  nextFocusIndex,
  playbackDurationMs,
  playbackSchedule,
} from '../Chambers/chamberLogic'

describe('chamberLogic', () => {
  it('schedules one non-overlapping slot per pad in order', () => {
    const s = playbackSchedule([2, 0, 3])
    expect(s.map((x) => x.pad)).toEqual([2, 0, 3])
    expect(s[1].startMs).toBeGreaterThanOrEqual(s[0].endMs)
    expect(playbackDurationMs(s)).toBe(s[2].endMs)
  })

  it('reports the lit pad and completion', () => {
    const s = playbackSchedule([1, 2], 100, 50, 0)
    expect(litPadAt(s, 0)).toBe(1)
    expect(litPadAt(s, 120)).toBeNull()
    expect(litPadAt(s, 150)).toBe(2)
    expect(isPlaybackDone(s, 249)).toBe(false)
    expect(isPlaybackDone(s, 250)).toBe(true)
  })

  it('maps digit keys to indices within range', () => {
    expect(digitKeyIndex('1', 4)).toBe(0)
    expect(digitKeyIndex('4', 4)).toBe(3)
    expect(digitKeyIndex('5', 4)).toBeNull()
    expect(digitKeyIndex('a', 4)).toBeNull()
    expect(digitKeyIndex('0', 4)).toBeNull()
  })

  it('moves focus with arrows, clamped to the grid', () => {
    expect(nextFocusIndex(0, 'ArrowRight', 12, 4)).toBe(1)
    expect(nextFocusIndex(3, 'ArrowRight', 12, 4)).toBe(4)
    expect(nextFocusIndex(0, 'ArrowLeft', 12, 4)).toBe(0)
    expect(nextFocusIndex(1, 'ArrowDown', 12, 4)).toBe(5)
    expect(nextFocusIndex(10, 'ArrowDown', 12, 4)).toBe(10)
    expect(nextFocusIndex(5, 'ArrowUp', 12, 4)).toBe(1)
    expect(nextFocusIndex(5, 'x', 12, 4)).toBe(5)
  })
})
