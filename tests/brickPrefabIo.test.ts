/**
 * @file brickPrefabIo.test.ts
 * @description PS1 — prefab store IPC helpers.
 */

import { existsSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  listBrickPrefabFiles,
  readBrickPrefabFile,
  writeBrickPrefabFile,
} from '../src/main/brickPrefabWrite';
import { validateManual } from '../src/racer/hub/brick/manual';
import {
  createEmptyEditorState,
  editorStateToManual,
  placeEditorBrick,
} from '../src/racer/levels/brickLab/editor';

const STEM = 'zz-ps-roundtrip';
const PREFABS_DIR = path.resolve(__dirname, '../src/racer/hub/brick/prefabs');
const FILE = path.join(PREFABS_DIR, `${STEM}.prefab.json`);

afterEach(() => {
  if (existsSync(FILE)) unlinkSync(FILE);
});

describe('brick prefab save / load IPC helpers (PS1)', () => {
  it('rejects bad stem and missing prefab meta', () => {
    expect(writeBrickPrefabFile('Bad Stem', { id: 'x', prefab: { category: 'decor' } }).ok).toBe(
      false
    );
    expect(readBrickPrefabFile('../escape').ok).toBe(false);
    const state = createEmptyEditorState(STEM, 'No meta');
    state.partId = '3005';
    state.colorId = 'gray';
    placeEditorBrick(state, 0, 0, 0);
    const manual = editorStateToManual(state);
    delete manual.prefab;
    expect(writeBrickPrefabFile(STEM, manual).ok).toBe(false);
  });

  it('round-trips write → list → read with prefab meta', () => {
    const state = createEmptyEditorState(STEM, 'PS roundtrip');
    state.partId = '3005';
    state.colorId = 'green';
    state.prefab = { category: 'plante', tags: ['test'] };
    expect(placeEditorBrick(state, 0, 0, 0)).toBeTruthy();
    const manual = editorStateToManual(state);
    expect(manual.prefab?.category).toBe('plante');

    const written = writeBrickPrefabFile(STEM, manual);
    expect(written.ok, written.error).toBe(true);
    expect(written.path && existsSync(written.path)).toBe(true);

    const listed = listBrickPrefabFiles();
    expect(listed.ok && listed.stems.includes(STEM)).toBe(true);

    const loaded = readBrickPrefabFile(STEM);
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const checked = validateManual(loaded.manual);
    expect(checked.ok).toBe(true);
    if (!checked.ok) return;
    expect(checked.manual.prefab?.category).toBe('plante');
  });
});
