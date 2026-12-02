/** Pure accessibility text builders (Req 17.5). */

/** Screen-reader text for a 0..100 gauge. */
export function gaugeAriaText(label: string, value: number): string {
  const v = Number.isFinite(value) ? Math.floor(Math.min(100, Math.max(0, value))) : 0
  return `${label} ${v} of 100`
}

/** Screen-reader text for the question timer. */
export function timerAriaText(remainingSec: number): string {
  const s = Math.max(0, Math.ceil(Number.isFinite(remainingSec) ? remainingSec : 0))
  return `${s} ${s === 1 ? 'second' : 'seconds'} remaining`
}

export interface ScreenKey {
  act2Phase?: string | null
  act1Phase: string
}

/** Stable key per screen. Changes when the visible screen changes, not per question. */
export function screenKey({ act1Phase, act2Phase }: ScreenKey): string {
  return act2Phase ? `act2:${act2Phase}` : `act1:${act1Phase === 'question' ? 'question' : act1Phase}`
}

const SCREEN_NAMES: Record<string, string> = {
  'act1:intro': 'The crypt',
  'act1:question': 'Questions',
  'act1:sealed': 'Game over',
  'act1:survived': 'The mummy is sealed in the coffin',
  'act2:chamber1': 'Chamber one: hieroglyph matching',
  'act2:chamber2': 'Chamber two: light sequence',
  'act2:chamber3': 'Chamber three: pedestals',
  'act2:finalRoom': 'The final room',
  'act2:exitRun': 'Run for the exit',
  'act2:caught': 'Game over',
  'act2:drowned': 'Game over',
  'act2:escaped': 'You escaped',
}

/** Polite announcement for a screen change. */
export function screenAnnouncement(key: string): string {
  return SCREEN_NAMES[key] ?? ''
}
