import { createStore, type StoreApi } from 'zustand/vanilla'
import { act1Step, createAct1State, type Act1Effect, type Act1Event, type Act1State } from '../core/act1'
import { act2Step, createAct2State, type Act2Event, type Act2State } from '../core/act2'
import { nextBestScore, readBestScore } from '../core/bestScore'
import { CONFIG } from '../core/config'
import { fixedStep } from '../core/loop'
import type { QuizPack } from '../core/quiz'
import { createNoopPorts, performEffects, type EffectPorts } from './effects'

export type { Act2State }

export interface RunState {
  seed: number
  calmMode: boolean
  muted: boolean
  act1: Act1State
  act2: Act2State | null
  bestScore: number
  /** Active quiz pack; used by the next run (retry). */
  pack: QuizPack
}

export const BEST_SCORE_KEY = 'the-wrapping:best-score'

export interface BestScoreStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

function defaultStorage(): BestScoreStorage | undefined {
  try {
    return typeof window !== 'undefined' ? window.localStorage : undefined
  } catch {
    return undefined
  }
}

export interface GameDeps {
  pack: QuizPack
  seed: number
  calmMode?: boolean
  bestScore?: number
  /** Persistence for Best_Score. Defaults to window.localStorage when available. */
  storage?: BestScoreStorage
  ports?: EffectPorts
  /** Milliseconds clock. Defaults to performance.now. */
  now?: () => number
  /** Defaults to window.requestAnimationFrame. */
  raf?: (cb: (t: number) => void) => number
  caf?: (id: number) => void
}

/** Longest frame gap simulated, so a background tab does not trigger a burst of steps. */
export const MAX_FRAME_MS = 250

export interface GameStore {
  /** Current run state. */
  getState(): RunState
  subscribe(listener: (state: RunState, prev: RunState) => void): () => void
  /** Sends a UI event to the Act 1 reducer and performs its effects. */
  dispatch(event: Act1Event | Act2Event): void
  /** Sends an event to the Act 2 reducer (no-op when Act 2 is not active). */
  dispatch2(event: Act2Event): void
  /** Starts Act 2 using the clue chosen in Act 1 and a seed derived from the run seed. */
  startAct2(): void
  setMuted(muted: boolean): void
  setCalmMode(calmMode: boolean): void
  /** Sets the active pack for the NEXT run. Does not touch the run in progress. */
  setPack(pack: QuizPack): void
  /** Raises Best_Score if the score beats it and persists it. Never throws. */
  recordScore(score: number): void
  /** Replaces the effect ports (e.g. once the audio engine exists). */
  setPorts(ports: EffectPorts): void
  /** Restarts Act 1 with a new seed and Wrap_Level 0, keeping calmMode and muted. */
  retry(seed?: number): void
  /** Starts the rAF loop. Safe to call twice. */
  start(): void
  stop(): void
  /** Feeds elapsed real time through the fixed-step accumulator. Used by the rAF loop. */
  advance(dtMs: number): void
}

export function createGameStore(deps: GameDeps): GameStore {
  let ports = deps.ports ?? createNoopPorts()
  const now = deps.now ?? (() => performance.now())
  const raf = deps.raf ?? ((cb) => window.requestAnimationFrame(cb))
  const caf = deps.caf ?? ((id) => window.cancelAnimationFrame(id))

  let storage: BestScoreStorage | undefined
  try {
    storage = deps.storage ?? defaultStorage()
  } catch {
    storage = undefined
  }
  let storedBest = 0
  try {
    storedBest = readBestScore(storage?.getItem(BEST_SCORE_KEY))
  } catch {
    storedBest = 0
  }

  const store: StoreApi<RunState> = createStore<RunState>(() => ({
    seed: deps.seed,
    calmMode: deps.calmMode ?? false,
    muted: false,
    act1: createAct1State(deps.pack, deps.seed),
    act2: null,
    bestScore: nextBestScore(storedBest, deps.bestScore ?? 0),
    pack: deps.pack,
  }))

  let accumulator = 0
  let rafId: number | null = null
  let last = 0

  function perform(effects: readonly Act1Effect[]): void {
    if (!store.getState().muted) performEffects(effects, ports)
    else performEffects(effects.filter((e) => e.type !== 'play'), ports)
  }

  function dispatch2(event: Act2Event): void {
    const { act2 } = store.getState()
    if (!act2) return
    const result = act2Step(act2, event)
    if (result.state !== act2) store.setState({ act2: result.state })
    perform(result.effects)
  }

  function startAct2(): void {
    const { act1, seed } = store.getState()
    accumulator = 0
    store.setState({ act2: createAct2State(act1.clueId, (seed ^ 0x9e3779b9) >>> 0) })
  }

  function dispatch(event: Act1Event | Act2Event): void {
    if (event.type === 'tick' && store.getState().act2) return dispatch2(event)
    if (
      event.type === 'flipCard' ||
      event.type === 'pressPad' ||
      event.type === 'choosePedestal' ||
      event.type === 'placeCoffin' ||
      event.type === 'step'
    ) {
      return dispatch2(event)
    }
    const { act1 } = store.getState()
    const result = act1Step(act1, event)
    if (result.state !== act1) store.setState({ act1: result.state })
    perform(result.effects)
  }

  function advance(dtMs: number): void {
    const { steps, remainderMs } = fixedStep(accumulator, Math.min(dtMs, MAX_FRAME_MS))
    accumulator = remainderMs
    for (let i = 0; i < steps; i++) dispatch({ type: 'tick', dtMs: CONFIG.STEP_MS })
  }

  function frame(): void {
    const t = now()
    const dt = t - last
    last = t
    advance(dt)
    rafId = raf(frame)
  }

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    dispatch,
    dispatch2,
    startAct2,
    advance,
    setMuted: (muted) => store.setState({ muted }),
    setCalmMode: (calmMode) => store.setState({ calmMode }),
    setPack: (pack) => store.setState({ pack }),
    recordScore(score) {
      const next = nextBestScore(store.getState().bestScore, score)
      if (next !== store.getState().bestScore) store.setState({ bestScore: next })
      try {
        storage?.setItem(BEST_SCORE_KEY, String(next))
      } catch {
        // Storage may be full or blocked; the in-memory value still stands.
      }
    },
    setPorts(next) {
      ports = next
    },
    retry(seed = (Math.random() * 2 ** 32) >>> 0) {
      accumulator = 0
      store.setState({ seed, act1: createAct1State(store.getState().pack, seed), act2: null })
    },
    start() {
      if (rafId !== null) return
      last = now()
      accumulator = 0
      rafId = raf(frame)
    },
    stop() {
      if (rafId === null) return
      caf(rafId)
      rafId = null
    },
  }
}
