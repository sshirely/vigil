import { CONFIG } from '../../core/config'
import { registerSound, type SoundBuilder } from '../AudioEngine'

/**
 * Act 1 synthesized sounds. Pure WebAudio, no audio files.
 * Names match SoundId in src/core/act1.ts plus 'drone', 'heartbeat', 'ticking'.
 *
 * Parameters travel through `level` (0..1):
 *  - heartbeat: beats per second = heartbeatHzFromLevel(level), which matches
 *    heartbeatHz(wrap) in core/audioMap.ts when level is the wrap fraction.
 *  - ticking: pitch = tickPitchFromLevel(level), spanning TICK_PITCH_BASE..MAX
 *    like tickPitch(remaining) in core/timer.ts. Use levelFromTickPitch(tickPitch(r)).
 */

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0)

export function heartbeatHzFromLevel(level: number): number {
  return 0.8 + 2.2 * clamp01(level)
}

export function levelFromHeartbeatHz(hz: number): number {
  return clamp01((hz - 0.8) / 2.2)
}

export function tickPitchFromLevel(level: number): number {
  return CONFIG.TICK_PITCH_BASE + (CONFIG.TICK_PITCH_MAX - CONFIG.TICK_PITCH_BASE) * clamp01(level)
}

export function levelFromTickPitch(pitch: number): number {
  return clamp01((pitch - CONFIG.TICK_PITCH_BASE) / (CONFIG.TICK_PITCH_MAX - CONFIG.TICK_PITCH_BASE))
}

function noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds))
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
  return buf
}

/** Filtered noise burst with an attack/decay envelope. */
function noiseBurst(
  ctx: AudioContext,
  dest: AudioNode,
  opts: { start: number; dur: number; freq: number; q: number; type: BiquadFilterType; peak: number },
): void {
  const src = ctx.createBufferSource()
  src.buffer = noiseBuffer(ctx, opts.dur)
  const filter = ctx.createBiquadFilter()
  filter.type = opts.type
  filter.frequency.value = opts.freq
  filter.Q.value = opts.q
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, opts.start)
  g.gain.linearRampToValueAtTime(opts.peak, opts.start + opts.dur * 0.15)
  g.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.dur)
  src.connect(filter)
  filter.connect(g)
  g.connect(dest)
  src.start(opts.start)
  src.stop(opts.start + opts.dur + 0.05)
}

/** Oscillator with a pitch sweep and exponential decay. */
function tone(
  ctx: AudioContext,
  dest: AudioNode,
  opts: {
    start: number
    dur: number
    from: number
    to: number
    peak: number
    type?: OscillatorType
    /** Extra reverb send: the tone also feeds out.wet scaled by amount (0..1). */
    wet?: { dest: AudioNode | undefined; amount: number }
  },
): void {
  const osc = ctx.createOscillator()
  osc.type = opts.type ?? 'sine'
  osc.frequency.setValueAtTime(opts.from, opts.start)
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.to), opts.start + opts.dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(opts.peak, opts.start)
  g.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.dur)
  osc.connect(g)
  g.connect(dest)
  if (opts.wet?.dest) {
    const send = ctx.createGain()
    send.gain.value = clamp01(opts.wet.amount)
    g.connect(send)
    send.connect(opts.wet.dest)
  }
  osc.start(opts.start)
  osc.stop(opts.start + opts.dur + 0.05)
}

/** Looping low drone. Returns a stop function that fades out. */
export const drone: SoundBuilder = (ctx, out, level) => {
  const l = clamp01(level)
  const master = ctx.createGain()
  const now = ctx.currentTime
  master.gain.setValueAtTime(0.0001, now)
  master.gain.linearRampToValueAtTime(0.25 * (0.4 + 0.6 * l), now + 1.5)
  master.connect(out.input)
  const oscs = [55, 55.4, 82.5].map((f) => {
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = f
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 180
    o.connect(lp)
    lp.connect(master)
    o.start(now)
    return o
  })
  let stopped = false
  return () => {
    if (stopped) return
    stopped = true
    try {
      const t = ctx.currentTime
      master.gain.cancelScheduledValues(t)
      master.gain.setValueAtTime(master.gain.value, t)
      master.gain.linearRampToValueAtTime(0.0001, t + 0.4)
      oscs.forEach((o) => o.stop(t + 0.45))
    } catch {
      /* already stopped */
    }
  }
}

/** Looping heartbeat (lub-dub). Rate comes from `level`. Returns a stop function. */
export const heartbeat: SoundBuilder = (ctx, out, level) => {
  const period = 1 / heartbeatHzFromLevel(level)
  const peak = 0.5 + 0.4 * clamp01(level)
  const thump = (): void => {
    const t = ctx.currentTime
    const wet = { dest: out.wet, amount: 0.5 }
    tone(ctx, out.input, { start: t, dur: 0.18, from: 70, to: 38, peak, wet })
    tone(ctx, out.input, { start: t + 0.16, dur: 0.16, from: 60, to: 34, peak: peak * 0.7, wet })
  }
  thump()
  const id = setInterval(thump, period * 1000)
  let stopped = false
  return () => {
    if (stopped) return
    stopped = true
    clearInterval(id)
  }
}

/** Dry bandage rustle: short band-passed noise. */
export const rustle: SoundBuilder = (ctx, out, level) => {
  noiseBurst(ctx, out.input, {
    start: ctx.currentTime,
    dur: 0.35,
    freq: 3500,
    q: 0.8,
    type: 'bandpass',
    peak: 0.15 + 0.2 * clamp01(level),
  })
}

/** Cloth tearing: longer, harsher noise with a few ragged bursts. */
export const tearing: SoundBuilder = (ctx, out, level) => {
  const t = ctx.currentTime
  const peak = 0.25 + 0.3 * clamp01(level)
  noiseBurst(ctx, out.input, { start: t, dur: 0.5, freq: 1800, q: 0.5, type: 'highpass', peak })
  noiseBurst(ctx, out.input, { start: t + 0.08, dur: 0.12, freq: 5000, q: 1.5, type: 'bandpass', peak: peak * 0.8 })
  noiseBurst(ctx, out.input, { start: t + 0.25, dur: 0.1, freq: 4200, q: 1.5, type: 'bandpass', peak: peak * 0.6 })
}

/** Single clock tick. Pitch comes from `level` (see levelFromTickPitch). */
export const ticking: SoundBuilder = (ctx, out, level) => {
  const t = ctx.currentTime
  const f = tickPitchFromLevel(level)
  tone(ctx, out.input, { start: t, dur: 0.06, from: f, to: f * 0.9, peak: 0.25, type: 'square', wet: { dest: out.wet, amount: 0.3 } })
}

/** Heavy coffin lid slam: low boom plus a noise crack. */
export const coffinSlam: SoundBuilder = (ctx, out, level) => {
  const t = ctx.currentTime
  const peak = 0.6 + 0.3 * clamp01(level)
  tone(ctx, out.input, { start: t, dur: 0.9, from: 90, to: 28, peak })
  noiseBurst(ctx, out.input, { start: t, dur: 0.25, freq: 900, q: 0.7, type: 'lowpass', peak: peak * 0.8 })
}

/** Dissonant horror stinger. */
export const stinger: SoundBuilder = (ctx, out, level) => {
  const t = ctx.currentTime
  const peak = 0.4 * clamp01(level)
  const wet = { dest: out.wet, amount: 0.9 }
  tone(ctx, out.input, { start: t, dur: 1.4, from: 466, to: 440, peak, type: 'sawtooth', wet })
  tone(ctx, out.input, { start: t, dur: 1.4, from: 494, to: 466, peak, type: 'sawtooth', wet })
  tone(ctx, out.input, { start: t, dur: 1.4, from: 330, to: 220, peak: peak * 0.8, type: 'square', wet })
}

export const ACT1_SOUNDS: Record<string, SoundBuilder> = {
  drone,
  heartbeat,
  rustle,
  tearing,
  ticking,
  coffinSlam,
  stinger,
}

/** Register all Act 1 sounds with the engine registry. Idempotent. */
export function registerAct1Sounds(): void {
  for (const [name, builder] of Object.entries(ACT1_SOUNDS)) registerSound(name, builder)
}
