import { describe, it, expect, vi } from 'vitest'
import { loadImages, type ImageLike } from '../imageLoader'
import { resolveSlot } from '../assetSlots'

const manifest = {
  images: [
    { id: 'a', url: '/a.png' },
    { id: 'b', url: '/b.png' },
  ],
}

function fakeImages() {
  const imgs: ImageLike[] = []
  return {
    imgs,
    createImage: () => {
      const i: ImageLike = { onload: null, onerror: null, src: '' }
      imgs.push(i)
      return i
    },
  }
}

describe('loadImages', () => {
  it('empty/missing/malformed manifests resolve immediately', async () => {
    for (const m of [{ images: [] }, {}, null, undefined, 'x', { images: 5 }, { images: [null, { id: 1 }] }]) {
      const r = await loadImages(m)
      expect(r.loadedIds.size).toBe(0)
      expect(r.failedIds.size).toBe(0)
    }
  })

  it('marks success and error, reporting progress', async () => {
    vi.useFakeTimers()
    const { imgs, createImage } = fakeImages()
    const onProgress = vi.fn()
    const p = loadImages(manifest, { createImage, onProgress })
    imgs[0].onload!()
    imgs[1].onerror!()
    const r = await p
    expect([...r.loadedIds]).toEqual(['a'])
    expect([...r.failedIds]).toEqual(['b'])
    expect(onProgress.mock.calls.map((c) => c[0])).toEqual([
      { done: 0, total: 2 },
      { done: 1, total: 2 },
      { done: 2, total: 2 },
    ])
    vi.useRealTimers()
  })

  it('times out each image at 8s without rejecting', async () => {
    vi.useFakeTimers()
    const { imgs, createImage } = fakeImages()
    const p = loadImages(manifest, { createImage })
    imgs[0].onload!()
    await vi.advanceTimersByTimeAsync(7999)
    let settled = false
    void p.then(() => (settled = true))
    await Promise.resolve()
    expect(settled).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    const r = await p
    expect([...r.loadedIds]).toEqual(['a'])
    expect([...r.failedIds]).toEqual(['b'])
    vi.useRealTimers()
  })

  it('treats a throwing image constructor as failure', async () => {
    const r = await loadImages(manifest, {
      createImage: () => {
        throw new Error('no Image')
      },
    })
    expect(r.failedIds.size).toBe(2)
  })
})

describe('image failure fallback (Req 18.3)', () => {
  const slotManifest = {
    images: [
      { id: 'a', url: '/a.png', slot: 'crypt' },
      { id: 'b', url: '/b.png', slot: 'ghost' },
      { id: 'c', url: '/c.png', slot: 'pyramid' },
    ],
  }

  it('an errored image is in failedIds, not loadedIds, and its slot is procedural', async () => {
    const { imgs, createImage } = fakeImages()
    const p = loadImages(slotManifest, { createImage })
    imgs[0].onerror!()
    imgs[1].onload!()
    imgs[2].onload!()
    const r = await p
    expect(r.failedIds.has('a')).toBe(true)
    expect(r.loadedIds.has('a')).toBe(false)
    expect(resolveSlot(slotManifest, r.loadedIds, 'crypt')).toEqual({ kind: 'procedural' })
  })

  it('a never-loading image stays pending at 7999ms, times out at 8000ms, and falls back to procedural', async () => {
    vi.useFakeTimers()
    try {
      const { imgs, createImage } = fakeImages()
      const p = loadImages(slotManifest, { createImage })
      imgs[0].onload!()
      imgs[2].onload!()
      let result: Awaited<typeof p> | undefined
      void p.then((r) => (result = r))
      await vi.advanceTimersByTimeAsync(7999)
      expect(result).toBeUndefined()
      await vi.advanceTimersByTimeAsync(1)
      expect(result).toBeDefined()
      expect(result!.failedIds.has('b')).toBe(true)
      expect(result!.loadedIds.has('b')).toBe(false)
      expect(resolveSlot(slotManifest, result!.loadedIds, 'ghost')).toEqual({ kind: 'procedural' })
    } finally {
      vi.useRealTimers()
    }
  })

  it('one failing and one timed-out image do not block the others; loading completes', async () => {
    vi.useFakeTimers()
    try {
      const { imgs, createImage } = fakeImages()
      const p = loadImages(slotManifest, { createImage })
      imgs[0].onerror!()
      imgs[2].onload!()
      await vi.advanceTimersByTimeAsync(8000)
      const r = await p
      expect([...r.loadedIds]).toEqual(['c'])
      expect([...r.failedIds].sort()).toEqual(['a', 'b'])
      expect(resolveSlot(slotManifest, r.loadedIds, 'pyramid')).toEqual({ kind: 'image', id: 'c', url: '/c.png' })
      expect(resolveSlot(slotManifest, r.loadedIds, 'crypt')).toEqual({ kind: 'procedural' })
      expect(resolveSlot(slotManifest, r.loadedIds, 'ghost')).toEqual({ kind: 'procedural' })
    } finally {
      vi.useRealTimers()
    }
  })
})
