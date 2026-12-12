/**
 * @file brickPrefabWrite.ts
 * @description Dev IPC: list / read / write brick-lab prefabs under prefabs/ (PS1 + PP2).
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { defaultPrefabDir } from './brickLabPrefs';
import type {
  ManualListResult,
  ManualReadResult,
  ManualWriteResult,
} from './brickManualWrite';

const STEM_RE = /^[a-z0-9-]+$/;

/** Absolute override set from prefs; null = repo default. */
let prefabDirOverride: string | null = null;

export function setPrefabDirOverride(dir: string | null): void {
  prefabDirOverride =
    typeof dir === 'string' && dir.trim() && path.isAbsolute(dir.trim())
      ? path.normalize(dir.trim())
      : null;
}

export function getPrefabDir(): string {
  return prefabDirOverride ?? defaultPrefabDir();
}

function prefabsDir(): string {
  return getPrefabDir();
}

export function listBrickPrefabFiles(): ManualListResult {
  try {
    const dir = prefabsDir();
    if (!existsSync(dir)) return { ok: true, stems: [] };
    const stems = readdirSync(dir)
      .filter((f) => f.endsWith('.prefab.json'))
      .map((f) => f.replace(/\.prefab\.json$/i, ''))
      .filter((s) => STEM_RE.test(s))
      .sort((a, b) => a.localeCompare(b));
    return { ok: true, stems };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function readBrickPrefabFile(stem: unknown): ManualReadResult {
  const s = String(stem ?? '').trim();
  if (!STEM_RE.test(s)) return { ok: false, error: 'stem must match [a-z0-9-]+' };
  try {
    const filePath = path.join(prefabsDir(), `${s}.prefab.json`);
    if (!existsSync(filePath)) return { ok: false, error: `introuvable: ${s}.prefab.json` };
    const manual = JSON.parse(readFileSync(filePath, 'utf8')) as unknown;
    if (!manual || typeof manual !== 'object') return { ok: false, error: 'json object required' };
    return { ok: true, stem: s, manual, path: filePath };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function writeBrickPrefabFile(stem: unknown, json: unknown): ManualWriteResult {
  const s = String(stem ?? '').trim();
  if (!STEM_RE.test(s)) return { ok: false, error: 'stem must match [a-z0-9-]+' };
  if (!json || typeof json !== 'object') return { ok: false, error: 'json object required' };
  const meta = (json as { prefab?: unknown }).prefab;
  if (!meta || typeof meta !== 'object') {
    return { ok: false, error: 'prefab meta required in store' };
  }
  try {
    const dir = prefabsDir();
    mkdirSync(dir, { recursive: true });
    const filePath = path.join(dir, `${s}.prefab.json`);
    writeFileSync(filePath, `${JSON.stringify(json, null, 2)}\n`, 'utf8');
    return { ok: true, path: filePath };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
