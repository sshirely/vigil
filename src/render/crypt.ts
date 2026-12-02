import { intensityOf, stageOf, clampWrap, type WrapStage } from '../core/wrap'

export interface CryptInput {
  wrap: number
  timeMs: number
  /** 0..1 eye opening. */
  eyesOpen: number
  reducedMotion?: boolean
  calmMode?: boolean
}

export interface CryptParams {
  stage: WrapStage
  grain: number
  vignette: number
  bandageCoverage: number
  fogAlpha: number
  eyesOpen: number
  /** Extra horror boost (0..1), strongest at half_wrapped before sealed. */
  horror: number
  /** Whole-scene shake in px (0 when reducedMotion or calmMode). */
  shakePx: number
  /** Brightness flicker multiplier around 1 (exactly 1 when reducedMotion or calmMode). */
  flicker: number
  /** Fog drift offset in px (0 when reducedMotion). */
  fogDrift: number
  animated: boolean
}

const HORROR_BY_STAGE: Record<WrapStage, number> = {
  clear: 0,
  arms: 0.35,
  half_wrapped: 1,
  almost_sealed: 0.8,
  sealed: 0.6,
}

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0)

/** Compute render parameters. Pure: no canvas, no state mutation. */
export function computeCryptParams(input: CryptInput): CryptParams {
  const wrap = clampWrap(input.wrap)
  const stage = stageOf(wrap)
  const p = intensityOf(wrap)
  const reduced = !!input.reducedMotion
  const calm = !!input.calmMode
  const t = Number.isFinite(input.timeMs) ? input.timeMs : 0
  const horror = HORROR_BY_STAGE[stage]
  const still = reduced || calm
  const shakePx = still ? 0 : horror * 2.5 * Math.sin(t * 0.045) * Math.sin(t * 0.0071)
  const flicker = still ? 1 : 1 - 0.08 * horror * (0.5 + 0.5 * Math.sin(t * 0.021 + Math.sin(t * 0.013) * 3))
  return {
    stage,
    grain: p.grain,
    vignette: p.vignette,
    bandageCoverage: p.bandageCoverage,
    fogAlpha: Math.min(0.6, 0.18 + 0.3 * p.bandageCoverage + 0.1 * horror),
    eyesOpen: clamp01(input.eyesOpen),
    horror,
    shakePx,
    flicker,
    fogDrift: reduced ? 0 : (t * 0.01) % 400,
    animated: !reduced,
  }
}

/** Deterministic hash-based pseudo random in [0,1). */
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

/** Draw the crypt. Reads input only; never mutates it. */
export function drawCrypt(ctx: CanvasRenderingContext2D, input: CryptInput): void {
  const prm = computeCryptParams(input)
  const { width: w, height: h } = ctx.canvas
  const cx = w / 2
  const t = Number.isFinite(input.timeMs) ? input.timeMs : 0

  ctx.save()
  ctx.clearRect(0, 0, w, h)
  ctx.translate(prm.shakePx, prm.shakePx * 0.6)

  // Background
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#0b0a0d')
  bg.addColorStop(1, '#050406')
  ctx.fillStyle = bg
  ctx.fillRect(-10, -10, w + 20, h + 20)

  // Stone wall blocks
  ctx.strokeStyle = 'rgba(40,36,34,0.5)'
  ctx.lineWidth = 1
  for (let y = 0; y < h; y += h / 8) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
    ctx.stroke()
  }

  // Mummy silhouette
  const baseY = h * 0.95
  const headY = h * 0.38
  const headR = Math.min(w, h) * 0.09
  ctx.fillStyle = '#0e0c0c'
  ctx.beginPath()
  ctx.ellipse(cx, headY, headR, headR * 1.25, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(cx - headR * 2.2, baseY)
  ctx.quadraticCurveTo(cx - headR * 2.6, headY + headR * 2, cx - headR * 0.8, headY + headR * 1.2)
  ctx.lineTo(cx + headR * 0.8, headY + headR * 1.2)
  ctx.quadraticCurveTo(cx + headR * 2.6, headY + headR * 2, cx + headR * 2.2, baseY)
  ctx.closePath()
  ctx.fill()

  // Bandage strips, count scales with coverage
  const strips = Math.round(prm.bandageCoverage * 24)
  ctx.strokeStyle = `rgba(190,175,140,${0.25 + 0.35 * prm.horror})`
  ctx.lineWidth = Math.max(1, headR * 0.12)
  for (let i = 0; i < strips; i++) {
    const y = headY - headR * 1.2 + (i / 24) * (baseY - headY + headR * 1.2)
    const half = y < headY + headR * 1.2 ? headR * 0.95 : headR * 2.2
    const tilt = (hash(i) - 0.5) * headR * 0.6
    ctx.beginPath()
    ctx.moveTo(cx - half, y + tilt)
    ctx.lineTo(cx + half, y - tilt)
    ctx.stroke()
  }

  // Eyes
  const eyeW = headR * 0.38
  const eyeH = headR * 0.22 * prm.eyesOpen
  if (eyeH > 0.3) {
    ctx.fillStyle = `rgba(255,${200 - Math.round(120 * prm.horror)},120,${0.6 + 0.4 * prm.eyesOpen})`
    for (const dx of [-headR * 0.4, headR * 0.4]) {
      ctx.beginPath()
      ctx.ellipse(cx + dx, headY - headR * 0.1, eyeW, eyeH, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // Fog
  for (let i = 0; i < 5; i++) {
    const fx = ((hash(i + 1) * w + prm.fogDrift * (1 + i * 0.3)) % (w * 1.4)) - w * 0.2
    const fy = h * (0.45 + hash(i + 9) * 0.5)
    const r = w * (0.25 + hash(i + 20) * 0.2)
    const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, r)
    g.addColorStop(0, `rgba(120,125,135,${prm.fogAlpha})`)
    g.addColorStop(1, 'rgba(120,125,135,0)')
    ctx.fillStyle = g
    ctx.fillRect(fx - r, fy - r, r * 2, r * 2)
  }
  ctx.restore()

  // Flicker darkening
  if (prm.flicker < 1) {
    ctx.fillStyle = `rgba(0,0,0,${1 - prm.flicker})`
    ctx.fillRect(0, 0, w, h)
  }

  // Grain (static seed when reduced motion)
  const seed = prm.animated ? Math.floor(t / 80) : 0
  const dots = Math.round(prm.grain * 400)
  ctx.fillStyle = `rgba(200,200,200,${0.05 + 0.1 * prm.grain})`
  for (let i = 0; i < dots; i++) {
    ctx.fillRect(hash(i * 3 + seed * 1000) * w, hash(i * 3 + 1 + seed * 1000) * h, 1.5, 1.5)
  }

  // Vignette
  const v = ctx.createRadialGradient(cx, h / 2, Math.min(w, h) * 0.25, cx, h / 2, Math.max(w, h) * 0.75)
  v.addColorStop(0, 'rgba(0,0,0,0)')
  v.addColorStop(1, `rgba(0,0,0,${0.35 + 0.6 * prm.vignette})`)
  ctx.fillStyle = v
  ctx.fillRect(0, 0, w, h)
}
