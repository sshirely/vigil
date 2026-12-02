import { describe, it, expect } from 'vitest';
import { resolveSlot } from '../assetSlots';
import manifestJson from '../../data/assets.json';

const manifest = {
  images: [
    { id: 'a', url: '/a.png', slot: 'crypt' },
    { id: 'ghost', url: '/g.png' },
  ],
};

describe('resolveSlot', () => {
  it('returns image when loaded', () => {
    expect(resolveSlot(manifest, ['a'], 'crypt')).toEqual({ kind: 'image', id: 'a', url: '/a.png' });
  });
  it('uses id as slot when slot omitted', () => {
    expect(resolveSlot(manifest, new Set(['ghost']), 'ghost').kind).toBe('image');
  });
  it('procedural when not loaded or unknown slot', () => {
    expect(resolveSlot(manifest, [], 'crypt')).toEqual({ kind: 'procedural' });
    expect(resolveSlot(manifest, ['a'], 'pyramid')).toEqual({ kind: 'procedural' });
  });
  it('never throws on malformed manifest', () => {
    for (const m of [null, undefined, 5, 'x', {}, { images: 3 }, { images: [null, 1, {}] }]) {
      expect(resolveSlot(m, ['a'], 'crypt')).toEqual({ kind: 'procedural' });
    }
    expect(resolveSlot(manifest, null, 'crypt')).toEqual({ kind: 'procedural' });
  });
  it('shipped manifest is empty', () => {
    expect(manifestJson.images).toEqual([]);
    expect(resolveSlot(manifestJson, ['x'], 'intro')).toEqual({ kind: 'procedural' });
  });
});
