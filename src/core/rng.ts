/** Seeded, pure RNG (mulberry32). State is carried by the caller; no Date or Math.random. */
export interface RngState {
  readonly s: number
}

export function createRng(seed: number): RngState {
  return { s: seed >>> 0 }
}

/** Returns a float in [0, 1) and the next state. */
export function nextFloat(rng: RngState): { value: number; rng: RngState } {
  const s = (rng.s + 0x6d2b79f5) >>> 0
  let t = s
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296
  return { value, rng: { s } }
}

/** Returns an integer in [0, max) and the next state. max must be a positive integer. */
export function nextInt(rng: RngState, max: number): { value: number; rng: RngState } {
  if (!Number.isInteger(max) || max <= 0) {
    throw new RangeError('max must be a positive integer')
  }
  const r = nextFloat(rng)
  return { value: Math.floor(r.value * max), rng: r.rng }
}

/** Fisher-Yates shuffle. Returns a new array and the next state; input is not mutated. */
export function shuffle<T>(rng: RngState, array: readonly T[]): { value: T[]; rng: RngState } {
  const out = array.slice()
  let state = rng
  for (let i = out.length - 1; i > 0; i--) {
    const r = nextInt(state, i + 1)
    state = r.rng
    const j = r.value
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return { value: out, rng: state }
}
