import { useEffect, useRef } from 'react'
import type { HieroglyphId } from '../core/clue'
import { clueName } from '../core/clueDisplay'
import { drawGlyph } from '../render/glyph'

/** Shows the run's Symbol_Clue as a glyph with an accessible text name. */
export function ClueDisplay({ clueId, size = 96 }: { clueId: HieroglyphId; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, size, size)
    drawGlyph(ctx, clueId, size / 2, size / 2, size * 0.85)
  }, [clueId, size])
  const name = clueName(clueId)
  return (
    <figure className="mx-auto my-4 flex flex-col items-center">
      <canvas ref={ref} width={size} height={size} role="img" aria-label={`Hieroglyph: ${name}`} />
      <figcaption className="mt-1 font-display text-amber-200">Remember the {name}.</figcaption>
    </figure>
  )
}

export default ClueDisplay
