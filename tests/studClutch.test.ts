/**
 * @file studClutch.test.ts
 * @description Top-stud clutch count (BRICK-GS4 / GS5).
 */

import { describe, expect, it } from 'vitest';
import {
  brushGhostLook,
  clutchCount,
  hasTopStuds,
  hasTopStudsDef,
  LOOSE_GHOST_COLOR,
} from '../src/racer/hub/brick/manual/studClutch';

describe('stud clutch', () => {
  it('reads studs from geometry, then from category', () => {
    expect(hasTopStuds('3001')).toBe(true);
    expect(hasTopStuds('87079')).toBe(false);
    expect(hasTopStuds('3040')).toBeNull();
    expect(hasTopStudsDef({ category: 'plate' })).toBe(true);
    expect(hasTopStudsDef({ category: 'tile' })).toBe(false);
    expect(hasTopStudsDef({ category: 'round' })).toBeNull();
    expect(
      hasTopStudsDef({
        category: 'brick',
        geometry: { kind: 'box', stud: 'none', tube: 'hollow' },
      })
    ).toBe(false);
    expect(
      hasTopStudsDef({
        category: 'plate',
        geometry: { kind: 'slope', stud: 'solid', tube: 'none', angle: 45 },
      })
    ).toBeNull();
  });

  it('counts studs under a 2×4 and ignores a tile', () => {
    const base = [{ part: '3001', at: [0, 0, 0] as [number, number, number] }];
    expect(clutchCount(base, '3001', 0, 3, 0, 0)).toBe(8);
    const tile = [{ part: '87079', at: [0, 0, 0] as [number, number, number] }];
    expect(clutchCount(tile, '3001', 0, 1, 0, 0)).toBe(0);
  });

  it('counts a 1×1 on one stud and zero when the footprints miss', () => {
    const base = [{ part: '3001', at: [0, 0, 0] as [number, number, number] }];
    expect(clutchCount(base, '3024', 0, 3, 0, 0)).toBe(1);
    expect(clutchCount(base, '3024', 9, 3, 9, 0)).toBe(0);
  });

  it('returns null for a slope and zero on the ground', () => {
    const base = [{ part: '3001', at: [0, 0, 0] as [number, number, number] }];
    expect(clutchCount(base, '3040', 0, 3, 0, 0)).toBeNull();
    expect(clutchCount(base, '3001', 0, 0, 0, 0)).toBe(0);
    expect(clutchCount([], '3040', 0, 0, 0, 0)).toBe(0);
  });

  it('paints a loose stack amber and lets collision win', () => {
    expect(
      brushGhostLook({ collides: false, clutch: 0, py: 2, partColor: 'gray' })
    ).toEqual({ color: LOOSE_GHOST_COLOR, loose: true });
    expect(
      brushGhostLook({ collides: true, clutch: 0, py: 2, partColor: 'gray' })
    ).toEqual({ color: 'red', loose: false });
    expect(
      brushGhostLook({ collides: false, clutch: null, py: 3, partColor: 'gray' })
    ).toEqual({ color: 'gray', loose: false });
    expect(
      brushGhostLook({ collides: false, clutch: 8, py: 3, partColor: 'gray' })
    ).toEqual({ color: 'gray', loose: false });
    expect(
      brushGhostLook({ collides: false, clutch: 0, py: 0, partColor: 'gray' })
    ).toEqual({ color: 'gray', loose: false });
  });
});
