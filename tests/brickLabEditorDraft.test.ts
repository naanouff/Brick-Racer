/**
 * @file brickLabEditorDraft.test.ts
 * @description Persist brick-lab editor across remount / HMR after save (ED4).
 */

import { afterEach, describe, expect, it } from 'vitest';
import {
  clearEditorDraft,
  loadEditorDraft,
  saveEditorDraft,
} from '../src/racer/levels/brickLab/editor/editorDraft';
import {
  createEmptyEditorState,
  placeEditorBrick,
} from '../src/racer/levels/brickLab/editor/editorState';
import { applyMcpCommand } from '../src/racer/levels/brickLab/editor/mcpCommands';
import {
  getEditingManualStem,
  isEditingManualStem,
  setEditingManualStem,
} from '../src/racer/hub/brick/manuals/registry';

const memory = new Map<string, string>();

afterEach(() => {
  memory.clear();
  setEditingManualStem(null);
  clearEditorDraft({
    getItem: (k) => memory.get(k) ?? null,
    setItem: (k, v) => {
      memory.set(k, v);
    },
    removeItem: (k) => {
      memory.delete(k);
    },
  });
});

describe('brick-lab editor draft', () => {
  it('round-trips stem + ops through saveEditorDraft / loadEditorDraft', () => {
    const storage = {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => {
        memory.set(k, v);
      },
      removeItem: (k: string) => {
        memory.delete(k);
      },
    };
    const state = createEmptyEditorState('10359-base-fountain', 'Draft');
    state.partId = '3005';
    state.colorId = 'white';
    expect(placeEditorBrick(state, 0, 0, 0)).toBeTruthy();
    expect(placeEditorBrick(state, 1, 0, 0)).toBeTruthy();
    saveEditorDraft(state, storage);

    const restored = loadEditorDraft(storage);
    expect(restored).not.toBeNull();
    expect(restored!.stem).toBe('10359-base-fountain');
    expect(restored!.title).toBe('Draft');
    expect(restored!.ops).toHaveLength(2);
    expect(restored!.ops.map((o) => o.at)).toEqual([
      [0, 0, 0],
      [1, 0, 0],
    ]);
  });

  it('clearEditorDraft drops the stored session', () => {
    const storage = {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => {
        memory.set(k, v);
      },
      removeItem: (k: string) => {
        memory.delete(k);
      },
    };
    const state = createEmptyEditorState('keep-me', 'Keep');
    placeEditorBrick(state, 0, 0, 0);
    saveEditorDraft(state, storage);
    clearEditorDraft(storage);
    expect(loadEditorDraft(storage)).toBeNull();
  });

  it('tracks editing manual stem so registry can skip respawn (ED4)', () => {
    expect(getEditingManualStem()).toBeNull();
    setEditingManualStem('10359-base-fountain');
    expect(getEditingManualStem()).toBe('10359-base-fountain');
    expect(isEditingManualStem('10359-base-fountain')).toBe(true);
    expect(isEditingManualStem('fountain')).toBe(false);
    setEditingManualStem('untitled');
    expect(getEditingManualStem()).toBeNull();
  });

  it('MCP save keeps ops in the live editor state (does not clear)', async () => {
    const state = createEmptyEditorState('save-keep', 'Keep on save');
    state.partId = '3005';
    state.colorId = 'gray';
    placeEditorBrick(state, 0, 0, 0);
    placeEditorBrick(state, 2, 0, 0);
    const before = state.ops.length;

    const result = await applyMcpCommand(
      { type: 'save', stem: 'save-keep' },
      {
        levelId: 'brick-lab',
        state,
        writeManual: async () => ({ ok: true, path: '/tmp/save-keep.manual.json' }),
      }
    );
    expect(result.ok).toBe(true);
    expect(state.ops).toHaveLength(before);
    expect(state.stem).toBe('save-keep');
  });
});
