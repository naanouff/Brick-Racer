/**
 * @file brickPrefabIo.test.ts
 * @description PS1 — prefab store IPC helpers (+ PP2 dir override).
 */

import { existsSync, mkdtempSync, readFileSync, rmSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  getPrefabDir,
  listBrickPrefabFiles,
  readBrickPrefabFile,
  setPrefabDirOverride,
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
const temps: string[] = [];

afterEach(() => {
  setPrefabDirOverride(null);
  if (existsSync(FILE)) unlinkSync(FILE);
  for (const d of temps.splice(0)) {
    rmSync(d, { recursive: true, force: true });
  }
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

  it('writes into an overridden prefab directory (PP2)', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'br-pp-prefabs-'));
    temps.push(dir);
    setPrefabDirOverride(dir);
    expect(getPrefabDir()).toBe(path.normalize(dir));

    const state = createEmptyEditorState(STEM, 'Custom dir');
    state.partId = '3005';
    state.colorId = 'gray';
    state.prefab = { category: 'autre' };
    placeEditorBrick(state, 0, 0, 0);
    const manual = editorStateToManual(state);

    const written = writeBrickPrefabFile(STEM, manual);
    expect(written.ok, written.error).toBe(true);
    expect(written.path).toBe(path.join(dir, `${STEM}.prefab.json`));
    expect(existsSync(written.path!)).toBe(true);
    expect(JSON.parse(readFileSync(written.path!, 'utf8')).prefab.category).toBe('autre');

    const listed = listBrickPrefabFiles();
    expect(listed.ok && listed.stems.includes(STEM)).toBe(true);
  });
});

describe('brick-lab prefs IPC contract (PP2)', () => {
  it('exposes get/set/browse channels in main + preload', () => {
    const main = readFileSync(path.resolve(__dirname, '../src/main/index.ts'), 'utf8');
    const preload = readFileSync(path.resolve(__dirname, '../src/preload/index.ts'), 'utf8');
    const types = readFileSync(path.resolve(__dirname, '../src/renderer/brickRacer.d.ts'), 'utf8');
    expect(main).toContain("ipcMain.handle('brick-lab-prefs-get'");
    expect(main).toContain("ipcMain.handle('brick-lab-prefs-set-prefab-dir'");
    expect(main).toContain("ipcMain.handle('brick-lab-prefs-browse-prefab-dir'");
    expect(main).toContain('showOpenDialog');
    expect(preload).toContain('getBrickLabPrefs');
    expect(preload).toContain('setBrickPrefabDir');
    expect(preload).toContain('browseBrickPrefabDir');
    expect(types).toContain('getBrickLabPrefs');
    expect(types).toContain('setBrickPrefabDir');
    expect(types).toContain('browseBrickPrefabDir');
  });
});
