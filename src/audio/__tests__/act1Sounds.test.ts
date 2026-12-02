import { describe, it, expect, vi, afterEach } from 'vitest'
import { ACT1_SOUNDS, registerAct1Sounds, heartbeatHzFromLevel, levelFromHeartbeatHz, tickPitchFromLevel, levelFromTickPitch } from '../sounds/act1'
import { AudioEngine } from '../AudioEngine'
import { CONFIG } from '../../core/config'

function param() {
  return {
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  }
}
function node(extra: object = {}) {
  return {
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    gain: param(),
    frequency: param(),
    Q: param(),
    ...extra,
  }
}
function fullCtx() {
  return {
    sampleRate: 100,
    currentTime: 0,
    createGain: () => node(),
    createOscillator: () => node(),
    createBiquadFilter: () => node(),
    createBufferSource: () => node(),
    createBuffer: (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) }),
  } as unknown as AudioContext
}

afterEach(() => {
  vi.useRealTimers()
})

describe('act1 sounds', () => {
  it('registers every expected name and none throw', () => {
    const out = { input: node() as unknown as AudioNode }
    expect(Object.keys(ACT1_SOUNDS).sort()).toEqual(
      ['coffinSlam', 'drone', 'heartbeat', 'rustle', 'stinger', 'tearing', 'ticking'],
    )
    for (const b of Object.values(ACT1_SOUNDS)) {
      const stop = b(fullCtx(), out, 0.5)
      if (typeof stop === 'function') stop()
    }
  })

  it.each(['drone', 'heartbeat', 'rustle', 'tearing', 'ticking', 'coffinSlam', 'stinger'])(
    'builds %s via registerAct1Sounds + engine.play on a mocked context',
    (name) => {
      registerAct1Sounds()
      const sources: Array<{ start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }> = []
      const base = fullCtx() as unknown as Record<string, unknown>
      const track = (f: () => ReturnType<typeof node>) => () => {
        const n = f()
        sources.push(n)
        return n
      }
      const ctx = {
        ...base,
        state: 'running',
        destination: {},
        createOscillator: track(() => node()),
        createBufferSource: track(() => node()),
        createConvolver: () => node(),
        createDynamicsCompressor: () => node(),
      } as unknown as AudioContext
      const engine = new AudioEngine(() => ctx)
      expect(engine.unlock()).toBe(true)
      const before = sources.length

      // engine.play swallows builder errors, so a throw shows up as no stop
      // function (looping sounds) or as sources that were never started.
      let stop: (() => void) | undefined
      expect(() => {
        stop = engine.play(name, 0.7)
      }).not.toThrow()

      if (name === 'drone' || name === 'heartbeat') expect(typeof stop).toBe('function')
      expect(sources.length).toBeGreaterThan(before)
      for (const s of sources.slice(before)) expect(s.start).toHaveBeenCalled()
      expect(() => stop?.()).not.toThrow()
    },
  )

  it('drone and heartbeat return stop functions; heartbeat stops ticking', () => {
    vi.useFakeTimers()
    const out = { input: node() as unknown as AudioNode }
    const ctx = fullCtx()
    const spy = vi.spyOn(ctx, 'createOscillator')
    expect(typeof ACT1_SOUNDS.drone(ctx, out, 1)).toBe('function')
    const stop = ACT1_SOUNDS.heartbeat(ctx, out, 1) as () => void
    const n = spy.mock.calls.length
    vi.advanceTimersByTime(1000)
    expect(spy.mock.calls.length).toBeGreaterThan(n)
    stop()
    const m = spy.mock.calls.length
    vi.advanceTimersByTime(5000)
    expect(spy.mock.calls.length).toBe(m)
  })

  it('maps level to rate and pitch consistently', () => {
    expect(heartbeatHzFromLevel(0)).toBeCloseTo(0.8)
    expect(heartbeatHzFromLevel(1)).toBeCloseTo(3)
    expect(levelFromHeartbeatHz(1.9)).toBeCloseTo(0.5)
    expect(tickPitchFromLevel(0)).toBe(CONFIG.TICK_PITCH_BASE)
    expect(tickPitchFromLevel(1)).toBe(CONFIG.TICK_PITCH_MAX)
    expect(levelFromTickPitch(tickPitchFromLevel(0.3))).toBeCloseTo(0.3)
  })
})
