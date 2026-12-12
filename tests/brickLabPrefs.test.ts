/**
 * @file brickLabPrefs.test.ts
 * @description PP1 — brick-lab prefs (prefab storage directory).
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  defaultPrefabDir,
  loadBrickLabPrefs,
  resolvePrefabDir,
  saveBrickLabPrefs,
} from '../src/main/brickLabPrefs';

const temps: string[] = [];

afterEach(() => {
  for (const d of temps.splice(0)) {
    rmSync(d, { recursive: true, force: true });
  }
});

describe('brickLabPrefs (PP1)', () => {
  it('defaultPrefabDir points at repo hub/brick/prefabs', () => {
    const dir = defaultPrefabDir();
    expect(path.isAbsolute(dir)).toBe(true);
    expect(dir.replace(/\\/g, '/')).toMatch(/hub\/brick\/prefabs$/);
  });

  it('resolvePrefabDir uses default when null / empty / relative', () => {
    const def = path.resolve('/tmp/default-prefabs');
    expect(resolvePrefabDir({ prefabDir: null }, def)).toBe(def);
    expect(resolvePrefabDir({ prefabDir: '' }, def)).toBe(def);
    expect(resolvePrefabDir({ prefabDir: '   ' }, def)).toBe(def);
    expect(resolvePrefabDir({ prefabDir: 'relative/path' }, def)).toBe(def);
    expect(resolvePrefabDir(null, def)).toBe(def);
    expect(resolvePrefabDir(undefined, def)).toBe(def);
  });

  it('resolvePrefabDir keeps absolute override', () => {
    const def = path.resolve('/tmp/default-prefabs');
    const custom = path.resolve('/tmp/custom-prefabs');
    expect(resolvePrefabDir({ prefabDir: custom }, def)).toBe(path.normalize(custom));
  });

  it('load / save round-trip and missing file → null', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'br-pp-prefs-'));
    temps.push(dir);
    const file = path.join(dir, 'brick-lab-prefs.json');

    expect(loadBrickLabPrefs(file)).toEqual({ prefabDir: null });

    saveBrickLabPrefs(file, { prefabDir: path.resolve('/tmp/my-prefabs') });
    const raw = JSON.parse(readFileSync(file, 'utf8')) as { prefabDir: string };
    expect(path.isAbsolute(raw.prefabDir)).toBe(true);
    expect(loadBrickLabPrefs(file).prefabDir).toBe(path.resolve('/tmp/my-prefabs'));

    saveBrickLabPrefs(file, { prefabDir: null });
    expect(loadBrickLabPrefs(file)).toEqual({ prefabDir: null });

    writeFileSync(file, '{not json', 'utf8');
    expect(loadBrickLabPrefs(file)).toEqual({ prefabDir: null });
  });
});
