import { registerSound, type SoundBuilder } from '../AudioEngine'

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0)

/** Ghost scream: detuned oscillators sweeping upward with a fast vibrato. */
export const scream: SoundBuilder = (ctx, out, level) => {
  const t = ctx.currentTime
  const peak = 0.35 * clamp01(level)
  const dur = 1.3
  for (const [from, to, type] of [
    [620, 1500, 'sawtooth'],
    [700, 1650, 'sawtooth'],
    [310, 760, 'square'],
  ] as const) {
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(from, t)
    osc.frequency.exponentialRampToValueAtTime(to, t + dur * 0.6)
    osc.frequency.exponentialRampToValueAtTime(to * 0.7, t + dur)
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 14
    const depth = ctx.createGain()
    depth.gain.value = 40
    lfo.connect(depth)
    depth.connect(osc.frequency)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(peak, t + 0.03)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(g)
    g.connect(out.input)
    osc.start(t)
    lfo.start(t)
    osc.stop(t + dur + 0.05)
    lfo.stop(t + dur + 0.05)
  }
}

export const GAMEOVER_SOUNDS: Record<string, SoundBuilder> = { scream }

export function registerGameOverSounds(): void {
  for (const [name, builder] of Object.entries(GAMEOVER_SOUNDS)) registerSound(name, builder)
}
