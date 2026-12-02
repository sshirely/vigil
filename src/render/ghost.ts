/** Draws an original pale veiled figure filling the canvas. Procedural, no assets. */
export function drawGhost(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save()
  ctx.fillStyle = '#05040a'
  ctx.fillRect(0, 0, w, h)

  const cx = w / 2
  // Pale glow behind the figure.
  const glow = ctx.createRadialGradient(cx, h * 0.4, h * 0.05, cx, h * 0.4, h * 0.8)
  glow.addColorStop(0, 'rgba(220,230,240,0.55)')
  glow.addColorStop(1, 'rgba(220,230,240,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  // Veil and body: a tall hooded shape with a ragged hem.
  ctx.beginPath()
  ctx.moveTo(cx, h * 0.02)
  ctx.bezierCurveTo(cx + w * 0.22, h * 0.02, cx + w * 0.26, h * 0.35, cx + w * 0.34, h * 0.6)
  ctx.bezierCurveTo(cx + w * 0.4, h * 0.8, cx + w * 0.46, h * 0.95, cx + w * 0.5, h)
  const teeth = 9
  for (let i = 0; i <= teeth; i++) {
    const x = cx + w * 0.5 - (w * i) / teeth
    ctx.lineTo(x, h * (i % 2 === 0 ? 1 : 0.9))
  }
  ctx.bezierCurveTo(cx - w * 0.46, h * 0.95, cx - w * 0.4, h * 0.8, cx - w * 0.34, h * 0.6)
  ctx.bezierCurveTo(cx - w * 0.26, h * 0.35, cx - w * 0.22, h * 0.02, cx, h * 0.02)
  ctx.closePath()
  const body = ctx.createLinearGradient(0, 0, 0, h)
  body.addColorStop(0, '#e8eef2')
  body.addColorStop(1, '#8e99a6')
  ctx.fillStyle = body
  ctx.fill()

  // Face opening under the veil.
  ctx.fillStyle = '#0a0810'
  ctx.beginPath()
  ctx.ellipse(cx, h * 0.28, w * 0.1, h * 0.17, 0, 0, Math.PI * 2)
  ctx.fill()
  // Hollow eyes.
  ctx.fillStyle = '#000'
  for (const dx of [-0.045, 0.045]) {
    ctx.beginPath()
    ctx.ellipse(cx + w * dx, h * 0.24, w * 0.02, h * 0.04, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  // Open screaming mouth.
  ctx.beginPath()
  ctx.ellipse(cx, h * 0.36, w * 0.035, h * 0.07, 0, 0, Math.PI * 2)
  ctx.fill()

  // Veil folds.
  ctx.strokeStyle = 'rgba(40,50,60,0.35)'
  ctx.lineWidth = Math.max(1, w * 0.004)
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue
    ctx.beginPath()
    ctx.moveTo(cx + w * 0.03 * i, h * 0.5)
    ctx.quadraticCurveTo(cx + w * 0.07 * i, h * 0.75, cx + w * 0.08 * i, h * 0.97)
    ctx.stroke()
  }
  ctx.restore()
}
