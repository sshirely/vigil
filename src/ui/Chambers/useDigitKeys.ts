import { useEffect } from 'react'
import { isTypingTarget } from '../MuteButton'
import { digitKeyIndex } from './chamberLogic'

/** Calls `onIndex` for keys 1..count while `enabled`. */
export function useDigitKeys(count: number, enabled: boolean, onIndex: (i: number) => void): void {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || isTypingTarget(e.target)) return
      const i = digitKeyIndex(e.key, count)
      if (i !== null) onIndex(i)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [count, enabled, onIndex])
}
