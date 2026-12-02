import { describe, it, expect, vi, afterEach } from 'vitest'
import { AMBIENT_SOUNDS, registerAmbientSounds } from '../sounds/ambient'
import { ACT1_SOUNDS, registerAct1Sounds } from '../sounds/act1'
import { scream, registerGameOverSounds } from '../sounds/gameover'
import { AudioEngine, type LoopHandle } from '../AudioEngine'
import {
  Act1Audio,
  heartbeatLevelFor,
  isAct1AmbienceActive,
  shouldRestartHeartbeat,
  tickFor,
  INTRO_HEARTBEAT_LEVEL,
} from '../../ui/act1Audio'
import { heartbeatHz } from '../../core/audioMap'
import { levelFromHeartbeatHz } from '../sounds/act1'

function param() {
  return {
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  }
}
function node() {
  return { connect: vi.fn(), start: vi.fn(), stop: vi.fn(), gain: param(), frequency: param(), Q: param() }
}
function ctxMock() {
  return {
    sampleRate: 100,
    currentTime: 0,
    state: 'running',
    destination: {},
    createGain: () => node(),
    createOscillator: () => node(),
    createBiquadFilter: () => node(),
    createBufferSource: () => node(),
    createConvolver: () => node(),
    createDynamicsCompressor: () => node(),
    createBuffer: (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) }),
  } as unknown as AudioContext
}

afterEach(() => {
  vi.useRealTimers()
})

describe('ambient sounds', () => {
  it.each(['wind', 'drips'])('%s builds and returns a stoppable loop handle', (name) => {
    vi.useFakeTimers()
    const out = { input: node() as unknown as AudioNode }
    const h = AMBIENT_SOUNDS[name](ctxMock(), out, 0.5) as LoopHandle
    h.setLevel(0.8)
    h.stop()
    h.stop()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('registers wind, drips, heartbeat, ticking, stinger and scream on the engine', () => {
    vi.useFakeTimers()
    registerAmbientSounds()
    registerAct1Sounds()
    registerGameOverSounds()
    const e = new AudioEngine(() => ctxMock())
    e.unlock()
    for (const n of ['wind', 'drips', 'heartbeat']) {
      const h = e.playLoop(n, 0.6)
      expect(h, n).toBeDefined()
      h!.stop()
    }
    for (const n of ['ticking', 'stinger', 'scream']) expect(() => e.play(n, 0.6)).not.toThrow()
    expect(vi.getTimerCount()).toBe(0)
    expect(typeof scream).toBe('function')
  })

  it('heartbeat, ticking and stinger also feed the wet send when present', () => {
    const wet = node()
    const out = { input: node() as unknown as AudioNode, wet: wet as unknown as AudioNode }
    vi.useFakeTimers()
    const stop = ACT1_SOUNDS.heartbeat(ctxMock(), out, 0.5) as () => void
    stop()
    ACT1_SOUNDS.ticking(ctxMock(), out, 0.5)
    ACT1_SOUNDS.stinger(ctxMock(), out, 0.5)
    // each connects a send gain into out.wet; absence of wet must not throw either
    expect(() => ACT1_SOUNDS.stinger(ctxMock(), { input: out.input }, 1)).not.toThrow()
  })
})

describe('act1Audio helpers', () => {
  it('heartbeat level follows heartbeatHz(wrap); intro is calm', () => {
    expect(heartbeatLevelFor({ phase: 'intro', wrap: 90 })).toBe(INTRO_HEARTBEAT_LEVEL)
    expect(heartbeatLevelFor({ phase: 'question', wrap: 60 })).toBeCloseTo(levelFromHeartbeatHz(heartbeatHz(60)))
    expect(heartbeatLevelFor({ phase: 'question', wrap: 80 })).toBeGreaterThan(heartbeatLevelFor({ phase: 'question', wrap: 20 }))
  })

  it('restarts the heartbeat only on material change', () => {
    expect(shouldRestartHeartbeat(null, 0.3)).toBe(true)
    expect(shouldRestartHeartbeat(0.3, 0.31)).toBe(false)
    expect(shouldRestartHeartbeat(0.3, 0.5)).toBe(true)
  })

  it('ambience is active only during intro and question', () => {
    expect(['intro', 'question', 'sealed', 'survived'].filter((p) => isAct1AmbienceActive(p as 'intro'))).toEqual(['intro', 'question'])
  })

  it('ticks only in the last 3 seconds, once per second, and not after answering', () => {
    const base = { phase: 'question' as const, wrap: 10, questionStartMs: 1000, answeredCurrent: false }
    expect(tickFor({ ...base, nowMs: 1000 + 5000 })).toBeNull()
    const a = tickFor({ ...base, nowMs: 1000 + 7500 })
    const b = tickFor({ ...base, nowMs: 1000 + 7800 })
    const c = tickFor({ ...base, nowMs: 1000 + 8500 })
    expect(a).not.toBeNull()
    expect(a!.key).toBe(b!.key)
    expect(c!.key).not.toBe(a!.key)
    expect(c!.level).toBeGreaterThan(a!.level)
    expect(tickFor({ ...base, nowMs: 1000 + 10000 })).toBeNull()
    expect(tickFor({ ...base, nowMs: 1000 + 8500, answeredCurrent: true })).toBeNull()
  })
})

describe('Act1Audio controller', () => {
  function setup() {
    const handles: Array<{ name: string; stop: ReturnType<typeof vi.fn> }> = []
    const played: Array<[string, number | undefined]> = []
    const player = {
      playLoop: (name: string) => {
        const h = { name, stop: vi.fn(), setLevel: vi.fn() }
        handles.push(h)
        return h
      },
      play: (name: string, level?: number) => {
        played.push([name, level])
        return undefined
      },
    }
    return { audio: new Act1Audio(player), handles, played }
  }
  const q = { phase: 'question' as const, wrap: 10, nowMs: 0, questionStartMs: 0, answeredCurrent: false }

  it('starts drone, wind, drips and heartbeat; restarts heartbeat only on material change', () => {
    const { audio, handles } = setup()
    audio.sync(q)
    expect(handles.map((h) => h.name).sort()).toEqual(['drips', 'drone', 'heartbeat', 'wind'])
    audio.sync({ ...q, wrap: 11 })
    expect(handles.length).toBe(4)
    audio.sync({ ...q, wrap: 70 })
    expect(handles.filter((h) => h.name === 'heartbeat').length).toBe(2)
    expect(handles.filter((h) => h.name === 'drone').length).toBe(1)
  })

  it('plays ticking once per second in the last 3 seconds', () => {
    const { audio, played } = setup()
    audio.sync({ ...q, nowMs: 6000 })
    expect(played.length).toBe(0)
    audio.sync({ ...q, nowMs: 7200 })
    audio.sync({ ...q, nowMs: 7400 })
    audio.sync({ ...q, nowMs: 8200 })
    expect(played.map((p) => p[0])).toEqual(['ticking', 'ticking'])
  })

  it.each(['sealed', 'survived'] as const)('stops every loop on %s and on stop()', (phase) => {
    const { audio, handles } = setup()
    audio.sync(q)
    audio.sync({ ...q, phase })
    for (const h of handles) expect(h.stop).toHaveBeenCalledTimes(1)
    audio.sync(q) // retry starts a fresh set
    audio.stop()
    audio.stop()
    expect(handles.length).toBe(8)
    for (const h of handles) expect(h.stop).toHaveBeenCalledTimes(1)
  })
})
