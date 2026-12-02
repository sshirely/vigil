import { describe, it, expect, vi } from 'vitest'
import { AudioEngine, type SoundBuilder } from '../AudioEngine'
import { CONFIG } from '../../core/config'

function node() {
  return { connect: vi.fn(), gain: { value: 1 }, buffer: null as unknown }
}

function mockCtx() {
  const gains: ReturnType<typeof node>[] = []
  const ctx = {
    sampleRate: 100,
    state: 'running',
    destination: {},
    createGain: () => {
      const n = node()
      gains.push(n)
      return n
    },
    createConvolver: () => node(),
    createDynamicsCompressor: () => node(),
    createBuffer: (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) }),
    resume: vi.fn(),
  }
  return { ctx: ctx as unknown as AudioContext, gains }
}

describe('AudioEngine', () => {
  it('creates no context before unlock', () => {
    const factory = vi.fn(() => mockCtx().ctx)
    const e = new AudioEngine(factory)
    e.play('x')
    expect(factory).not.toHaveBeenCalled()
    expect(e.isUnlocked).toBe(false)
    e.unlock()
    expect(factory).toHaveBeenCalledTimes(1)
    expect(e.isUnlocked).toBe(true)
  })

  it('does not throw when AudioContext is unavailable', () => {
    const e = new AudioEngine(() => {
      throw new Error('nope')
    })
    expect(e.unlock()).toBe(false)
    expect(() => e.play('x')).not.toThrow()
    expect(() => e.setMute(true)).not.toThrow()
  })

  it('caps master gain and restores it after mute', () => {
    const { ctx, gains } = mockCtx()
    const e = new AudioEngine(() => ctx)
    e.unlock()
    const master = gains[gains.length - 1]
    expect(master.gain.value).toBe(CONFIG.VOLUME_CAP)
    e.setLevel(5)
    expect(master.gain.value).toBe(CONFIG.VOLUME_CAP)
    e.setLevel(0.5)
    e.setMute(true)
    expect(master.gain.value).toBe(0)
    e.setMute(false)
    expect(master.gain.value).toBe(0.5)
  })

  it('plays registered sounds and ignores unknown ones', () => {
    const { ctx } = mockCtx()
    const builder = vi.fn<Parameters<SoundBuilder>, ReturnType<SoundBuilder>>()
    const e = new AudioEngine(() => ctx, new Map([['drone', builder]]))
    e.unlock()
    e.play('drone', 0.4)
    e.play('missing')
    expect(builder).toHaveBeenCalledTimes(1)
    expect(builder.mock.calls[0][2]).toBe(0.4)
  })
})
