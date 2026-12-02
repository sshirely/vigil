import { describe, expect, it, vi } from 'vitest'
import { AudioEngine } from '../../audio/AudioEngine'
import { performEnter, WARNING_TEXT } from '../WarningScreen'
import pack from '../../data/defaultPack.json'
import type { QuizPack } from '../../core/quiz'
import { createGameStore } from '../../game/store'

function realStore() {
  return createGameStore({
    pack: pack as unknown as QuizPack,
    seed: 7,
    now: () => 0,
    raf: () => 1,
    caf: () => undefined,
  })
}

describe('WarningScreen performEnter', () => {
  it('creates no context until Enter, then unlocks, sets calm mode and starts', () => {
    const factory = vi.fn(() => {
      throw new Error('no audio in test')
    })
    const engine = new AudioEngine(factory)
    const createEngine = vi.fn(() => engine)
    expect(factory).not.toHaveBeenCalled()
    expect(engine.isUnlocked).toBe(false)

    const store = { setCalmMode: vi.fn() }
    const onEnter = vi.fn()
    performEnter(true, { store, createEngine, onEnter })

    expect(createEngine).toHaveBeenCalledTimes(1)
    expect(factory).toHaveBeenCalledTimes(1)
    expect(store.setCalmMode).toHaveBeenCalledWith(true)
    expect(onEnter).toHaveBeenCalledWith({ calmMode: true, engine })
  })

  it('warns about sound, flashing and jump scare', () => {
    expect(WARNING_TEXT).toMatch(/loud sound/)
    expect(WARNING_TEXT).toMatch(/flashing/)
    expect(WARNING_TEXT).toMatch(/jump scare/)
  })
})

describe('no sound before Enter, Calm Mode carried into run', () => {
  it('play() before unlock creates no context and no audio nodes', () => {
    const factory = vi.fn(() => {
      throw new Error('no audio')
    })
    const builder = vi.fn()
    const engine = new AudioEngine(factory, new Map([['x', builder]]))
    expect(engine.play('x', 1)).toBeUndefined()
    expect(builder).not.toHaveBeenCalled()
    expect(factory).not.toHaveBeenCalled()
    expect(engine.isUnlocked).toBe(false)
  })

  it.each([true, false])('performEnter(%s) stores calmMode and it persists into the run', (calm) => {
    const game = realStore()
    const engine = new AudioEngine(() => {
      throw new Error('no audio')
    })
    expect(game.getState().calmMode).toBe(false)
    performEnter(calm, { store: game, createEngine: () => engine, onEnter: vi.fn() })
    expect(game.getState().calmMode).toBe(calm)
    expect(game.getState().act1.phase).toBe('intro')
    game.advance(500)
    expect(game.getState().calmMode).toBe(calm)
  })
})
