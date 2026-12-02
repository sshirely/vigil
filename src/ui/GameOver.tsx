import { useEffect, useRef, useState } from 'react'
import type { AudioEngine } from '../audio/AudioEngine'
import { FADE_DURATION_MS, SCARE_DURATION_MS, gameOverPresentation, scarePolicy, soundAllowed } from '../core/scarePolicy'
import { createFlashGate } from '../core/flashLimiter'
import { drawGhost } from '../render/ghost'
import { fadeDurationMs, useReducedMotion } from './useReducedMotion'

/** Shared across sealings so rapid retries cannot exceed the flash limit (Req 3.4). */
const flashGate = createFlashGate()

export interface GameOverProps {
  calmMode: boolean
  engine: AudioEngine | null
  onRetry: () => void
  /** Heading override (defaults to the sealed message). */
  title?: string
  /** Body override (defaults to the sealed message). */
  message?: string
}

function GhostCanvas() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    drawGhost(ctx, canvas.width, canvas.height)
  }, [])
  return (
    <canvas
      ref={ref}
      width={640}
      height={400}
      aria-hidden="true"
      className="fixed inset-0 z-50 h-full w-full bg-black object-cover"
    />
  )
}

/**
 * Sealed outcome. Shows the jump scare (Calm Mode off) or a fade to black (Calm Mode on),
 * then the game over screen with Retry (button or Enter). One scare flash only.
 */
export function GameOver({
  calmMode,
  engine,
  onRetry,
  title = 'The mummy has sealed you in',
  message = 'The wrappings closed. The crypt keeps you now.',
}: GameOverProps) {
  const presentation = gameOverPresentation(calmMode)
  const policy = scarePolicy(calmMode, presentation.jumpScare)
  // Req 3.4: the scare flash goes through the limiter; if refused, fall back to the fade.
  const [scare] = useState(() => policy.jumpScare && flashGate.request(performance.now()))
  const [stage, setStage] = useState<'intro' | 'over'>('intro')
  const reduced = useReducedMotion()
  // Req 3.5: reduced motion slows the fade. The scare itself follows Calm Mode only.
  const fadeMs = fadeDurationMs(FADE_DURATION_MS, reduced)

  useEffect(() => {
    if (scare && soundAllowed('scream', calmMode)) engine?.play('scream', 1)
    const ms = scare ? SCARE_DURATION_MS : fadeMs
    const id = window.setTimeout(() => setStage('over'), ms)
    return () => window.clearTimeout(id)
    // Runs once per sealing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (stage !== 'over') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      e.preventDefault()
      onRetry()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [stage, onRetry])

  if (stage === 'intro') {
    if (scare) return <GhostCanvas />
    return (
      <div
        aria-hidden="true"
        data-slow-fade=""
        className="fixed inset-0 z-50 bg-black"
        style={{ animation: `vigil-fade-in ${fadeMs}ms linear forwards` }}
      >
        <style>{'@keyframes vigil-fade-in{from{opacity:0}to{opacity:1}}'}</style>
      </div>
    )
  }

  return (
    <section
      role="alert"
      aria-labelledby="gameover-title"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-black px-4 text-center"
    >
      <h2 id="gameover-title" className="max-w-full break-words font-display text-4xl text-red-300">
        {title}
      </h2>
      <p className="max-w-md break-words text-stone-300">{message}</p>
      <button
        type="button"
        autoFocus
        onClick={onRetry}
        className="min-h-[44px] min-w-[44px] rounded border border-amber-200 px-6 font-display text-amber-200 hover:bg-amber-200/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
      >
        Retry (Enter)
      </button>
    </section>
  )
}

export default GameOver
