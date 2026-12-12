/**
 * @file registry.ts
 * @description Brick manuals + prefab store for brick-lab hot-swap (eager glob — DC1a / PS2).
 *
 * ED4: while the editor is saving/editing a stem, callers should prefer the live
 * editor manual over `getBrickManual(stem)` so a disk write cannot respawn over WIP.
 * Vite also ignores manuals / prefabs JSON watches (see electron.vite.config.ts).
 *
 * Prefabs live in `../prefabs/*.prefab.json` but remain resolvable via `getBrickManual`
 * so landmark / shell stems (fountain, garage, …) keep working after the PS move.
 */

import type { BrickManual } from '../manual/manualSchema';
import {
  BRICK_PREFAB_IDS,
  getBrickPrefab,
  isBrickPrefabId,
} from '../prefabs/registry';

const modules = import.meta.glob('./*.manual.json', { eager: true }) as Record<
  string,
  { default: BrickManual } | BrickManual
>;

function unwrap(mod: { default: BrickManual } | BrickManual): BrickManual {
  return (mod as { default?: BrickManual }).default ?? (mod as BrickManual);
}

function stemFromPath(path: string): string {
  const base = path.split('/').pop() ?? path;
  return base.replace(/\.manual\.json$/i, '');
}

const byId = new Map<string, BrickManual>();
for (const [path, mod] of Object.entries(modules)) {
  const manual = unwrap(mod);
  const stem = stemFromPath(path);
  byId.set(stem, manual);
}

// Prefab store stems are also addressable as assemblies (shell / place_assembly).
for (const stem of BRICK_PREFAB_IDS) {
  if (!byId.has(stem)) {
    byId.set(stem, getBrickPrefab(stem));
  }
}

/** Stem currently open in the brick-lab editor (null = none). */
let editingManualStem: string | null = null;

export function setEditingManualStem(stem: string | null): void {
  editingManualStem = stem && stem !== 'untitled' ? stem : null;
}

export function getEditingManualStem(): string | null {
  return editingManualStem;
}

/** True when `id` is the stem being edited — skip registry-driven respawn. */
export function isEditingManualStem(id: string | null | undefined): boolean {
  return id != null && editingManualStem != null && id === editingManualStem;
}

export type BrickManualId = string;

export const BRICK_MANUAL_IDS: readonly BrickManualId[] = Object.freeze(
  [...byId.keys()].sort((a, b) => a.localeCompare(b))
);

export function isBrickManualId(v: string | null | undefined): v is BrickManualId {
  return v != null && byId.has(v);
}

export function getBrickManual(id: BrickManualId): BrickManual {
  const m = byId.get(id);
  if (!m) throw new Error(`Unknown brick manual '${id}'`);
  return m;
}

export function brickManualLabel(id: BrickManualId): string {
  const m = byId.get(id);
  if (m?.title) return m.title;
  return id;
}

/** Optional overlay image URL (public/) keyed by manual stem. */
const OVERLAY_BY_ID: Readonly<Record<string, string>> = {
  fountain: '/brick-refs/fountain-ortho.png',
  pad: '/brick-refs/pad-ortho.png',
  gate: '/brick-refs/gate-ortho.png',
  tower: '/brick-refs/tower-ortho.png',
  billboard: '/brick-refs/billboard-ortho.png',
  garage: '/brick-refs/garage-ortho.png',
  vinyle: '/brick-refs/vinyle-ortho.png',
  mairie: '/brick-refs/mairie-ortho.png',
};

export function brickManualOverlayUrl(id: BrickManualId): string | null {
  return OVERLAY_BY_ID[id] ?? null;
}

export { isBrickPrefabId };
