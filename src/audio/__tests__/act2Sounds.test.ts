import { describe, it, expect, vi, afterEach } from 'vitest'
import { ACT2_SOUNDS, registerAct2Sounds } from '../sounds/act2'
import { AudioEngine, type LoopHandle } from '../AudioEngine'
import { LoopManager } from '../loops'
import { ACT2_LOOPS, act2LoopLevels, isAct2Active } from '../../ui/finalRoomLogic'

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
const gains: Array<ReturnType<typeof node>> = []
function fullCtx() {
  return {
    sampleRate: 100,
    currentTime: 0,
    createGain: () => {
      const n = node()
      gains.push(n)
      return n
    },
    createOscillator: () => node(),
    createBiquadFilter: () => node(),
    createBufferSource: () => node(),
    createBuffer: (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) }),
  } as unknown as AudioContext
}
const out = { input: node() as unknown as AudioNode }
const LOOPS = ['whispers', 'footsteps', 'ghostBreath', 'waterBubbling']
const ONE_SHOTS = ['stoneDoor', 'pedestalThud', 'exitDoor']

afterEach(() => {
  vi.useRealTimers()
  gains.length = 0
})

describe('act2 sounds', () => {
  it('exposes exactly the SoundId names', () => {
    expect(Object.keys(ACT2_SOUNDS).sort()).toEqual([...LOOPS, ...ONE_SHOTS].sort())
  })

  it.each(ONE_SHOTS)('%s builds without throwing and returns nothing', (name) => {
    expect(ACT2_SOUNDS[name](fullCtx(), out, 0.7)).toBeUndefined()
  })

  it.each(LOOPS)('%s builds and returns a loop handle that stops', (name) => {
    vi.useFakeTimers()
    const h = ACT2_SOUNDS[name](fullCtx(), out, 0.5) as LoopHandle
    expect(typeof h.stop).toBe('function')
    expect(typeof h.setLevel).toBe('function')
    h.setLevel(0.9)
    h.stop()
    h.stop()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('setLevel changes the gain of a noise loop', () => {
    const h = ACT2_SOUNDS.ghostBreath(fullCtx(), out, 0.2) as LoopHandle
    const levelNode = gains[0]
    const before = levelNode.gain.value
    h.setLevel(1)
    expect(levelNode.gain.value).toBeGreaterThan(before)
  })

  it('footsteps scale with level and stay silent at 0', () => {
    vi.useFakeTimers()
    const peakOf = (level: number): number => {
      gains.length = 0
      const h = ACT2_SOUNDS.footsteps(fullCtx(), out, level) as LoopHandle
      h.stop()
      let max = 0
      for (const g of gains) {
        for (const c of [...g.gain.setValueAtTime.mock.calls, ...g.gain.linearRampToValueAtTime.mock.calls]) {
          max = Math.max(max, Number(c[0]))
        }
      }
      return max
    }
    expect(peakOf(0)).toBeLessThanOrEqual(0.0001) // only the envelope floor, no audible peak
    expect(peakOf(0.5)).toBeGreaterThan(0)
    expect(peakOf(1)).toBeGreaterThan(peakOf(0.5))
  })
})

describe('act2 sounds on an engine with a mocked AudioContext', () => {
  function started() {
    const sources: Array<ReturnType<typeof node>> = []
    const base = fullCtx() as unknown as Record<string, unknown>
    const track = (_k: string) => () => {
      const n = node()
      sources.push(n)
      return n
    }
    const ctx = {
      ...base,
      state: 'running',
      destination: {},
      createOscillator: track('osc'),
      createBufferSource: track('buf'),
      createDynamicsCompressor: () => node(),
      createConvolver: () => node(),
    } as unknown as AudioContext
    registerAct2Sounds()
    const e = new AudioEngine(() => ctx)
    e.unlock()
    return { e, sources }
  }

  it.each(ONE_SHOTS)('%s plays via the engine and starts its sources', (name) => {
    const { e, sources } = started()
    expect(() => e.play(name, 0.6)).not.toThrow()
    expect(sources.length).toBeGreaterThan(0)
    for (const s of sources) expect(s.start).toHaveBeenCalled()
  })

  it.each(LOOPS)('%s playLoop starts sources and returns stop/setLevel handles', (name) => {
    vi.useFakeTimers()
    const { e, sources } = started()
    const h = e.playLoop(name, 1)
    expect(h).toBeDefined()
    expect(typeof h!.stop).toBe('function')
    expect(typeof h!.setLevel).toBe('function')
    h!.stop()
    expect(vi.getTimerCount()).toBe(0)
    // waterBubbling is random and fires on a timer, so it may start none yet
    if (name !== 'waterBubbling') {
      expect(sources.length).toBeGreaterThan(0)
      for (const s of sources) expect(s.start).toHaveBeenCalled()
    }
  })

  it('stopAll stops continuous sources and clears interval timers', () => {
    vi.useFakeTimers()
    const { e, sources } = started()
    const m = new LoopManager(e)
    for (const n of LOOPS) m.startLoop(n, 1)
    expect(vi.getTimerCount()).toBe(2)
    const before = sources.length
    m.stopAll()
    expect(vi.getTimerCount()).toBe(0)
    // noise loops (whispers, ghostBreath): source + lfo each get stop()
    const stopped = sources.slice(0, before).filter((s) => s.stop.mock.calls.length > 0)
    expect(stopped.length).toBeGreaterThanOrEqual(4)
    vi.advanceTimersByTime(5000)
    expect(sources.length).toBe(before)
  })
})

describe('Act 2 screen exit stops loops', () => {
  const PHASES = ['chamber1', 'chamber2', 'chamber3', 'finalRoom', 'exitRun', 'caught', 'drowned', 'escaped'] as const

  it('isAct2Active is true only for in-play phases', () => {
    expect(PHASES.filter(isAct2Active)).toEqual(['chamber1', 'chamber2', 'chamber3', 'finalRoom', 'exitRun'])
    for (const p of ['caught', 'drowned', 'escaped'] as const) expect(isAct2Active(p)).toBe(false)
  })

  it.each(['caught', 'drowned', 'escaped'] as const)('loops started for ACT2_LOOPS stop when phase becomes %s', (end) => {
    vi.useFakeTimers()
    const { e } = (() => {
      registerAct2Sounds()
      const ctx = {
        ...(fullCtx() as unknown as Record<string, unknown>),
        state: 'running',
        destination: {},
        createDynamicsCompressor: () => node(),
        createConvolver: () => node(),
      } as unknown as AudioContext
      const eng = new AudioEngine(() => ctx)
      eng.unlock()
      return { e: eng }
    })()
    const m = new LoopManager(e)
    // mirrors useAct2Audio in GameScreen: start while active, stopAll on cleanup
    let phase: (typeof PHASES)[number] = 'chamber1'
    const sync = () => {
      if (isAct2Active(phase)) {
        const l = act2LoopLevels(50, 50)
        for (const n of ACT2_LOOPS) if (!m.isRunning(n)) m.startLoop(n, l[n])
      } else m.stopAll()
    }
    sync()
    for (const n of ACT2_LOOPS) expect(m.isRunning(n)).toBe(true)
    phase = end
    sync()
    for (const n of ACT2_LOOPS) expect(m.isRunning(n)).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('LoopManager', () => {
  function engine() {
    registerAct2Sounds()
    const ctx = {
      ...(fullCtx() as unknown as Record<string, unknown>),
      state: 'running',
      destination: {},
      createDynamicsCompressor: () => node(),
      createConvolver: () => node(),
    } as unknown as AudioContext
    const e = new AudioEngine(() => ctx)
    e.unlock()
    return e
  }

  it('startLoop / setLoopLevel / stopAll drive and stop every loop', () => {
    vi.useFakeTimers()
    const m = new LoopManager(engine())
    for (const n of LOOPS) m.startLoop(n, 0.3)
    for (const n of LOOPS) expect(m.isRunning(n)).toBe(true)
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    m.setLoopLevel('ghostBreath', 0.8)
    m.stopAll()
    for (const n of LOOPS) expect(m.isRunning(n)).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('forwards levels to the handle and stops it', () => {
    const handle = { stop: vi.fn(), setLevel: vi.fn() }
    const m = new LoopManager({ playLoop: () => handle })
    m.startLoop('x', 0.4)
    m.setLoopLevel('x', 2)
    expect(handle.setLevel).toHaveBeenCalledWith(1)
    m.stopLoops()
    expect(handle.stop).toHaveBeenCalledTimes(1)
  })

  it('restarting a loop stops the previous one; unknown names are no-ops', () => {
    const handles: Array<{ stop: ReturnType<typeof vi.fn>; setLevel: ReturnType<typeof vi.fn> }> = []
    const m = new LoopManager({
      playLoop: () => {
        const h = { stop: vi.fn(), setLevel: vi.fn() }
        handles.push(h)
        return h
      },
    })
    m.startLoop('x', 0.1)
    m.startLoop('x', 0.2)
    expect(handles[0].stop).toHaveBeenCalledTimes(1)
    expect(() => m.setLoopLevel('nope', 1)).not.toThrow()
    expect(() => m.stopLoop('nope')).not.toThrow()
  })
})
