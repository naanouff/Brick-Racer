/**
 * @file prefabIndex.test.ts
 * @description PF2 — prefab index, filter, assemblyBounds.
 */

import { describe, expect, it } from 'vitest';
import type { BrickManual, ManualBrickOp } from '../src/racer/hub/brick/manual';
import {
  assemblyBounds,
  filterPrefabs,
  groupPrefabsByCategory,
  listPrefabs,
  prefabEntryFromManual,
} from '../src/racer/hub/brick/manuals/prefabIndex';

const brick = (
  part: ManualBrickOp['part'],
  color: ManualBrickOp['color'],
  at: [number, number, number],
  rot?: 0 | 90 | 180 | 270
): ManualBrickOp => ({
  op: 'brick',
  part,
  color,
  at,
  ...(rot ? { rot } : {}),
});

function mini(): BrickManual {
  return {
    id: 'landmark.mini-prefab',
    version: 1,
    title: 'Mini cyprès',
    origin: [0, 0, 0],
    envelope: { size: [2.64, 1.32, 2.64] },
    prefab: { category: 'plante', tags: ['arbre'] },
    steps: [
      {
        title: '1',
        ops: [brick('3005', 'green', [0, 0, 0]), brick('3005', 'green', [1, 3, 0])],
      },
    ],
  };
}

describe('assemblyBounds (PF2)', () => {
  it('returns stud AABB size', () => {
    expect(assemblyBounds(mini())).toEqual([2, 6, 1]);
  });

  it('returns zeros for empty assembly', () => {
    expect(assemblyBounds({ steps: [{ title: '1', ops: [] }] })).toEqual([0, 0, 0]);
  });
});

describe('prefabEntryFromManual / listPrefabs (PF2)', () => {
  it('builds an entry from a tagged manual', () => {
    const e = prefabEntryFromManual('mini', mini());
    expect(e).toEqual({
      stem: 'mini',
      title: 'Mini cyprès',
      category: 'plante',
      tags: ['arbre'],
      brickCount: 2,
      size: [2, 6, 1],
    });
  });

  it('returns null when prefab meta is missing', () => {
    const m = mini();
    delete m.prefab;
    expect(prefabEntryFromManual('mini', m)).toBeNull();
  });

  it('lists prefab store entries (not kit manuals)', () => {
    const list = listPrefabs();
    expect(list.length).toBeGreaterThanOrEqual(5);
    expect(list.every((e) => e.brickCount > 0)).toBe(true);
    expect(list.some((e) => e.stem === '31105-toy-store')).toBe(false);
    const groups = groupPrefabsByCategory(list);
    expect(groups.plante.length).toBeGreaterThanOrEqual(1);
    expect(groups.batiment.length).toBeGreaterThanOrEqual(1);
    expect(groups.decor.length).toBeGreaterThanOrEqual(1);
  });
});

describe('filterPrefabs (PF2)', () => {
  const list = [
    prefabEntryFromManual('mini', mini())!,
    {
      stem: 'garage',
      title: 'Garage Bolt',
      category: 'batiment' as const,
      tags: ['facade'],
      brickCount: 10,
      size: [24, 42, 24] as [number, number, number],
    },
  ];

  it('filters by category', () => {
    expect(filterPrefabs(list, { category: 'plante' }).map((e) => e.stem)).toEqual(['mini']);
  });

  it('filters by query on title / tags', () => {
    expect(filterPrefabs(list, { query: 'bolt' }).map((e) => e.stem)).toEqual(['garage']);
    expect(filterPrefabs(list, { query: 'arbre' }).map((e) => e.stem)).toEqual(['mini']);
  });
});
