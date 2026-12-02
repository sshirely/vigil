import { registerSound, type LoopHandle, type SoundBuilder } from '../AudioEngine'

/**
 * Act 2 synthesized sounds. Pure WebAudio, no audio files.
 * Names match the Act 2 members of SoundId in src/core/act1.ts.
 *
 * Looping sounds (whispers, footsteps, ghostBreath, waterBubbling) return a
 * LoopHandle. Drive `level` with breathGain / footstepGain / bubbleGain from
 * core/audioMap.ts via LoopManager (../loops.ts).
 */

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0)

function noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds))
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
  return buf
}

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

export function tone(
  ctx: AudioContext,
  dest: AudioNode,
  opts: { start: number; dur: number; from: number; to: number; peak: number; type?: OscillatorType },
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
  osc.start(opts.start)
  osc.stop(opts.start + opts.dur + 0.05)
}

/**
 * Continuous noise loop through a filter, with a slow LFO on the gain.
 * `base` is the gain at level 1.
 */
export function noiseLoop(
  ctx: AudioContext,
  dest: AudioNode,
  level: number,
  opts: { freq: number; q: number; type: BiquadFilterType; base: number; lfoHz: number; lfoDepth: number },
): LoopHandle {
  const now = ctx.currentTime
  const src = ctx.createBufferSource()
  src.buffer = noiseBuffer(ctx, 2)
  src.loop = true
  const filter = ctx.createBiquadFilter()
  filter.type = opts.type
  filter.frequency.value = opts.freq
  filter.Q.value = opts.q
  const level$ = ctx.createGain()
  level$.gain.value = opts.base * clamp01(level)
  const swell = ctx.createGain()
  swell.gain.value = 1 - opts.lfoDepth
  const lfo = ctx.createOscillator()
  lfo.frequency.value = opts.lfoHz
  const lfoAmt = ctx.createGain()
  lfoAmt.gain.value = opts.lfoDepth
  lfo.connect(lfoAmt)
  lfoAmt.connect(swell.gain)
  src.connect(filter)
  filter.connect(swell)
  swell.connect(level$)
  level$.connect(dest)
  src.start(now)
  lfo.start(now)

  let stopped = false
  return {
    setLevel(l) {
      if (stopped) return
      level$.gain.value = opts.base * clamp01(l)
    },
    stop() {
      if (stopped) return
      stopped = true
      try {
        const t = ctx.currentTime
        level$.gain.cancelScheduledValues(t)
        level$.gain.setValueAtTime(level$.gain.value, t)
        level$.gain.linearRampToValueAtTime(0.0001, t + 0.3)
        src.stop(t + 0.35)
        lfo.stop(t + 0.35)
      } catch {
        /* already stopped */
      }
    },
  }
}

/** Interval-driven loop: `tick(level)` runs each period; level is adjustable. */
export function intervalLoop(periodMs: number, level: number, tick: (level: number) => void, fireNow = true): LoopHandle {
  let current = clamp01(level)
  let stopped = false
  const run = (): void => {
    if (!stopped) tick(current)
  }
  if (fireNow) run()
  const id = setInterval(run, periodMs)
  return {
    setLevel(l) {
      current = clamp01(l)
    },
    stop() {
      if (stopped) return
      stopped = true
      clearInterval(id)
    },
  }
}

/** Looping whispers: airy band-passed noise with a fluttering swell. */
export const whispers: SoundBuilder = (ctx, out, level) =>
  noiseLoop(ctx, out.input, level, { freq: 2600, q: 4, type: 'bandpass', base: 0.18, lfoHz: 5.5, lfoDepth: 0.6 })

/** Looping ghost breath: slow lowpassed noise swells. Drive with breathGain. */
export const ghostBreath: SoundBuilder = (ctx, out, level) =>
  noiseLoop(ctx, out.input, level, { freq: 700, q: 0.8, type: 'lowpass', base: 0.45, lfoHz: 0.25, lfoDepth: 0.8 })

/** Looping footsteps: dull thuds at a walking pace. Drive with footstepGain. */
export const footsteps: SoundBuilder = (ctx, out, level) =>
  intervalLoop(650, level, (l) => {
    const t = ctx.currentTime
    const peak = 0.5 * l
    tone(ctx, out.input, { start: t, dur: 0.12, from: 110, to: 45, peak })
    noiseBurst(ctx, out.input, { start: t, dur: 0.08, freq: 500, q: 0.7, type: 'lowpass', peak: peak * 0.6 })
  })

/** Looping water bubbling: random rising blips. Drive with bubbleGain. */
export const waterBubbling: SoundBuilder = (ctx, out, level) =>
  intervalLoop(140, level, (l) => {
    if (Math.random() > 0.3 + 0.6 * l) return
    const t = ctx.currentTime
    const f = 250 + Math.random() * 500
    tone(ctx, out.input, { start: t, dur: 0.08, from: f, to: f * 1.8, peak: 0.2 * l })
  }, false)

/** Stone door grinding open: low rumble plus gritty noise. */
export const stoneDoor: SoundBuilder = (ctx, out, level) => {
  const t = ctx.currentTime
  const peak = 0.4 + 0.3 * clamp01(level)
  tone(ctx, out.input, { start: t, dur: 2.2, from: 60, to: 35, peak, type: 'sawtooth' })
  noiseBurst(ctx, out.input, { start: t, dur: 2.2, freq: 400, q: 1.2, type: 'bandpass', peak: peak * 0.7 })
}

/** Heavy pedestal thud with a short dust crack. */
export const pedestalThud: SoundBuilder = (ctx, out, level) => {
  const t = ctx.currentTime
  const peak = 0.55 + 0.3 * clamp01(level)
  tone(ctx, out.input, { start: t, dur: 0.6, from: 80, to: 30, peak })
  noiseBurst(ctx, out.input, { start: t, dur: 0.15, freq: 800, q: 0.7, type: 'lowpass', peak: peak * 0.6 })
}

/** Exit door: creaking sweep, then a latch click. */
export const exitDoor: SoundBuilder = (ctx, out, level) => {
  const t = ctx.currentTime
  const peak = 0.25 + 0.2 * clamp01(level)
  tone(ctx, out.input, { start: t, dur: 1.2, from: 180, to: 320, peak, type: 'sawtooth' })
  noiseBurst(ctx, out.input, { start: t, dur: 1.2, freq: 1200, q: 2, type: 'bandpass', peak: peak * 0.5 })
  tone(ctx, out.input, { start: t + 1.2, dur: 0.1, from: 900, to: 400, peak: 0.3, type: 'square' })
}

export const ACT2_SOUNDS: Record<string, SoundBuilder> = {
  whispers,
  stoneDoor,
  footsteps,
  ghostBreath,
  waterBubbling,
  pedestalThud,
  exitDoor,
}

/** Register all Act 2 sounds with the engine registry. Idempotent. */
export function registerAct2Sounds(): void {
  for (const [name, builder] of Object.entries(ACT2_SOUNDS)) registerSound(name, builder)
}
