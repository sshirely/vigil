import { describe, it, expect } from 'vitest';
import { resolveSlot } from '../assetSlots';

// Validates: Requirement 18.4
const manifest = {
  images: [
    { id: 'crypt-img', url: '/crypt.png', slot: 'crypt' },
    { id: 'pyr-img', url: '/pyr.png', slot: 'pyramid' },
    { id: 'ghost-img', url: '/ghost.png', slot: 'ghost' },
  ],
};

describe('resolveSlot loaded-state', () => {
  it('listed but not yet loaded -> procedural', () => {
    expect(resolveSlot(manifest, new Set<string>(), 'crypt')).toEqual({ kind: 'procedural' });
  });

  it('loaded -> image with the manifest url', () => {
    expect(resolveSlot(manifest, new Set(['pyr-img']), 'pyramid')).toEqual({
      kind: 'image',
      id: 'pyr-img',
      url: '/pyr.png',
    });
  });

  it('failed/timed-out image stays procedural while others loaded', () => {
    const loaded = new Set(['pyr-img', 'ghost-img']);
    expect(resolveSlot(manifest, loaded, 'crypt')).toEqual({ kind: 'procedural' });
    expect(resolveSlot(manifest, loaded, 'pyramid').kind).toBe('image');
  });

  it('loaded id absent from manifest -> procedural', () => {
    expect(resolveSlot(manifest, new Set(['unknown-img']), 'crypt')).toEqual({ kind: 'procedural' });
    expect(resolveSlot(manifest, new Set(['unknown-img']), 'unknown-img')).toEqual({ kind: 'procedural' });
  });

  it('slots resolve independently', () => {
    const loaded = new Set(['crypt-img', 'ghost-img']);
    expect(resolveSlot(manifest, loaded, 'crypt')).toMatchObject({ kind: 'image', url: '/crypt.png' });
    expect(resolveSlot(manifest, loaded, 'pyramid')).toEqual({ kind: 'procedural' });
    expect(resolveSlot(manifest, loaded, 'ghost')).toMatchObject({ kind: 'image', url: '/ghost.png' });
  });
});
