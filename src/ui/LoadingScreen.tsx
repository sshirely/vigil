import { useEffect, useRef, useState } from 'react'
import { loadImages, manifestEntries } from '../render/imageLoader'

export interface LoadingScreenProps {
  manifest: unknown
  onDone: (loadedIds: Set<string>) => void
}

/** Shows image loading progress, then calls onDone(loadedIds). Failures fall back to Procedural_Art. */
export function LoadingScreen({ manifest, onDone }: LoadingScreenProps) {
  const [progress, setProgress] = useState({ done: 0, total: manifestEntries(manifest).length })
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone

  useEffect(() => {
    let cancelled = false
    void loadImages(manifest, { onProgress: (p) => !cancelled && setProgress(p) }).then((r) => {
      if (!cancelled) onDoneRef.current(r.loadedIds)
    })
    return () => {
      cancelled = true
    }
  }, [manifest])

  const { done, total } = progress
  return (
    <main className="flex min-h-full w-full flex-col items-center justify-center gap-3 bg-[#0b0a14] font-body text-stone-300">
      <p>
        Loading {done} of {total}
      </p>
      <div
        role="progressbar"
        aria-label="Loading images"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="h-2 w-64 max-w-[calc(100%-2rem)] overflow-hidden rounded bg-stone-800"
      >
        <div className="h-full bg-amber-500" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
      </div>
    </main>
  )
}

export default LoadingScreen
