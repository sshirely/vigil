import type { HieroglyphId } from '../core/clue'
import { drawGlyph } from './glyph'

export type ChamberKind = 'cards' | 'lights' | 'pedestals' | 'final'

export interface PyramidInput {
  ghost: number
  water: number
  timeMs: number
  chamber: ChamberKind
  reducedMotion: boolean
  calmMode: boolean
}

export interface PyramidParams {
  /** Ghost_Meter clamped to 0..100. */
  ghost: number
  /** Water_Level clamped to 0..100. */
  water: number
  /** Ghost proximity 0..1 (0 far, 1 caught). */
  ghostProximity: number
  /** Water surface height as fraction of canvas height from the bottom, 0..1. */
  waterFraction: number
  /** Torch flame flicker multiplier, 0.85..1.15 (exactly 1 when static). */
  torchFlicker: number
  /** Horizontal shake in px at 1x scale (0 when static). */
  shakePx: number
  /** Water wave offset in px (0 when static). */
  wavePx: number
  /** Ghost bob offset, fraction of height (0 when static). */
  ghostBob: number
  /** True when no time-based motion is applied. */
  isStatic: boolean
}

const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo)

/** Pure: derives every animated value from state so it can be tested without a canvas. */
export function computePyramidParams(input: PyramidInput): PyramidParams {
  const ghost = clamp(input.ghost, 0, 100)
  const water = clamp(input.water, 0, 100)
  const isStatic = input.reducedMotion || input.calmMode
  const t = input.timeMs / 1000
  const prox = ghost / 100
  const torchFlicker = input.reducedMotion ? 1 : 1 + 0.15 * Math.sin(t * 9) * Math.sin(t * 2.3 + 1)
  // Shake only builds near capture, never in calm or reduced motion.
  const shakeAmp = isStatic ? 0 : Math.max(0, prox - 0.7) * 10
  const shakePx = shakeAmp === 0 ? 0 : shakeAmp * Math.sin(t * 40)
  const wavePx = isStatic ? 0 : 3 * Math.sin(t * 1.7)
  const ghostBob = isStatic ? 0 : 0.01 * Math.sin(t * 1.1)
  return {
    ghost,
    water,
    ghostProximity: prox,
    waterFraction: water / 100,
    torchFlicker,
    shakePx,
    wavePx,
    ghostBob,
    isStatic,
  }
}

const CHAMBER_TINT: Record<ChamberKind, string> = {
  cards: '#2a2218',
  lights: '#1f2228',
  pedestals: '#2a1f1f',
  final: '#262016',
}

const FRIEZE: HieroglyphId[] = ['ankh', 'eye', 'scarab', 'feather', 'sun', 'serpent']

function drawTorch(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, flicker: number): void {
  ctx.fillStyle = '#4a3320'
  ctx.fillRect(x - s * 0.04, y, s * 0.08, s * 0.4)
  const r = s * 0.35 * flicker
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3)
  g.addColorStop(0, 'rgba(255,190,90,0.5)')
  g.addColorStop(1, 'rgba(255,190,90,0)')
  ctx.fillStyle = g
  ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6)
  ctx.fillStyle = '#ffb347'
  ctx.beginPath()
  ctx.ellipse(x, y - r * 0.2, r * 0.4, r * 0.8, 0, 0, Math.PI * 2)
  ctx.fill()
}

/** Draws the chamber background, frieze, torches, rising water and approaching ghost. */
export function drawPyramid(ctx: CanvasRenderingContext2D, input: PyramidInput & { width: number; height: number }): void {
  const { width: w, height: h } = input
  const p = computePyramidParams(input)
  ctx.save()
  ctx.translate(p.shakePx, 0)

  // Stone walls.
  ctx.fillStyle = CHAMBER_TINT[input.chamber]
  ctx.fillRect(-20, 0, w + 40, h)
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'
  ctx.lineWidth = 1
  const bh = h / 8
  for (let row = 0; row < 8; row++) {
    const y = row * bh
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
    ctx.stroke()
    const bw = w / 6
    const off = row % 2 === 0 ? 0 : bw / 2
    for (let x = off; x < w; x += bw) {
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x, y + bh)
      ctx.stroke()
    }
  }

  // Hieroglyph frieze.
  const fy = h * 0.12
  const gs = Math.max(16, h * 0.07)
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.fillRect(0, fy - gs * 0.8, w, gs * 1.6)
  const n = Math.max(1, Math.floor(w / (gs * 1.6)))
  for (let i = 0; i < n; i++) {
    drawGlyph(ctx, FRIEZE[i % FRIEZE.length], ((i + 0.5) * w) / n, fy, gs)
  }

  // Torches.
  drawTorch(ctx, w * 0.08, h * 0.35, h * 0.1, p.torchFlicker)
  drawTorch(ctx, w * 0.92, h * 0.35, h * 0.1, p.torchFlicker)

  // Ghost approaching: grows and brightens with the meter.
  const gh = h * (0.25 + 0.6 * p.ghostProximity)
  const gw = gh * 0.45
  const gx = w / 2
  const gy = h * (0.75 - 0.15 * p.ghostProximity + p.ghostBob)
  ctx.save()
  ctx.globalAlpha = 0.15 + 0.75 * p.ghostProximity
  const body = ctx.createLinearGradient(0, gy - gh, 0, gy)
  body.addColorStop(0, '#e8eef2')
  body.addColorStop(1, 'rgba(142,153,166,0.2)')
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.moveTo(gx, gy - gh)
  ctx.bezierCurveTo(gx + gw, gy - gh, gx + gw * 0.8, gy - gh * 0.4, gx + gw * 0.9, gy)
  ctx.lineTo(gx - gw * 0.9, gy)
  ctx.bezierCurveTo(gx - gw * 0.8, gy - gh * 0.4, gx - gw, gy - gh, gx, gy - gh)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#000'
  for (const dx of [-0.25, 0.25]) {
    ctx.beginPath()
    ctx.ellipse(gx + gw * dx, gy - gh * 0.78, gw * 0.08, gh * 0.05, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()

  // Rising water.
  const wy = h - h * p.waterFraction * 0.8
  ctx.fillStyle = 'rgba(30,80,120,0.55)'
  ctx.beginPath()
  ctx.moveTo(0, h)
  ctx.lineTo(0, wy)
  for (let x = 0; x <= w; x += 20) ctx.lineTo(x, wy + (p.isStatic ? 0 : Math.sin(x / 30 + input.timeMs / 600) * 3))
  ctx.lineTo(w, h)
  ctx.closePath()
  ctx.fill()

  ctx.restore()
}
