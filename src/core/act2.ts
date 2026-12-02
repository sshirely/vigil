// Pure Act 2 reducer (no DOM, Date, or Math.random). Time enters only through tick events.
import type { SoundId } from './act1'
import { CONFIG } from './config'
import type { HieroglyphId } from './clue'
import { dealCards, flip, type HieroglyphState } from './hieroglyph'
import { choosePedestal, layoutPedestals, type PedestalState } from './pedestal'
import { createRng, type RngState } from './rng'
import { advanceStep, advanceTime, createExitState, type ExitState } from './exitRun'
import { generateSequence, pressPad, type SequenceState } from './sequence'

export type Act2Phase =
  | 'chamber1'
  | 'chamber2'
  | 'chamber3'
  | 'finalRoom'
  | 'exitRun'
  | 'caught'
  | 'drowned'
  | 'escaped'

export interface Act2State {
  readonly phase: Act2Phase
  /** 0..100 */
  readonly ghost: number
  /** 0..100. Rises only through Mistakes. */
  readonly water: number
  readonly rng: RngState
  readonly clueId: HieroglyphId
  /** Chamber 1: hieroglyph matching. */
  readonly hieroglyph: HieroglyphState
  /** Chamber 2: light sequence. */
  readonly sequence: SequenceState
  /** Chamber 3: pedestals. */
  readonly pedestal: PedestalState
  /** Total Mistakes so far. */
  readonly mistakes: number
  readonly elapsedMs: number
  /** Final room pedestals (laid out when chamber 3 is solved). */
  readonly finalPedestal: PedestalState | null
  readonly coffinPlaced: boolean
  readonly exit: ExitState
}

export type Act2Effect = { type: 'play'; sound: SoundId }

export type Act2Event =
  | { type: 'tick'; dtMs: number }
  | { type: 'flipCard'; cardId: number }
  | { type: 'pressPad'; pad: number }
  | { type: 'choosePedestal'; id: number }
  | { type: 'placeCoffin'; id: number }
  | { type: 'step' }

export interface Act2Result {
  state: Act2State
  effects: Act2Effect[]
}

const clamp = (v: number): number => Math.min(CONFIG.METER_MAX, Math.max(CONFIG.METER_MIN, v))

/** Creates Act 2 in chamber1 with ghost=20, water=0. Accepts a numeric seed or an RngState. */
export function createAct2State(clueId: HieroglyphId, seedOrRng: number | RngState): Act2State {
  const rng0 = typeof seedOrRng === 'number' ? createRng(seedOrRng) : seedOrRng
  const deal = dealCards(rng0)
  const seq = generateSequence(deal.rng)
  const ped = layoutPedestals(seq.rng, clueId)
  return {
    phase: 'chamber1',
    ghost: CONFIG.GHOST_START,
    water: CONFIG.METER_MIN,
    rng: ped.rng,
    clueId,
    hieroglyph: deal.value,
    sequence: seq.value,
    pedestal: ped.value,
    mistakes: 0,
    elapsedMs: 0,
    finalPedestal: null,
    coffinPlaced: false,
    exit: createExitState(),
  }
}

function isTerminal(phase: Act2Phase): boolean {
  return phase === 'caught' || phase === 'drowned' || phase === 'escaped'
}

/**
 * Applies the meter-derived outcome. If one update pushes both meters to 100,
 * 'caught' wins (ghost is checked first). Terminal outcomes freeze the state.
 */
function withOutcome(state: Act2State, effects: Act2Effect[]): Act2Result {
  if (state.ghost >= CONFIG.METER_MAX) return { state: { ...state, phase: 'caught' }, effects }
  if (state.water >= CONFIG.METER_MAX) return { state: { ...state, phase: 'drowned' }, effects }
  return { state, effects }
}

function applyMistake(state: Act2State): Act2State {
  return {
    ...state,
    ghost: clamp(state.ghost + CONFIG.MISTAKE_GHOST_DELTA),
    water: clamp(state.water + CONFIG.MISTAKE_WATER_DELTA),
    mistakes: state.mistakes + 1,
  }
}

const DOOR: Act2Effect = { type: 'play', sound: 'stoneDoor' }

/** Pure reducer for Act 2. Effects are descriptors for the caller to perform. */
export function act2Step(state: Act2State, event: Act2Event): Act2Result {
  if (isTerminal(state.phase)) return { state, effects: [] }

  switch (event.type) {
    case 'tick': {
      if (!Number.isFinite(event.dtMs) || event.dtMs <= 0) return { state, effects: [] }
      const ticked: Act2State = {
        ...state,
        ghost: clamp(state.ghost + (CONFIG.GHOST_RATE_PER_SEC * event.dtMs) / 1000),
        elapsedMs: state.elapsedMs + event.dtMs,
        exit: state.phase === 'exitRun' ? advanceTime(state.exit, event.dtMs) : state.exit,
      }
      // Meters first: ghost 100 -> caught, water 100 -> drowned; then the exit timer.
      const r = withOutcome(ticked, [])
      if (r.state.phase === 'exitRun' && r.state.exit.outcome === 'caught') {
        return { state: { ...r.state, phase: 'caught' }, effects: r.effects }
      }
      return r
    }
    case 'flipCard': {
      if (state.phase !== 'chamber1') return { state, effects: [] }
      const r = flip(state.hieroglyph, event.cardId)
      let next: Act2State = { ...state, hieroglyph: r.state }
      const effects: Act2Effect[] = []
      if (r.mistake) next = applyMistake(next)
      if (r.state.solved) {
        next = { ...next, phase: 'chamber2' }
        effects.push(DOOR)
      }
      return withOutcome(next, effects)
    }
    case 'pressPad': {
      if (state.phase !== 'chamber2') return { state, effects: [] }
      const r = pressPad(state.sequence, event.pad)
      let next: Act2State = { ...state, sequence: r.state }
      const effects: Act2Effect[] = []
      if (r.mistake) next = applyMistake(next)
      if (r.state.solved) {
        next = { ...next, phase: 'chamber3' }
        effects.push(DOOR)
      }
      return withOutcome(next, effects)
    }
    case 'choosePedestal': {
      if (state.phase !== 'chamber3') return { state, effects: [] }
      const r = choosePedestal(state.pedestal, event.id)
      let next: Act2State = { ...state, pedestal: r.state }
      const effects: Act2Effect[] = []
      if (r.mistake) next = applyMistake(next)
      if (r.state.solved) {
        const layout = layoutPedestals(next.rng, next.clueId)
        next = { ...next, phase: 'finalRoom', finalPedestal: layout.value, rng: layout.rng }
        effects.push(DOOR)
      }
      return withOutcome(next, effects)
    }
    case 'placeCoffin': {
      if (state.phase !== 'finalRoom' || !state.finalPedestal) return { state, effects: [] }
      const r = choosePedestal(state.finalPedestal, event.id)
      let next: Act2State = { ...state, finalPedestal: r.state }
      const effects: Act2Effect[] = []
      if (r.mistake) next = applyMistake(next)
      if (r.state.solved) {
        next = { ...next, coffinPlaced: true, phase: 'exitRun', exit: createExitState() }
        effects.push({ type: 'play', sound: 'pedestalThud' })
      }
      return withOutcome(next, effects)
    }
    case 'step': {
      if (state.phase !== 'exitRun') return { state, effects: [] }
      const exit = advanceStep(state.exit)
      if (exit.outcome === 'escaped') {
        return { state: { ...state, exit, phase: 'escaped' }, effects: [{ type: 'play', sound: 'exitDoor' }] }
      }
      if (exit.outcome === 'caught') return { state: { ...state, exit, phase: 'caught' }, effects: [] }
      return { state: { ...state, exit }, effects: [] }
    }
  }
}
