/**
 * @file manualPrefabMeta.test.ts
 * @description PF1 — BrickManual.prefab meta validation.
 */

import { describe, expect, it } from 'vitest';
import {
  isPrefabCategory,
  PREFAB_CATEGORIES,
  validateManual,
  type BrickManual,
  type ManualBrickOp,
} from '../src/racer/hub/brick/manual';
import { getBrickManual, BRICK_MANUAL_IDS } from '../src/racer/hub/brick/manuals/registry';

const brick = (
  part: ManualBrickOp['part'],
  color: ManualBrickOp['color'],
  at: [number, number, number]
): ManualBrickOp => ({ op: 'brick', part, color, at });

function baseManual(extra: Partial<BrickManual> = {}): BrickManual {
  return {
    id: 'landmark.prefab-demo',
    version: 1,
    title: 'Prefab demo',
    origin: [0, 0, 0],
    envelope: { size: [2.64, 0.66, 2.64] },
    steps: [{ title: '1', ops: [brick('3005', 'gray', [0, 0, 0])] }],
    ...extra,
  };
}

describe('validateManual prefab meta (PF1)', () => {
  it('accepts a known prefab category', () => {
    const r = validateManual(
      baseManual({ prefab: { category: 'plante', tags: ['arbre', 'vert'] } })
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.manual.prefab?.category).toBe('plante');
  });

  it('accepts manuals without prefab', () => {
    expect(validateManual(baseManual()).ok).toBe(true);
  });

  it('rejects an unknown prefab category', () => {
    const r = validateManual(
      baseManual({ prefab: { category: 'spaceship' as 'plante' } })
    );
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues.some((i) => i.path === 'prefab.category')).toBe(true);
    }
  });

  it('rejects non-string tags', () => {
    const r = validateManual(
      baseManual({
        prefab: { category: 'decor', tags: [1 as unknown as string] },
      })
    );
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues.some((i) => i.path.startsWith('prefab.tags'))).toBe(true);
    }
  });

  it('exports the seven prefab categories', () => {
    expect([...PREFAB_CATEGORIES]).toEqual([
      'plante',
      'maison',
      'batiment',
      'minifigure',
      'vehicule',
      'decor',
      'autre',
    ]);
  });

  it('tagged registry manuals have a known prefab category', () => {
    const tagged = BRICK_MANUAL_IDS.filter((stem) => getBrickManual(stem).prefab);
    expect(tagged.length).toBeGreaterThanOrEqual(5);
    for (const stem of tagged) {
      const meta = getBrickManual(stem).prefab!;
      expect(isPrefabCategory(meta.category), stem).toBe(true);
      // Round-trip prefab meta through validateManual on a minimal valid shell.
      const shell = baseManual({ prefab: meta });
      expect(validateManual(shell).ok, stem).toBe(true);
    }
  });
});
