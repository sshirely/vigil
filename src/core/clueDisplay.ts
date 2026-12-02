import { CONFIG } from './config'
import { HIEROGLYPHS, type HieroglyphId } from './clue'

/** True once the Symbol_Clue has been on screen for the minimum display time (Req 10.4). */
export function clueDisplayDone(elapsedMs: number): boolean {
  return Number.isFinite(elapsedMs) && elapsedMs >= CONFIG.CLUE_MIN_DISPLAY_MS
}

/** Remaining milliseconds before the clue display is done (0 when done). */
export function clueDisplayRemainingMs(elapsedMs: number): number {
  const e = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0
  return Math.max(0, CONFIG.CLUE_MIN_DISPLAY_MS - e)
}

const NAMES: Record<HieroglyphId, string> = {
  ankh: 'ankh',
  eye: 'eye',
  scarab: 'scarab beetle',
  feather: 'feather',
  sun: 'sun disc',
  serpent: 'serpent',
}

/** Accessible text name for a symbol. */
export function clueName(id: HieroglyphId): string {
  return NAMES[id]
}

export const CLUE_IDS = HIEROGLYPHS
