/**
 * @file brickLabPrefs.ts
 * @description Brick-lab prefs persisted in userData (PP1) — prefab storage directory.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export type BrickLabPrefs = {
  /** Absolute override for prefab store; null = repo default. */
  prefabDir: string | null;
};

/** Repo default store (same resolution as historical brickPrefabWrite). */
export function defaultPrefabDir(fromDir = __dirname): string {
  return path.resolve(fromDir, '../../src/racer/hub/brick/prefabs');
}

/**
 * Resolve the active prefab directory.
 * Relative / empty / missing → default. Absolute → normalized override.
 */
export function resolvePrefabDir(
  prefs: BrickLabPrefs | null | undefined,
  defaultDir: string = defaultPrefabDir()
): string {
  const raw = prefs?.prefabDir;
  if (typeof raw !== 'string') return defaultDir;
  const trimmed = raw.trim();
  if (!trimmed || !path.isAbsolute(trimmed)) return defaultDir;
  return path.normalize(trimmed);
}

export function loadBrickLabPrefs(filePath: string): BrickLabPrefs {
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as Partial<BrickLabPrefs>;
    if (parsed.prefabDir === null || parsed.prefabDir === undefined) {
      return { prefabDir: null };
    }
    if (typeof parsed.prefabDir === 'string') {
      return { prefabDir: parsed.prefabDir };
    }
    return { prefabDir: null };
  } catch {
    return { prefabDir: null };
  }
}

export function saveBrickLabPrefs(filePath: string, prefs: BrickLabPrefs): void {
  writeFileSync(filePath, `${JSON.stringify(prefs, null, 2)}\n`, 'utf8');
}
