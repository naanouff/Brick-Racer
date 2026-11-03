/**
 * @file brickLabEditorIoSteps.test.ts
 * @description HV2 — editor steps / stepId roundtrip and placement target.
 */

import { describe, expect, it } from 'vitest';
import type { BrickManual } from '../src/racer/hub/brick/manual';
import {
  createEmptyEditorState,
  ensureActiveStepId,
  placeEditorBrick,
} from '../src/racer/levels/brickLab/editor/editorState';
import {
  editorStateToManual,
  manualForLabView,
  manualToEditorState,
} from '../src/racer/levels/brickLab/editor/editorIo';
import { applyMcpCommand } from '../src/racer/levels/brickLab/editor/mcpCommands';

const nestedManual: BrickManual = {
  id: 'landmark.nested',
  version: 1,
  title: 'Nested',
  origin: [0, 0, 0],
  envelope: { size: [2.64, 0.66, 2.64] },
  steps: [
    {
      title: 'Base',
      ops: [{ op: 'brick', part: '3005', color: 'gray', at: [0, 0, 0] }],
      substeps: [
        {
          title: 'Detail',
          ops: [{ op: 'brick', part: '3005', color: 'red', at: [1, 0, 0] }],
        },
      ],
    },
    {
      title: 'Top',
      ops: [{ op: 'brick', part: '3005', color: 'white', at: [0, 3, 0] }],
    },
  ],
};

describe('editor IO steps (HV2)', () => {
  it('manualToEditorState keeps step titles and substeps', () => {
    const state = manualToEditorState(nestedManual, 'nested');
    expect(state.steps).toHaveLength(2);
    expect(state.steps[0]!.title).toBe('Base');
    expect(state.steps[0]!.children).toHaveLength(1);
    expect(state.steps[0]!.children[0]!.title).toBe('Detail');
    expect(state.steps[1]!.title).toBe('Top');
    expect(state.ops).toHaveLength(3);
    expect(state.ops.map((o) => o.stepId)).toEqual([
      state.steps[0]!.id,
      state.steps[0]!.children[0]!.id,
      state.steps[1]!.id,
    ]);
  });

  it('editorStateToManual rebuilds the step tree (omits empty)', () => {
    const state = manualToEditorState(nestedManual, 'nested');
    const manual = editorStateToManual(state);
    expect(manual.steps.map((s) => s.title)).toEqual(['Base', 'Top']);
    expect(manual.steps[0]!.substeps?.[0]?.title).toBe('Detail');
    expect(manual.steps[0]!.ops).toHaveLength(1);
    expect(manual.steps[0]!.substeps?.[0]?.ops).toHaveLength(1);
    expect(manual.steps[1]!.ops).toHaveLength(1);
    expect(manual.partsList?.length).toBeGreaterThan(0);
  });

  it('round-trips nested steps', () => {
    const state = manualToEditorState(nestedManual, 'nested');
    const again = manualToEditorState(editorStateToManual(state), 'nested');
    expect(again.steps.map((s) => s.title)).toEqual(['Base', 'Top']);
    expect(again.steps[0]!.children[0]!.title).toBe('Detail');
    expect(again.ops.map((o) => [o.color, o.at])).toEqual([
      ['gray', [0, 0, 0]],
      ['red', [1, 0, 0]],
      ['white', [0, 3, 0]],
    ]);
  });

  it('new bricks land in the last top-level step', () => {
    const state = manualToEditorState(nestedManual, 'nested');
    state.partId = '3005';
    state.colorId = 'cyan';
    const op = placeEditorBrick(state, 2, 0, 0);
    expect(op).toBeTruthy();
    expect(op!.stepId).toBe(state.steps[state.steps.length - 1]!.id);
  });

  it('ensureActiveStepId creates the default step when empty', () => {
    const state = createEmptyEditorState('x', 'X');
    state.steps = [];
    const id = ensureActiveStepId(state);
    expect(state.steps).toHaveLength(1);
    expect(state.steps[0]!.title).toBe('1 — construction');
    expect(id).toBe(state.steps[0]!.id);
  });
});

describe('lab view spawn', () => {
  it('drops a part the catalog does not know and keeps the others', () => {
    const view = manualForLabView({
      ...nestedManual,
      steps: [
        {
          title: 'Mix',
          ops: [
            { op: 'brick', part: '3005', color: 'gray', at: [0, 0, 0] },
            { op: 'brick', part: '0901', color: 'gray', at: [2, 0, 0] },
          ],
        },
      ],
    });
    expect(view.skipped).toEqual(['0901']);
    expect(view.manual.steps).toEqual([
      {
        title: 'Mix',
        ops: [{ op: 'brick', part: '3005', color: 'gray', at: [0, 0, 0] }],
      },
    ]);
  });
});

describe('get_assembly steps (HV2)', () => {
  it('exposes flat ops with stepId and the steps tree', async () => {
    const state = manualToEditorState(nestedManual, 'nested');
    const res = await applyMcpCommand({ type: 'get_assembly' }, { levelId: 'brick-lab', state });
    expect(res.ok).toBe(true);
    expect(res.ops).toHaveLength(3);
    expect((res.ops as { stepId: string }[])[0]!.stepId).toBe(state.steps[0]!.id);
    expect(res.steps).toEqual([
      {
        id: state.steps[0]!.id,
        title: 'Base',
        children: [{ id: state.steps[0]!.children[0]!.id, title: 'Detail', children: [] }],
      },
      { id: state.steps[1]!.id, title: 'Top', children: [] },
    ]);
  });
});
