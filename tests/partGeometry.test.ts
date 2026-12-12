/**
 * @file partGeometry.test.ts
 * @description BRICK-CG1/CG2 — geometryFromName + seed backfill.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { geometryFromName, type PartGeometry } from '../src/racer/hub/brick/catalog';

const here = path.dirname(fileURLToPath(import.meta.url));

const CASES: { name: string; geometry: PartGeometry }[] = [
  { name: 'Plate 2 x 6', geometry: { kind: 'box', stud: 'solid', tube: 'hollow' } },
  { name: 'Tile 1 x 2', geometry: { kind: 'box', stud: 'none', tube: 'hollow' } },
  { name: 'Plate 1 x 1', geometry: { kind: 'box', stud: 'solid', tube: 'none' } },
  {
    name: 'Plate 1 x 2 with Hollow Studs',
    geometry: { kind: 'box', stud: 'hollow', tube: 'none' },
  },
  { name: 'Brick 2 x 4', geometry: { kind: 'box', stud: 'solid', tube: 'hollow' } },
  {
    name: 'Slope 45 2 x 1',
    geometry: { kind: 'slope', stud: 'solid', tube: 'none', angle: 45 },
  },
  {
    name: 'Slope 30 1 x 1 x 2/3 (Cheese)',
    geometry: { kind: 'slope', stud: 'solid', tube: 'none', angle: 30 },
  },
  { name: 'Slope Curved 3 x 1', geometry: { kind: 'curve', stud: 'solid', tube: 'none' } },
  {
    name: 'Plate Round 4 x 4 with 2 x 2 Hole',
    geometry: { kind: 'round', stud: 'solid', tube: 'hollow', opening: true },
  },
  {
    name: 'Brick Round Corner 2 x 2 Macaroni',
    geometry: { kind: 'round', stud: 'solid', tube: 'hollow', corner: true },
  },
  {
    name: 'Dish 4 x 4 Inverted (Radar)',
    geometry: { kind: 'dish', stud: 'solid', tube: 'none', inverted: true },
  },
  {
    name: 'Brick 1 x 1 with Stud on Side',
    geometry: { kind: 'box', stud: 'solid', tube: 'none', sideStuds: true },
  },
];

describe('geometryFromName', () => {
  it.each(CASES)('$name', ({ name, geometry }) => {
    expect(geometryFromName(name)).toEqual(geometry);
  });

  it('unknown or empty names stay promotable', () => {
    const fallback = { kind: 'other', stud: 'solid', tube: 'none' } as const;
    expect(geometryFromName('')).toEqual(fallback);
    expect(geometryFromName('   ')).toEqual(fallback);
    expect(geometryFromName('Zzz Custom Widget')).toEqual(fallback);
  });
});

describe('parts.json geometry (CG2)', () => {
  it('each seed entry matches geometryFromName(name)', () => {
    const file = JSON.parse(
      readFileSync(
        path.join(here, '../src/racer/hub/brick/catalog/data/parts.json'),
        'utf8'
      )
    ) as { parts: { name: string; geometry?: PartGeometry }[] };
    expect(file.parts.length).toBeGreaterThan(0);
    for (const part of file.parts) {
      expect(part.geometry, part.name).toEqual(geometryFromName(part.name));
    }
  });
});
