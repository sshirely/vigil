import { CONFIG } from '../core/config'

/** Nodes a sound builder connects its sources to. */
export interface SoundOutput {
  /** Bus feeding both the dry path and the reverb send. */
  readonly input: AudioNode
  /**
   * Optional extra send straight into the reverb (bypasses the dry path).
   * Connect a source here, via its own gain, to make it wetter than the default send.
   */
  readonly wet?: AudioNode
}

/**
 * Builds one sound on the given context. `level` is 0..1 intensity.
 * May return a stop function for looping sounds.
 */
export type SoundBuilder = (
  ctx: AudioContext,
  out: SoundOutput,
  level: number,
) => void | (() => void) | LoopHandle

/** Returned by looping sounds whose intensity can change while playing. */
export interface LoopHandle {
  stop: () => void
  setLevel: (level: number) => void
}

export type AudioContextFactory = () => AudioContext

const DEFAULT_REVERB_SECONDS = 2.2
const REVERB_SEND = 0.25

function defaultFactory(): AudioContext {
  const g = globalThis as unknown as {
    AudioContext?: new () => AudioContext
    webkitAudioContext?: new () => AudioContext
  }
  const Ctor = g.AudioContext ?? g.webkitAudioContext
  if (!Ctor) throw new Error('AudioContext unavailable')
  return new Ctor()
}

/** Decaying stereo noise used as a synthesized reverb impulse response. */
export function generateImpulseResponse(
  ctx: AudioContext,
  seconds: number = DEFAULT_REVERB_SECONDS,
): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds))
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch)
    for (let i = 0; i < length; i++) {
      const decay = Math.pow(1 - i / length, 3)
      data[i] = (Math.random() * 2 - 1) * decay
    }
  }
  return buffer
}

const registry = new Map<string, SoundBuilder>()

/** Register a sound builder (filled in by the sound modules). */
export function registerSound(name: string, builder: SoundBuilder): void {
  registry.set(name, builder)
}

export class AudioEngine {
  private readonly factory: AudioContextFactory
  private readonly builders: Map<string, SoundBuilder>
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private bus: GainNode | null = null
  private wetBus: GainNode | null = null
  private muted = false
  private level: number = CONFIG.VOLUME_CAP
  private failed = false

  constructor(
    factory: AudioContextFactory = defaultFactory,
    builders: Map<string, SoundBuilder> = registry,
  ) {
    this.factory = factory
    this.builders = builders
  }

  /** True once a context exists. No context is created before unlock(). */
  get isUnlocked(): boolean {
    return this.ctx !== null
  }

  get isMuted(): boolean {
    return this.muted
  }

  /** Create the context and graph. Call from a user gesture. Never throws. */
  unlock(): boolean {
    if (this.ctx) {
      void this.resume()
      return true
    }
    if (this.failed) return false
    try {
      const ctx = this.factory()
      this.buildGraph(ctx)
      this.ctx = ctx
      void this.resume()
      return true
    } catch {
      this.failed = true
      this.ctx = null
      this.master = null
      this.bus = null
      this.wetBus = null
      return false
    }
  }

  private resume(): Promise<void> {
    try {
      if (this.ctx && this.ctx.state === 'suspended') {
        return Promise.resolve(this.ctx.resume()).catch(() => undefined)
      }
    } catch {
      /* ignore */
    }
    return Promise.resolve()
  }

  // sources -> bus -> dry + reverb send -> compressor -> master gain -> destination
  private buildGraph(ctx: AudioContext): void {
    const bus = ctx.createGain()
    const dry = ctx.createGain()
    const send = ctx.createGain()
    send.gain.value = REVERB_SEND
    const wet = ctx.createGain()
    const reverb = ctx.createConvolver()
    reverb.buffer = generateImpulseResponse(ctx)
    const compressor = ctx.createDynamicsCompressor()
    const master = ctx.createGain()
    master.gain.value = this.muted ? 0 : this.level

    bus.connect(dry)
    dry.connect(compressor)
    bus.connect(send)
    send.connect(reverb)
    wet.connect(reverb)
    reverb.connect(compressor)
    compressor.connect(master)
    master.connect(ctx.destination)

    this.bus = bus
    this.wetBus = wet
    this.master = master
  }

  /** Set the unmuted master level, clamped to [0, VOLUME_CAP]. */
  setLevel(level: number): void {
    const v = Number.isFinite(level) ? level : 0
    this.level = Math.min(CONFIG.VOLUME_CAP, Math.max(0, v))
    if (!this.muted && this.master) this.master.gain.value = this.level
  }

  /** Mute sets master gain to 0; unmute restores the previous gain. */
  setMute(muted: boolean): void {
    this.muted = muted
    if (this.master) this.master.gain.value = muted ? 0 : this.level
  }

  /** Play a registered sound. Unknown sounds, or a locked engine, are no-ops. */
  play(sound: string, level: number = 1): (() => void) | undefined {
    return this.playLoop(sound, level)?.stop
  }

  /**
   * Like play, but returns a handle with stop and setLevel. Builders that
   * return only a stop function get a no-op setLevel.
   */
  playLoop(sound: string, level: number = 1): LoopHandle | undefined {
    if (!this.ctx || !this.bus) return undefined
    const builder = this.builders.get(sound)
    if (!builder) return undefined
    const l = Number.isFinite(level) ? Math.min(1, Math.max(0, level)) : 0
    try {
      const r = builder(this.ctx, { input: this.bus, wet: this.wetBus ?? undefined }, l)
      if (typeof r === 'function') return { stop: r, setLevel: () => undefined }
      if (r && typeof r === 'object') return r
      return undefined
    } catch {
      return undefined
    }
  }
}
