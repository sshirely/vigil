import { describe, it, expect } from 'vitest'
import { act2Step, createAct2State, type Act2State } from '../act2'
import { CONFIG } from '../config'

const fresh = () => createAct2State('eye', 42)

/** Finds a flip pair that matches / mismatches in chamber 1. */
function pairs(s: Act2State) {
  const cards = s.hieroglyph.cards
  const match: [number, number][] = []
  for (const symbol of new Set(cards.map((c) => c.symbol))) {
    const ids = cards.filter((c) => c.symbol === symbol).map((c) => c.id)
    match.push([ids[0], ids[1]])
  }
  const bad: [number, number] = [match[0][0], match[1][0]]
  return { match, bad }
}

function solveChamber1(s: Act2State) {
  let st = s
  let effects: unknown[] = []
  for (const [a, b] of pairs(s).match) {
    st = act2Step(st, { type: 'flipCard', cardId: a }).state
    const r = act2Step(st, { type: 'flipCard', cardId: b })
    st = r.state
    effects = r.effects
  }
  return { st, effects }
}

describe('act2', () => {
  it('starts in chamber1 with ghost 20, water 0', () => {
    const s = fresh()
    expect(s.phase).toBe('chamber1')
    expect(s.ghost).toBe(20)
    expect(s.water).toBe(0)
  })

  it('tick raises ghost at 0.6/s and never water', () => {
    const s = act2Step(fresh(), { type: 'tick', dtMs: 10000 }).state
    expect(s.ghost).toBeCloseTo(26)
    expect(s.water).toBe(0)
  })

  it('a Mistake adds ghost +8 and water +12', () => {
    const s0 = fresh()
    const { bad } = pairs(s0)
    let s = act2Step(s0, { type: 'flipCard', cardId: bad[0] }).state
    s = act2Step(s, { type: 'flipCard', cardId: bad[1] }).state
    expect(s.ghost).toBe(28)
    expect(s.water).toBe(12)
  })

  it('solving chamber 1 plays stoneDoor and advances to chamber2', () => {
    const { st, effects } = solveChamber1(fresh())
    expect(st.phase).toBe('chamber2')
    expect(effects).toContainEqual({ type: 'play', sound: 'stoneDoor' })
    expect(st.water).toBe(0)
  })

  it('walks chambers in order to finalRoom', () => {
    let { st } = solveChamber1(fresh())
    for (const pad of st.sequence.sequence) st = act2Step(st, { type: 'pressPad', pad }).state
    expect(st.phase).toBe('chamber3')
    const id = st.pedestal.pedestals.indexOf('eye')
    st = act2Step(st, { type: 'choosePedestal', id }).state
    expect(st.phase).toBe('finalRoom')
  })

  it('ignores events for the wrong chamber', () => {
    const s = fresh()
    expect(act2Step(s, { type: 'pressPad', pad: 0 }).state).toBe(s)
    expect(act2Step(s, { type: 'choosePedestal', id: 0 }).state).toBe(s)
  })

  it('ghost reaching 100 yields caught and freezes state', () => {
    const s = act2Step(fresh(), { type: 'tick', dtMs: 200000 }).state
    expect(s.phase).toBe('caught')
    expect(s.ghost).toBe(100)
    expect(act2Step(s, { type: 'tick', dtMs: 1000 }).state).toBe(s)
  })

  it('water reaching 100 first yields drowned; both at once yields caught', () => {
    let s: Act2State = { ...fresh(), ghost: 0, water: 90 }
    const { bad } = pairs(s)
    s = act2Step(s, { type: 'flipCard', cardId: bad[0] }).state
    s = act2Step(s, { type: 'flipCard', cardId: bad[1] }).state
    expect(s.phase).toBe('drowned')
    expect(s.water).toBe(CONFIG.METER_MAX)

    let both: Act2State = { ...fresh(), ghost: 95, water: 95 }
    both = act2Step(both, { type: 'flipCard', cardId: bad[0] }).state
    both = act2Step(both, { type: 'flipCard', cardId: bad[1] }).state
    expect(both.phase).toBe('caught')
  })
})
