/**
 * @file brickLabPrefabPlace.test.ts
 * @description PF3 — placeEditorPrefab as substep + BOM hierarchy.
 */

import { describe, expect, it } from 'vitest';
import type { BrickManual, ManualBrickOp } from '../src/racer/hub/brick/manual';
import { buildBomHierarchy } from '../src/racer/levels/brickLab/editor/bomHierarchy';
import {
  createEmptyEditorState,
  placeEditorBrick,
  placeEditorPrefab,
  undoEditor,
} from '../src/racer/levels/brickLab/editor/editorState';
import {
  editorStateToManual,
  manualToEditorState,
} from '../src/racer/levels/brickLab/editor/editorIo';

const brick = (
  part: ManualBrickOp['part'],
  color: ManualBrickOp['color'],
  at: [number, number, number]
): ManualBrickOp => ({ op: 'brick', part, color, at });

function prefabManual(): BrickManual {
  return {
    id: 'landmark.bush',
    version: 1,
    title: 'Buisson',
    origin: [0, 0, 0],
    envelope: { size: [2.64, 0.66, 2.64] },
    prefab: { category: 'plante', tags: ['vert'] },
    steps: [
      {
        title: '1',
        ops: [brick('3005', 'green', [0, 0, 0]), brick('3005', 'green', [1, 0, 0])],
      },
    ],
  };
}

describe('placeEditorPrefab (PF3)', () => {
  it('creates a Prefab · substep and assigns stepId to all bricks', () => {
    const state = createEmptyEditorState('scene', 'Scène');
    const res = placeEditorPrefab(state, prefabManual(), [5, 0, 2], 'Buisson');
    expect(res.ok).toBe(true);
    expect(res.placed).toHaveLength(2);
    expect(state.ops).toHaveLength(2);
    expect(state.ops.every((o) => o.stepId === res.stepId)).toBe(true);
    const parent = state.steps[0]!;
    expect(parent.children).toHaveLength(1);
    expect(parent.children[0]!.title).toBe('Prefab · Buisson');
    expect(parent.children[0]!.id).toBe(res.stepId);
    expect(state.undo).toHaveLength(1);
  });

  it('is a no-op on collision (single undo not kept)', () => {
    const state = createEmptyEditorState();
    placeEditorBrick(state, 5, 0, 2);
    const before = state.ops.length;
    const undoLen = state.undo.length;
    const res = placeEditorPrefab(state, prefabManual(), [5, 0, 2]);
    expect(res.ok).toBe(false);
    expect(res.rejected.some((r) => r.reason === 'collision')).toBe(true);
    expect(state.ops).toHaveLength(before);
    expect(state.undo).toHaveLength(undoLen);
    expect(state.steps[0]!.children).toHaveLength(0);
  });

  it('undo restores ops in one step', () => {
    const state = createEmptyEditorState();
    placeEditorPrefab(state, prefabManual(), [0, 0, 0]);
    expect(state.ops).toHaveLength(2);
    expect(undoEditor(state)).toBe(true);
    expect(state.ops).toHaveLength(0);
  });

  it('shows Prefab · node in buildBomHierarchy', () => {
    const state = createEmptyEditorState();
    placeEditorPrefab(state, prefabManual(), [0, 0, 0], 'Buisson');
    const roots = buildBomHierarchy(state);
    const step = roots[0]!.children[0]!;
    const sub = step.children.find((c) => c.kind === 'substep');
    expect(sub?.label).toMatch(/Prefab · Buisson/);
    expect(sub?.count).toBe(2);
  });

  it('dryRun does not mutate', () => {
    const state = createEmptyEditorState();
    const res = placeEditorPrefab(state, prefabManual(), [0, 0, 0], undefined, true);
    expect(res.ok).toBe(true);
    expect(res.dryRun).toBe(true);
    expect(state.ops).toHaveLength(0);
    expect(state.undo).toHaveLength(0);
  });
});

describe('editorIo prefab roundtrip (PF7)', () => {
  it('preserves prefab meta', () => {
    const loaded = manualToEditorState(prefabManual(), 'bush');
    expect(loaded.prefab).toEqual({ category: 'plante', tags: ['vert'] });
    const out = editorStateToManual(loaded);
    expect(out.prefab).toEqual({ category: 'plante', tags: ['vert'] });
  });
});
