import { useEffect, useRef } from 'react'
import type { HieroglyphId } from '../../core/clue'
import { drawGlyph } from '../../render/glyph'

/** Decorative glyph; the surrounding control carries the accessible name. */
export function GlyphCanvas({ id, size = 48 }: { id: HieroglyphId; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, size, size)
    drawGlyph(ctx, id, size / 2, size / 2, size * 0.85)
  }, [id, size])
  return <canvas ref={ref} width={size} height={size} aria-hidden="true" />
}

export default GlyphCanvas
