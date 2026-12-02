import { useEffect, useState } from 'react'

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

/** Under reduced motion, fades last this many times longer (slow, gentle, no flash). */
export const REDUCED_FADE_FACTOR = 2

type MatchMediaFn = (query: string) => { matches: boolean }

/** Pure: reads the preference from a matchMedia function. Missing or throwing matchMedia reads as false. */
export function readReducedMotion(
  matchMedia: MatchMediaFn | undefined = typeof window !== 'undefined' ? window.matchMedia?.bind(window) : undefined,
): boolean {
  if (typeof matchMedia !== 'function') return false
  try {
    return !!matchMedia(REDUCED_MOTION_QUERY)?.matches
  } catch {
    return false
  }
}

/** Pure: fade duration for the given base, slowed under reduced motion. */
export function fadeDurationMs(baseMs: number, reducedMotion: boolean): number {
  return reducedMotion ? baseMs * REDUCED_FADE_FACTOR : baseMs
}

/** Tracks the OS prefers-reduced-motion setting, updating on change. SSR safe. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => readReducedMotion())
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mql = window.matchMedia(REDUCED_MOTION_QUERY)
    const onChange = () => setReduced(mql.matches)
    onChange()
    mql.addEventListener?.('change', onChange)
    return () => mql.removeEventListener?.('change', onChange)
  }, [])
  return reduced
}
