import { resolveSlot } from '../render/assetSlots'

/** Optional intro image overlay (Req 4.2, 4.3). Null means procedural art only. */
export function introOverlay(
  assets: { manifest: unknown; loadedIds: ReadonlySet<string> } | null | undefined,
): { url: string } | null {
  if (!assets) return null
  const r = resolveSlot(assets.manifest, assets.loadedIds, 'intro')
  return r.kind === 'image' ? { url: r.url } : null
}
