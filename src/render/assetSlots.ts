/**
 * Image slot resolution (Req 18). Pure, no DOM.
 *
 * Asset manifest schema (src/data/assets.json):
 *   { "images": [ { "id": string, "url": string, "slot"?: string } ] }
 *
 * Known slots: 'intro', 'crypt', 'pyramid', 'ghost'. An image without `slot`
 * uses its `id` as the slot id. Procedural art is always the base layer; an
 * image is used only once its id appears in `loadedIds` (loaded successfully
 * within the time budget).
 */

export type SlotId = 'intro' | 'crypt' | 'pyramid' | 'ghost';

export interface AssetImage {
  id: string;
  url: string;
  slot?: string;
}

export interface AssetManifest {
  images: AssetImage[];
}

export type SlotResolution =
  | { kind: 'image'; id: string; url: string }
  | { kind: 'procedural' };

const PROCEDURAL: SlotResolution = { kind: 'procedural' };

export function resolveSlot(
  manifest: unknown,
  loadedIds: Iterable<string> | null | undefined,
  slotId: string,
): SlotResolution {
  try {
    const images = (manifest as { images?: unknown } | null | undefined)?.images;
    if (!Array.isArray(images) || loadedIds == null) return PROCEDURAL;
    const loaded = new Set(loadedIds);
    for (const img of images) {
      if (
        img &&
        typeof img === 'object' &&
        typeof img.id === 'string' &&
        typeof img.url === 'string' &&
        (img.slot ?? img.id) === slotId &&
        loaded.has(img.id)
      ) {
        return { kind: 'image', id: img.id, url: img.url };
      }
    }
  } catch {
    // fall through to procedural
  }
  return PROCEDURAL;
}
