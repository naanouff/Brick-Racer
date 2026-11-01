/**
 * @file bomHierarchy.test.ts
 * @description HV3 — buildBomHierarchy aggregation and notice-style labels.
 */

import { describe, expect, it } from 'vitest';
import type { BrickManual } from '../src/racer/hub/brick/manual';
import { buildBomHierarchy } from '../src/racer/levels/brickLab/editor/bomHierarchy';
import { manualToEditorState } from '../src/racer/levels/brickLab/editor/editorIo';

const nestedManual: BrickManual = {
  id: 'landmark.bom',
  version: 1,
  title: 'BOM Nest',
  origin: [0, 0, 0],
  envelope: { size: [2.64, 0.66, 2.64] },
  steps: [
    {
      title: 'Base',
      ops: [
        { op: 'brick', part: '3005', color: 'gray', at: [0, 0, 0] },
        { op: 'brick', part: '3005', color: 'gray', at: [1, 0, 0] },
      ],
      substeps: [
        {
          title: 'Detail',
          ops: [{ op: 'brick', part: '3005', color: 'red', at: [0, 3, 0] }],
        },
      ],
    },
    {
      title: 'Top',
      ops: [{ op: 'brick', part: '3005', color: 'white', at: [2, 0, 0] }],
    },
  ],
};

describe('buildBomHierarchy (HV3)', () => {
  it('builds manual → steps → substeps → bricks with notice labels', () => {
    const state = manualToEditorState(nestedManual, 'bom');
    const root = buildBomHierarchy(state);
    expect(root).toHaveLength(1);
    expect(root[0]!.kind).toBe('manual');
    expect(root[0]!.label).toBe('BOM Nest');
    expect(root[0]!.count).toBe(4);
    expect(root[0]!.children.map((c) => c.label)).toEqual(['Étape 1', 'Étape 2']);
    expect(root[0]!.children[0]!.kind).toBe('step');
    expect(root[0]!.children[0]!.children.map((c) => c.kind)).toEqual(['brick', 'brick', 'substep']);
    const sub = root[0]!.children[0]!.children.find((c) => c.kind === 'substep');
    // Substep label prefers the author title (PF3 prefab names); fallback is « N.a ».
    expect(sub?.label).toBe('Detail');
    expect(sub?.count).toBe(1);
  });

  it('aggregates BOM from descendants on parents', () => {
    const state = manualToEditorState(nestedManual, 'bom');
    const [manual] = buildBomHierarchy(state);
    expect(manual!.bom).toEqual(
      expect.arrayContaining([
        { part: '3005', color: 'gray', qty: 2 },
        { part: '3005', color: 'red', qty: 1 },
        { part: '3005', color: 'white', qty: 1 },
      ])
    );
    expect(manual!.bom.reduce((n, e) => n + e.qty, 0)).toBe(4);
    const step1 = manual!.children[0]!;
    expect(step1.bom).toEqual(
      expect.arrayContaining([
        { part: '3005', color: 'gray', qty: 2 },
        { part: '3005', color: 'red', qty: 1 },
      ])
    );
    expect(step1.count).toBe(3);
  });

  it('brick leaves expose part/color label', () => {
    const state = manualToEditorState(nestedManual, 'bom');
    const bricks = buildBomHierarchy(state)
      .flatMap(function walk(n): typeof n[] {
        return [n, ...n.children.flatMap(walk)];
      })
      .filter((n) => n.kind === 'brick');
    expect(bricks).toHaveLength(4);
    expect(bricks[0]!.label).toMatch(/3005/);
    expect(bricks[0]!.count).toBe(1);
  });
});
