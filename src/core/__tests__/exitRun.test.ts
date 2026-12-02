import { describe, expect, it } from 'vitest'
import { act2Step, createAct2State, type Act2State } from '../act2'
import { CONFIG } from '../config'
import { advanceStep, advanceTime, createExitState, exitOutcome } from '../exitRun'
import { layoutPedestals } from '../pedestal'

describe('exitRun', () => {
  it('escapes at exactly 12 steps within time', () => {
    let s = createExitState()
    for (let i = 0; i < 11; i++) s = advanceStep(s)
    expect(exitOutcome(s)).toBeNull()
    s = advanceStep(advanceTime(s, 9999))
    expect(exitOutcome(s)).toBe('escaped')
    expect(advanceStep(s)).toBe(s)
  })

  it('is caught when 10s elapse with fewer than 12 steps', () => {
    let s = advanceStep(createExitState())
    s = advanceTime(s, CONFIG.EXIT_TIME_SEC * 1000)
    expect(exitOutcome(s)).toBe('caught')
    expect(advanceStep(s)).toBe(s)
  })

  it('does not escape when the 12th step comes after time ran out', () => {
    const s = { steps: 11, elapsedMs: 10000, outcome: null }
    expect(exitOutcome(advanceStep(s))).toBe('caught')
  })
})

describe('act2 final room and exit run', () => {
  const base = createAct2State('ankh', 7)
  const fr = layoutPedestals(base.rng, 'ankh')
  const final: Act2State = { ...base, phase: 'finalRoom', finalPedestal: fr.value, rng: fr.rng }
  const good = fr.value.pedestals.indexOf('ankh')
  const bad = good === 0 ? 1 : 0

  it('lays out 4 distinct symbols including the clue once on entering the final room', () => {
    expect(new Set(fr.value.pedestals).size).toBe(4)
    expect(fr.value.pedestals.filter((p) => p === 'ankh')).toHaveLength(1)
  })

  it('wrong pedestal registers a mistake and keeps coffin unplaced', () => {
    const r = act2Step(final, { type: 'placeCoffin', id: bad })
    expect(r.state.phase).toBe('finalRoom')
    expect(r.state.coffinPlaced).toBe(false)
    expect(r.state.ghost).toBe(final.ghost + CONFIG.MISTAKE_GHOST_DELTA)
    expect(r.state.water).toBe(final.water + CONFIG.MISTAKE_WATER_DELTA)
    expect(r.state.mistakes).toBe(1)
  })

  it('correct pedestal plays thud and starts the exit run; 12 steps escape', () => {
    let r = act2Step(final, { type: 'placeCoffin', id: good })
    expect(r.effects).toEqual([{ type: 'play', sound: 'pedestalThud' }])
    expect(r.state.phase).toBe('exitRun')
    expect(r.state.coffinPlaced).toBe(true)
    for (let i = 0; i < 11; i++) r = act2Step(r.state, { type: 'step' })
    expect(r.state.phase).toBe('exitRun')
    r = act2Step(r.state, { type: 'step' })
    expect(r.state.phase).toBe('escaped')
    expect(r.effects).toEqual([{ type: 'play', sound: 'exitDoor' }])
  })

  it('is caught when the exit timer runs out first', () => {
    let r = act2Step(final, { type: 'placeCoffin', id: good })
    r = act2Step(r.state, { type: 'step' })
    for (let i = 0; i < 9; i++) r = act2Step(r.state, { type: 'tick', dtMs: 1000 })
    expect(r.state.phase).toBe('exitRun')
    r = act2Step(r.state, { type: 'tick', dtMs: 1000 })
    expect(r.state.phase).toBe('caught')
  })

  it('ghost reaching 100 during the exit run is caught', () => {
    let r = act2Step({ ...final, ghost: 99.9 }, { type: 'placeCoffin', id: good })
    r = act2Step(r.state, { type: 'tick', dtMs: 1000 })
    expect(r.state.phase).toBe('caught')
  })

  it('step is ignored outside the exit run', () => {
    expect(act2Step(final, { type: 'step' }).state).toBe(final)
  })
})
