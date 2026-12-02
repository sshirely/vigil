// Pure helpers for the chamber UIs (no DOM, no timers).

/** How long a mismatched pair stays face-up before turning back (ms). */
export const PAIR_REVEAL_MS = 600
/** Light_Sequence playback timing (ms). */
export const PAD_LIT_MS = 600
export const PAD_GAP_MS = 250
/** Pause before the first light. */
export const PLAYBACK_LEAD_MS = 500

export interface PlaybackSlot {
  pad: number
  startMs: number
  endMs: number
}

/** Schedule of lit pads: one slot per sequence entry, in order. */
export function playbackSchedule(
  sequence: readonly number[],
  litMs: number = PAD_LIT_MS,
  gapMs: number = PAD_GAP_MS,
  leadMs: number = PLAYBACK_LEAD_MS,
): PlaybackSlot[] {
  return sequence.map((pad, i) => {
    const startMs = leadMs + i * (litMs + gapMs)
    return { pad, startMs, endMs: startMs + litMs }
  })
}

/** Time at which playback has finished and input is accepted. */
export function playbackDurationMs(schedule: readonly PlaybackSlot[]): number {
  return schedule.length === 0 ? 0 : schedule[schedule.length - 1].endMs
}

/** The pad lit at `elapsedMs`, or null between lights / after the end. */
export function litPadAt(schedule: readonly PlaybackSlot[], elapsedMs: number): number | null {
  for (const s of schedule) if (elapsedMs >= s.startMs && elapsedMs < s.endMs) return s.pad
  return null
}

export function isPlaybackDone(schedule: readonly PlaybackSlot[], elapsedMs: number): boolean {
  return elapsedMs >= playbackDurationMs(schedule)
}

/** Maps a digit key ('1'..'N') to a zero-based index, else null. */
export function digitKeyIndex(key: string, count: number): number | null {
  if (!/^[1-9]$/.test(key)) return null
  const i = Number(key) - 1
  return i < count ? i : null
}

/** Next focus index for an arrow key in a grid with `cols` columns (clamped, no wrap). */
export function nextFocusIndex(current: number, key: string, count: number, cols: number): number {
  if (count <= 0) return 0
  let next = current
  if (key === 'ArrowRight') next = current + 1
  else if (key === 'ArrowLeft') next = current - 1
  else if (key === 'ArrowDown') next = current + cols
  else if (key === 'ArrowUp') next = current - cols
  else if (key === 'Home') next = 0
  else if (key === 'End') next = count - 1
  return next < 0 || next >= count ? current : next
}
