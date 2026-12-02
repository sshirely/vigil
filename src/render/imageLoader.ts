import { CONFIG } from '../core/config'

/**
 * Preloads manifest images (Req 18). Never rejects: a failed or timed-out image
 * is reported in `failedIds` and its slot uses Procedural_Art. An empty, missing
 * or malformed manifest resolves immediately.
 */

export interface ImageLike {
  onload: ((...args: unknown[]) => void) | null
  onerror: ((...args: unknown[]) => void) | null
  src: string
}

export interface LoadProgress {
  done: number
  total: number
}

export interface LoadOptions {
  createImage?: () => ImageLike
  setTimeout?: (fn: () => void, ms: number) => unknown
  clearTimeout?: (handle: unknown) => void
  timeoutMs?: number
  onProgress?: (p: LoadProgress) => void
}

export interface LoadResult {
  loadedIds: Set<string>
  failedIds: Set<string>
}

/** Valid `{id, url}` entries of a manifest; anything malformed yields none. */
export function manifestEntries(manifest: unknown): { id: string; url: string }[] {
  const images = (manifest as { images?: unknown } | null | undefined)?.images
  if (!Array.isArray(images)) return []
  const seen = new Set<string>()
  const out: { id: string; url: string }[] = []
  for (const img of images) {
    if (
      img &&
      typeof img === 'object' &&
      typeof img.id === 'string' &&
      typeof img.url === 'string' &&
      !seen.has(img.id)
    ) {
      seen.add(img.id)
      out.push({ id: img.id, url: img.url })
    }
  }
  return out
}

export function loadImages(manifest: unknown, opts: LoadOptions = {}): Promise<LoadResult> {
  const loadedIds = new Set<string>()
  const failedIds = new Set<string>()
  let entries: { id: string; url: string }[] = []
  try {
    entries = manifestEntries(manifest)
  } catch {
    entries = []
  }
  const total = entries.length
  if (total === 0) return Promise.resolve({ loadedIds, failedIds })

  const create = opts.createImage ?? ((): ImageLike => new Image() as unknown as ImageLike)
  const setT = opts.setTimeout ?? ((fn, ms) => globalThis.setTimeout(fn, ms))
  const clearT = opts.clearTimeout ?? ((h) => globalThis.clearTimeout(h as number))
  const timeoutMs = opts.timeoutMs ?? CONFIG.IMAGE_TIMEOUT_MS

  return new Promise((resolve) => {
    let done = 0
    const report = () => {
      try {
        opts.onProgress?.({ done, total })
      } catch {
        // progress listener errors must not break loading
      }
    }
    report()
    for (const { id, url } of entries) {
      let settled = false
      let handle: unknown
      const finish = (ok: boolean) => {
        if (settled) return
        settled = true
        if (handle !== undefined) clearT(handle)
        ;(ok ? loadedIds : failedIds).add(id)
        done += 1
        report()
        if (done === total) resolve({ loadedIds, failedIds })
      }
      try {
        const img = create()
        img.onload = () => finish(true)
        img.onerror = () => finish(false)
        handle = setT(() => {
          img.onload = null
          img.onerror = null
          finish(false)
        }, timeoutMs)
        img.src = url
      } catch {
        finish(false)
      }
    }
  })
}
