import { describe, expect, it } from 'vitest'
import { introOverlay } from '../introOverlay'

const manifest = { images: [{ id: 'intro', url: '/intro.png' }] }

describe('introOverlay', () => {
  it('returns null without assets', () => {
    expect(introOverlay(undefined)).toBeNull()
  })
  it('returns null for an empty manifest', () => {
    expect(introOverlay({ manifest: { images: [] }, loadedIds: new Set(['intro']) })).toBeNull()
  })
  it('returns the url for a loaded image', () => {
    expect(introOverlay({ manifest, loadedIds: new Set(['intro']) })).toEqual({ url: '/intro.png' })
  })
  it('returns null for an unloaded image', () => {
    expect(introOverlay({ manifest, loadedIds: new Set() })).toBeNull()
  })
})
