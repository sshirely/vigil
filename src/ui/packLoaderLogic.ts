import { CONFIG } from '../core/config'
import { parsePack } from '../core/pack'
import type { QuizPack } from '../core/quiz'

export interface LoadPackResult {
  /** The pack that should be active after this load (the current one on error). */
  pack: QuizPack
  errors: string[]
  title: string
  ok: boolean
}

/** True when a file exceeds the pack size limit; checked before reading it. */
export function fileTooLarge(size: number): boolean {
  return !(size <= CONFIG.MAX_PACK_BYTES)
}

export const FILE_TOO_LARGE_MESSAGE = `pack is larger than ${CONFIG.MAX_PACK_BYTES / 1024} KB`

/** Parses pack text. On any error the current pack is returned unchanged. Never throws. */
export function loadPackFromText(text: string, current: QuizPack): LoadPackResult {
  try {
    const r = parsePack(text)
    if (r.valid && r.pack) return { pack: r.pack, errors: [], title: r.pack.title, ok: true }
    const errors = r.errors.length > 0 ? r.errors : ['pack could not be read']
    return { pack: current, errors, title: current.title, ok: false }
  } catch {
    return { pack: current, errors: ['pack could not be read'], title: current.title, ok: false }
  }
}
