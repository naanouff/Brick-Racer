/**
 * @file prefabIndex.ts
 * @description Prefab catalogue index from prefab store (PF2 → PS3).
 */

import { getPart } from '../brickCatalog';
import {
  flattenManualOps,
  type BrickManual,
  type PrefabCategory,
} from '../manual/manualSchema';
import { rotatedFootprint, type RotDeg } from '../manual/partFootprint';
import {
  allBrickPrefabs,
  brickPrefabLabel,
  BRICK_PREFAB_IDS,
  getBrickPrefab,
} from '../prefabs/registry';

export type PrefabEntry = {
  stem: string;
  title: string;
  category: PrefabCategory;
  tags: string[];
  brickCount: number;
  /** AABB size in studs / plates: [widthX, heightY, depthZ]. */
  size: [number, number, number];
};

/** Stud AABB size of brick ops (macros ignored). */
export function assemblyBounds(manual: Pick<BrickManual, 'steps'>): [number, number, number] {
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  let any = false;
  for (const op of flattenManualOps(manual)) {
    if (op.op !== 'brick') continue;
    any = true;
    const rot = (op.rot ?? 0) as RotDeg;
    const [fx, fy, fz] = getPart(op.part)
      ? rotatedFootprint(op.part, rot)
      : ([1, 1, 1] as const);
    const [sx, py, sz] = op.at;
    minX = Math.min(minX, sx);
    minY = Math.min(minY, py);
    minZ = Math.min(minZ, sz);
    maxX = Math.max(maxX, sx + fx);
    maxY = Math.max(maxY, py + fy);
    maxZ = Math.max(maxZ, sz + fz);
  }
  if (!any) return [0, 0, 0];
  return [maxX - minX, maxY - minY, maxZ - minZ];
}

export function prefabEntryFromManual(stem: string, manual: BrickManual): PrefabEntry | null {
  if (!manual.prefab) return null;
  const brickOps = flattenManualOps(manual).filter((o) => o.op === 'brick');
  return {
    stem,
    title: manual.title?.trim() || brickPrefabLabel(stem),
    category: manual.prefab.category,
    tags: manual.prefab.tags ? [...manual.prefab.tags] : [],
    brickCount: brickOps.length,
    size: assemblyBounds(manual),
  };
}

/** Prefabs from the eager prefab store registry only (not manuals/). */
export function listPrefabs(): PrefabEntry[] {
  const out: PrefabEntry[] = [];
  for (const stem of BRICK_PREFAB_IDS) {
    const entry = prefabEntryFromManual(stem, getBrickPrefab(stem));
    if (entry) out.push(entry);
  }
  return out.sort((a, b) => a.title.localeCompare(b.title, 'fr'));
}

/** Build / merge entries from arbitrary stem→manual pairs (disk refresh). */
export function listPrefabsFromManuals(
  manuals: ReadonlyMap<string, BrickManual>
): PrefabEntry[] {
  const out: PrefabEntry[] = [];
  for (const [stem, manual] of manuals) {
    const entry = prefabEntryFromManual(stem, manual);
    if (entry) out.push(entry);
  }
  return out.sort((a, b) => a.title.localeCompare(b.title, 'fr'));
}

/** Eager store map (for tests / merge with IPC). */
export function listPrefabsFromStore(): PrefabEntry[] {
  return listPrefabsFromManuals(allBrickPrefabs());
}

export function groupPrefabsByCategory(
  entries: readonly PrefabEntry[]
): Record<PrefabCategory, PrefabEntry[]> {
  const groups = {
    plante: [],
    maison: [],
    batiment: [],
    minifigure: [],
    vehicule: [],
    decor: [],
    autre: [],
  } as Record<PrefabCategory, PrefabEntry[]>;
  for (const e of entries) {
    groups[e.category].push(e);
  }
  return groups;
}

export function filterPrefabs(
  entries: readonly PrefabEntry[],
  opts: { category?: PrefabCategory | 'all'; query?: string } = {}
): PrefabEntry[] {
  const q = (opts.query ?? '').trim().toLowerCase();
  return entries.filter((e) => {
    if (opts.category && opts.category !== 'all' && e.category !== opts.category) return false;
    if (!q) return true;
    if (e.stem.toLowerCase().includes(q)) return true;
    if (e.title.toLowerCase().includes(q)) return true;
    if (e.category.toLowerCase().includes(q)) return true;
    return e.tags.some((t) => t.toLowerCase().includes(q));
  });
}
