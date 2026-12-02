import { describe, it, expect } from 'vitest'
import pack from '../../data/defaultPack.json'
import type { QuizPack } from '../../core/quiz'
import type { SoundId } from '../../core/act1'
import { createGameStore } from '../store'

const quizPack = pack as unknown as QuizPack

function setup() {
  const played: SoundId[] = []
  const quips: string[] = []
  let t = 0
  let cb: ((t: number) => void) | null = null
  const game = createGameStore({
    pack: quizPack,
    seed: 7,
    ports: { audio: { play: (s) => played.push(s) }, narration: { quip: (k) => quips.push(k) } },
    now: () => t,
    raf: (f) => {
      cb = f
      return 1
    },
    caf: () => {
      cb = null
    },
  })
  const frame = (dt: number) => {
    t += dt
    const f = cb
    cb = null
    f?.(t)
  }
  return { game, played, quips, frame }
}

describe('game store', () => {
  it('starts with act2 null and an intro act1', () => {
    const { game } = setup()
    expect(game.getState().act2).toBeNull()
    expect(game.getState().act1.phase).toBe('intro')
  })

  it('dispatches events, notifies subscribers and performs effects', () => {
    const { game, played, quips } = setup()
    let notified = 0
    game.subscribe(() => notified++)
    game.dispatch({ type: 'start' })
    expect(game.getState().act1.phase).toBe('question')
    game.dispatch({ type: 'answer', index: game.getState().act1.currentCorrectIndex })
    expect(played).toEqual(['tearing'])
    expect(quips).toEqual(['correct'])
    expect(notified).toBeGreaterThan(0)
  })

  it('suppresses sounds but not quips when muted', () => {
    const { game, played, quips } = setup()
    game.setMuted(true)
    game.dispatch({ type: 'start' })
    game.dispatch({ type: 'answer', index: game.getState().act1.currentCorrectIndex })
    expect(played).toEqual([])
    expect(quips).toEqual(['correct'])
  })

  it('retry restarts act1 with a new seed and wrap 0, keeping calmMode and muted', () => {
    const { game } = setup()
    game.setCalmMode(true)
    game.setMuted(true)
    game.dispatch({ type: 'start' })
    for (let i = 0; i < 5 && game.getState().act1.phase === 'question'; i++) {
      game.dispatch({ type: 'answer', index: (game.getState().act1.currentCorrectIndex + 1) % 4 })
      game.dispatch({ type: 'next' })
    }
    expect(game.getState().act1.phase).toBe('sealed')
    game.retry(12345)
    const s = game.getState()
    expect(s.seed).toBe(12345)
    expect(s.act1.phase).toBe('intro')
    expect(s.act1.wrap).toBe(0)
    expect(s.act1.wrongLog).toEqual([])
    expect(s.calmMode).toBe(true)
    expect(s.muted).toBe(true)
  })

  it('retry after sealing deals a fresh question order from the new seed', () => {
    const { game } = setup()
    game.dispatch({ type: 'start' })
    for (let i = 0; i < 10 && game.getState().act1.phase === 'question'; i++) {
      game.dispatch({ type: 'answer', index: (game.getState().act1.currentCorrectIndex + 1) % 4 })
      game.dispatch({ type: 'next' })
    }
    expect(game.getState().act1.phase).toBe('sealed')
    const before = game.getState().act1.order
    const orders = [1, 2, 3, 4, 5].map((seed) => {
      game.retry(seed)
      return game.getState().act1.order
    })
    expect(orders.some((o) => o.join() !== before.join())).toBe(true)
    game.retry(7)
    expect(game.getState().act1.order).toEqual(before)
    expect(game.getState().act1.wrap).toBe(0)
    expect(game.getState().act1.phase).toBe('intro')
  })

  it('advances act1 time via fixed steps on rAF frames', () => {
    const { game, frame } = setup()
    game.dispatch({ type: 'start' })
    game.start()
    for (let i = 0; i < 10; i++) frame(200)
    expect(game.getState().act1.nowMs).toBeGreaterThan(1900)
    game.stop()
    const n = game.getState().act1.nowMs
    frame(1000)
    expect(game.getState().act1.nowMs).toBe(n)
  })

  it('startAct2 creates act2 with the act1 clue and a derived seed', () => {
    const { game } = setup()
    expect(game.getState().act2).toBeNull()
    game.startAct2()
    const a2 = game.getState().act2!
    expect(a2.phase).toBe('chamber1')
    expect(a2.clueId).toBe(game.getState().act1.clueId)
  })

  it('routes act2 events and performs their effects; ignores them before startAct2', () => {
    const { game, played } = setup()
    game.dispatch({ type: 'flipCard', cardId: 0 })
    expect(game.getState().act2).toBeNull()
    game.startAct2()
    const cards = game.getState().act2!.hieroglyph.cards
    for (const c of cards) {
      if (game.getState().act2!.hieroglyph.cards[c.id].matched) continue
      const mate = cards.find((o) => o.id !== c.id && o.symbol === c.symbol)!
      game.dispatch2({ type: 'flipCard', cardId: c.id })
      game.dispatch({ type: 'flipCard', cardId: mate.id })
    }
    expect(game.getState().act2!.phase).toBe('chamber2')
    expect(played).toContain('stoneDoor')
  })

  it('ticks act2 (not act1) on rAF frames while act2 is active, and retry clears it', () => {
    const { game, frame } = setup()
    game.dispatch({ type: 'start' })
    game.startAct2()
    const a1 = game.getState().act1.nowMs
    game.start()
    for (let i = 0; i < 5; i++) frame(200)
    expect(game.getState().act2!.elapsedMs).toBeGreaterThan(900)
    expect(game.getState().act1.nowMs).toBe(a1)
    game.stop()
    game.retry(3)
    expect(game.getState().act2).toBeNull()
  })
})
