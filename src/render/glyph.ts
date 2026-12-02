import type { HieroglyphId } from '../core/clue'

/** Draws a simple stroked hieroglyph centred at (x, y) within a size x size box. */
export function drawGlyph(ctx: CanvasRenderingContext2D, id: HieroglyphId, x: number, y: number, size: number): void {
  const u = size / 10
  ctx.save()
  ctx.translate(x, y)
  ctx.strokeStyle = '#e8c872'
  ctx.fillStyle = '#e8c872'
  ctx.lineWidth = Math.max(1.5, u * 0.5)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  switch (id) {
    case 'ankh':
      ctx.ellipse(0, -2.5 * u, 2 * u, 2.5 * u, 0, 0, Math.PI * 2)
      ctx.moveTo(0, 0)
      ctx.lineTo(0, 5 * u)
      ctx.moveTo(-3 * u, 1.5 * u)
      ctx.lineTo(3 * u, 1.5 * u)
      ctx.stroke()
      break
    case 'eye':
      ctx.moveTo(-5 * u, 0)
      ctx.quadraticCurveTo(0, -4 * u, 5 * u, 0)
      ctx.quadraticCurveTo(0, 4 * u, -5 * u, 0)
      ctx.moveTo(1.2 * u, 0)
      ctx.arc(0, 0, 1.2 * u, 0, Math.PI * 2)
      ctx.moveTo(0, 2.5 * u)
      ctx.lineTo(0, 5 * u)
      ctx.lineTo(-2 * u, 5 * u)
      ctx.stroke()
      break
    case 'scarab':
      ctx.ellipse(0, 0.5 * u, 3 * u, 3.5 * u, 0, 0, Math.PI * 2)
      ctx.moveTo(0, -3 * u)
      ctx.lineTo(0, 4 * u)
      ctx.moveTo(-2.5 * u, -2 * u)
      ctx.lineTo(-5 * u, -4 * u)
      ctx.moveTo(2.5 * u, -2 * u)
      ctx.lineTo(5 * u, -4 * u)
      ctx.moveTo(-3 * u, 1 * u)
      ctx.lineTo(-5 * u, 3 * u)
      ctx.moveTo(3 * u, 1 * u)
      ctx.lineTo(5 * u, 3 * u)
      ctx.stroke()
      break
    case 'feather':
      ctx.moveTo(0, -5 * u)
      ctx.quadraticCurveTo(4 * u, 0, 0, 5 * u)
      ctx.quadraticCurveTo(-4 * u, 0, 0, -5 * u)
      ctx.moveTo(0, -5 * u)
      ctx.lineTo(0, 6 * u)
      for (let i = -2; i <= 2; i++) {
        ctx.moveTo(0, i * 1.6 * u)
        ctx.lineTo(2.2 * u, (i * 1.6 - 1) * u)
      }
      ctx.stroke()
      break
    case 'sun':
      ctx.arc(0, 0, 2.5 * u, 0, Math.PI * 2)
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4
        ctx.moveTo(Math.cos(a) * 3.5 * u, Math.sin(a) * 3.5 * u)
        ctx.lineTo(Math.cos(a) * 5 * u, Math.sin(a) * 5 * u)
      }
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(0, 0, 0.8 * u, 0, Math.PI * 2)
      ctx.fill()
      break
    case 'serpent':
      ctx.moveTo(-5 * u, 3 * u)
      ctx.bezierCurveTo(-3 * u, -3 * u, -1 * u, 5 * u, 1 * u, 0)
      ctx.bezierCurveTo(2 * u, -3 * u, 4 * u, -3 * u, 4 * u, -4 * u)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(4.4 * u, -4.4 * u, 0.7 * u, 0, Math.PI * 2)
      ctx.fill()
      break
  }
  ctx.restore()
}
