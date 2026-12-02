import { levelFromHeartbeatHz, levelFromTickPitch } from '../audio/sounds/act1'
import type { LoopPlayer } from '../audio/loops'
import { LoopManager } from '../audio/loops'
import type { Act1State } from '../core/act1'
import { heartbeatHz } from '../core/audioMap'
import { CONFIG } from '../core/config'
import { remainingSec, tickPitch } from '../core/timer'

/** Heartbeat level used during the intro (slow, calm rate). */
export const INTRO_HEARTBEAT_LEVEL = 0.15

/** Continuous Act 1 ambience, started in the intro and kept through the questions. */
export const ACT1_AMBIENT_LOOPS = { drone: 0.6, wind: 0.5, drips: 0.5 } as const

/** Restart the heartbeat only when its level moved at least this much. */
export const HEARTBEAT_RESTART_DELTA = 0.04

export type Act1AudioInput = Pick<Act1State, 'phase' | 'wrap' | 'nowMs' | 'questionStartMs' | 'answeredCurrent'>

/** Act 1 ambience plays during the intro and the questions only (Req 16.5). */
export function isAct1AmbienceActive(phase: Act1State['phase']): boolean {
  return phase === 'intro' || phase === 'question'
}

/** Heartbeat level for the state: calm in the intro, else following heartbeatHz(wrap) (Req 16.3). */
export function heartbeatLevelFor(s: Pick<Act1State, 'phase' | 'wrap'>): number {
  return s.phase === 'intro' ? INTRO_HEARTBEAT_LEVEL : levelFromHeartbeatHz(heartbeatHz(s.wrap))
}

export function shouldRestartHeartbeat(prevLevel: number | null, nextLevel: number): boolean {
  return prevLevel === null || Math.abs(nextLevel - prevLevel) >= HEARTBEAT_RESTART_DELTA
}

/**
 * Tick for the last TICK_RISE_WINDOW_SEC seconds of an open question: one tick per
 * whole second remaining, with a level from tickPitch. Returns null when no tick is due.
 */
export function tickFor(s: Act1AudioInput): { key: string; level: number } | null {
  if (s.phase !== 'question' || s.answeredCurrent) return null
  const remaining = remainingSec(s.questionStartMs, s.nowMs)
  if (!(remaining > 0) || !(remaining < CONFIG.TICK_RISE_WINDOW_SEC)) return null
  return {
    key: `${s.questionStartMs}:${Math.ceil(remaining)}`,
    level: levelFromTickPitch(tickPitch(remaining)),
  }
}

export interface Act1AudioPlayer extends LoopPlayer {
  play(sound: string, level?: number): (() => void) | undefined
}

/** Drives Act 1 loops and ticks from state. Call sync on every state change, stop on exit. */
export class Act1Audio {
  private readonly loops: LoopManager
  private heartbeatLevel: number | null = null
  private lastTickKey: string | null = null

  constructor(private readonly player: Act1AudioPlayer) {
    this.loops = new LoopManager(player)
  }

  sync(s: Act1AudioInput): void {
    if (!isAct1AmbienceActive(s.phase)) {
      this.stop()
      return
    }
    for (const [name, level] of Object.entries(ACT1_AMBIENT_LOOPS)) {
      if (!this.loops.isRunning(name)) this.loops.startLoop(name, level)
    }
    const hb = heartbeatLevelFor(s)
    if (!this.loops.isRunning('heartbeat') || shouldRestartHeartbeat(this.heartbeatLevel, hb)) {
      this.loops.startLoop('heartbeat', hb)
      this.heartbeatLevel = hb
    }
    const tick = tickFor(s)
    if (tick && tick.key !== this.lastTickKey) {
      this.lastTickKey = tick.key
      this.player.play('ticking', tick.level)
    }
  }

  /** Stop every Act 1 loop. Safe to call repeatedly. */
  stop(): void {
    this.loops.stopAll()
    this.heartbeatLevel = null
    this.lastTickKey = null
  }
}
