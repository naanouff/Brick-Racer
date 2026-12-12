/**
 * @file registry.ts
 * @description Prefab store registry — eager glob prefabs/*.prefab.json (PS2).
 */

import type { BrickManual } from '../manual/manualSchema';

const modules = import.meta.glob('./*.prefab.json', { eager: true }) as Record<
  string,
  { default: BrickManual } | BrickManual
>;

function unwrap(mod: { default: BrickManual } | BrickManual): BrickManual {
  return (mod as { default?: BrickManual }).default ?? (mod as BrickManual);
}

function stemFromPath(path: string): string {
  const base = path.split('/').pop() ?? path;
  return base.replace(/\.prefab\.json$/i, '');
}

const byId = new Map<string, BrickManual>();
for (const [path, mod] of Object.entries(modules)) {
  const manual = unwrap(mod);
  const stem = stemFromPath(path);
  byId.set(stem, manual);
}

export type BrickPrefabId = string;

export const BRICK_PREFAB_IDS: readonly BrickPrefabId[] = Object.freeze(
  [...byId.keys()].sort((a, b) => a.localeCompare(b))
);

export function isBrickPrefabId(v: string | null | undefined): v is BrickPrefabId {
  return v != null && byId.has(v);
}

export function getBrickPrefab(id: BrickPrefabId): BrickManual {
  const m = byId.get(id);
  if (!m) throw new Error(`Unknown brick prefab '${id}'`);
  return m;
}

export function brickPrefabLabel(id: BrickPrefabId): string {
  const m = byId.get(id);
  if (m?.title) return m.title;
  return id;
}

/** All prefab manuals for index / IPC merge (stem → manual). */
export function allBrickPrefabs(): ReadonlyMap<string, BrickManual> {
  return byId;
}
