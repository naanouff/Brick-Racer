/**
 * @file brickLabKitErgonomics.test.ts
 * @description BRICK-KE — step partsList, active step, remaining, setSession.
 */

import { describe, expect, it } from 'vitest';
import {
  validateManual,
  type BrickManual,
  type ManualBrickOp,
} from '../src/racer/hub/brick/manual';
import {
  createEmptyEditorState,
  placeEditorBrick,
  setActiveStepId,
  addEditorStep,
  ensureActiveStepId,
} from '../src/racer/levels/brickLab/editor/editorState';
import {
  editorStateToManual,
  manualToEditorState,
} from '../src/racer/levels/brickLab/editor/editorIo';
import {
  clearEditorDraft,
  loadEditorDraft,
  saveEditorDraft,
} from '../src/racer/levels/brickLab/editor/editorDraft';
import {
  placedQtyForStep,
  remainingForStep,
} from '../src/racer/levels/brickLab/editor/stepPartsList';
import {
  addAssemblyToSet,
  checkpointSet,
  createSetSession,
  markAssemblyDirty,
  switchAssembly,
} from '../src/racer/levels/brickLab/editor/setSession';
import { applyMcpCommand } from '../src/racer/levels/brickLab/editor/mcpCommands';

const brick = (
  part: ManualBrickOp['part'],
  color: ManualBrickOp['color'],
  at: [number, number, number]
): ManualBrickOp => ({ op: 'brick', part, color, at });

function manualWithStepPartsList(): BrickManual {
  return {
    id: 'landmark.ke-demo',
    version: 1,
    title: 'KE demo',
    origin: [0, 0, 0],
    envelope: { size: [2.64, 0.66, 2.64] },
    steps: [
      {
        title: '1 — base',
        partsList: [
          { part: '3005', color: 'gray', qty: 2 },
          { part: '3005', color: 'red', qty: 1 },
        ],
        ops: [brick('3005', 'gray', [0, 0, 0])],
        substeps: [
          {
            title: '1.a',
            partsList: [{ part: '3005', color: 'white', qty: 1 }],
            ops: [brick('3005', 'white', [1, 0, 0])],
          },
        ],
      },
    ],
  };
}

describe('KE1 — ManualStep.partsList', () => {
  it('accepts step partsList and round-trips via editor IO', () => {
    const r = validateManual(manualWithStepPartsList());
    expect(r.ok).toBe(true);

    const state = manualToEditorState(manualWithStepPartsList(), 'ke-demo');
    expect(state.steps[0]!.partsList).toEqual([
      { part: '3005', color: 'gray', qty: 2 },
      { part: '3005', color: 'red', qty: 1 },
    ]);
    expect(state.steps[0]!.children[0]!.partsList).toEqual([
      { part: '3005', color: 'white', qty: 1 },
    ]);

    const again = editorStateToManual(state);
    expect(again.steps[0]!.partsList).toEqual([
      { part: '3005', color: 'gray', qty: 2 },
      { part: '3005', color: 'red', qty: 1 },
    ]);
    expect(again.steps[0]!.substeps?.[0]?.partsList).toEqual([
      { part: '3005', color: 'white', qty: 1 },
    ]);
  });

  it('accepts a step with only partsList (no ops yet)', () => {
    const raw = {
      id: 'landmark.empty-step',
      version: 1,
      origin: [0, 0, 0],
      envelope: { size: [2.64, 0.66, 2.64] },
      steps: [
        {
          title: 'planned',
          partsList: [{ part: '3005', color: 'gray', qty: 3 }],
          ops: [],
        },
      ],
    };
    expect(validateManual(raw).ok).toBe(true);

    const state = manualToEditorState(raw as BrickManual, 'empty-step');
    const manual = editorStateToManual(state);
    expect(manual.steps).toHaveLength(1);
    expect(manual.steps[0]!.partsList).toEqual([{ part: '3005', color: 'gray', qty: 3 }]);
    expect(manual.steps[0]!.ops).toEqual([]);
  });

  it('rejects invalid step partsList qty', () => {
    const raw = {
      ...manualWithStepPartsList(),
      steps: [
        {
          title: 'bad',
          partsList: [{ part: '3005', color: 'gray', qty: 0 }],
          ops: [brick('3005', 'gray', [0, 0, 0])],
        },
      ],
    };
    const r = validateManual(raw);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues.some((i) => i.path.includes('partsList') && i.message.includes('qty'))).toBe(
        true
      );
    }
  });

  it('draft round-trips step partsList and activeStepId', () => {
    const memory = new Map<string, string>();
    const storage = {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => {
        memory.set(k, v);
      },
      removeItem: (k: string) => {
        memory.delete(k);
      },
    };
    const state = manualToEditorState(manualWithStepPartsList(), 'ke-demo');
    state.activeStepId = state.steps[0]!.children[0]!.id;
    saveEditorDraft(state, storage);
    const restored = loadEditorDraft(storage);
    expect(restored).not.toBeNull();
    expect(restored!.steps[0]!.partsList?.[0]?.qty).toBe(2);
    expect(restored!.activeStepId).toBe(state.steps[0]!.children[0]!.id);
    clearEditorDraft(storage);
  });
});

describe('KE2 — active step', () => {
  it('places into the active step, not always the last', () => {
    const state = manualToEditorState(manualWithStepPartsList(), 'ke-demo');
    const firstId = state.steps[0]!.id;
    expect(setActiveStepId(state, firstId)).toBe(true);
    state.partId = '3005';
    state.colorId = 'cyan';
    const op = placeEditorBrick(state, 2, 0, 0);
    expect(op).toBeTruthy();
    expect(op!.stepId).toBe(firstId);
  });

  it('addEditorStep creates a top-level step and makes it active', () => {
    const state = createEmptyEditorState('x', 'X');
    const first = ensureActiveStepId(state);
    const created = addEditorStep(state, '2 — suite');
    expect(state.steps).toHaveLength(2);
    expect(created.title).toBe('2 — suite');
    expect(state.activeStepId).toBe(created.id);
    expect(created.id).not.toBe(first);
    state.partId = '3005';
    state.colorId = 'gray';
    const op = placeEditorBrick(state, 0, 0, 0);
    expect(op!.stepId).toBe(created.id);
  });
});

describe('KE3 — remaining vs referenced', () => {
  it('computes remaining qty per part×color for a step', () => {
    const state = manualToEditorState(manualWithStepPartsList(), 'ke-demo');
    const step = state.steps[0]!;
    expect(placedQtyForStep(step.id, state.ops)).toEqual([{ part: '3005', color: 'gray', qty: 1 }]);
    expect(remainingForStep(step, state.ops)).toEqual([
      { part: '3005', color: 'gray', qty: 1 },
      { part: '3005', color: 'red', qty: 1 },
    ]);
  });

  it('floors remaining at 0 when placed exceeds referenced', () => {
    const state = createEmptyEditorState('x', 'X');
    const step = state.steps[0]!;
    step.partsList = [{ part: '3005', color: 'gray', qty: 1 }];
    state.activeStepId = step.id;
    state.partId = '3005';
    state.colorId = 'gray';
    placeEditorBrick(state, 0, 0, 0);
    placeEditorBrick(state, 1, 0, 0);
    expect(remainingForStep(step, state.ops)).toEqual([]);
  });
});

describe('KE4 — setSession', () => {
  it('tracks dirty assemblies and checkpoints all', async () => {
    const session = createSetSession('31105');
    const a = addAssemblyToSet(session, {
      stem: '31105-toy-store',
      title: 'Toy store',
      state: createEmptyEditorState('31105-toy-store', 'Toy store'),
    });
    const b = addAssemblyToSet(session, {
      stem: '31105-awning',
      title: 'Awning',
      state: createEmptyEditorState('31105-awning', 'Awning'),
    });
    markAssemblyDirty(session, a.stem);
    markAssemblyDirty(session, b.stem);
    expect(session.assemblies.filter((x) => x.dirty).map((x) => x.stem)).toEqual([
      '31105-toy-store',
      '31105-awning',
    ]);

    const written: string[] = [];
    const result = await checkpointSet(session, async (stem) => {
      written.push(stem);
      return true;
    });
    expect(written).toEqual(['31105-toy-store', '31105-awning']);
    expect(result.saved).toEqual(written);
    expect(session.assemblies.every((x) => !x.dirty)).toBe(true);
  });

  it('switchAssembly keeps other dirty states in memory', () => {
    const session = createSetSession('31105');
    addAssemblyToSet(session, {
      stem: '31105-a',
      title: 'A',
      state: createEmptyEditorState('31105-a', 'A'),
    });
    addAssemblyToSet(session, {
      stem: '31105-b',
      title: 'B',
      state: createEmptyEditorState('31105-b', 'B'),
    });
    markAssemblyDirty(session, '31105-a');
    expect(switchAssembly(session, '31105-b')).toBe(true);
    expect(session.activeStem).toBe('31105-b');
    expect(session.assemblies.find((x) => x.stem === '31105-a')!.dirty).toBe(true);
  });
});

describe('KE8 — get_assembly exposes step partsList', () => {
  it('includes partsList on steps', async () => {
    const state = manualToEditorState(manualWithStepPartsList(), 'ke-demo');
    const result = await applyMcpCommand(
      { type: 'get_assembly' },
      { levelId: 'brick-lab', state }
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const steps = result.steps as Array<{ partsList?: unknown }>;
    expect(steps[0]!.partsList).toEqual([
      { part: '3005', color: 'gray', qty: 2 },
      { part: '3005', color: 'red', qty: 1 },
    ]);
  });
});
