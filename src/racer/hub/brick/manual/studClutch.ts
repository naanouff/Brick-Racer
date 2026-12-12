/**
 * @file studClutch.ts
 * @description Top-stud count under a footprint (BRICK-GS4). Does not reject placement.
 */

import { getPart } from '../catalog';
import type { BrickPartCategory, PartGeometry } from '../catalog/types';
import {
  isVacantFootprintCell,
  rotatedFootprintOrCell,
  type RotDeg,
} from './partFootprint';

export const LOOSE_GHOST_COLOR = 'terracotta';
export const LOOSE_GHOST_STATUS = 'posé sans tenon';

type ClutchPart = {
  category: BrickPartCategory;
  geometry?: PartGeometry;
};

type ClutchOp = {
  part: string;
  at: readonly [number, number, number];
  rot?: number;
};

/** `true` studs on top, `false` in-model without studs (tile), `null` out of model. */
export function hasTopStudsDef(part: ClutchPart): boolean | null {
  const geometry = part.geometry;
  if (geometry) {
    if (geometry.stud === 'none') return false;
    if (
      (geometry.stud === 'solid' || geometry.stud === 'hollow') &&
      geometry.kind === 'box'
    ) {
      return true;
    }
    return null;
  }
  if (part.category === 'brick' || part.category === 'plate') return true;
  if (part.category === 'tile') return false;
  return null;
}

export function hasTopStuds(partId: string): boolean | null {
  const part = getPart(partId);
  if (!part) return null;
  return hasTopStudsDef(part);
}

/**
 * Studs of other parts whose top is exactly `py` and which lie under this footprint.
 * `0` on the ground. `null` when the placed part is outside the box model.
 */
export function clutchCount(
  ops: readonly ClutchOp[],
  partId: string,
  sx: number,
  py: number,
  sz: number,
  rot: RotDeg = 0
): number | null {
  if (py === 0) return 0;
  if (hasTopStuds(partId) === null) return null;
  const [fx, , fz] = rotatedFootprintOrCell(partId, rot);
  let count = 0;
  for (let x = 0; x < fx; x++) {
    for (let z = 0; z < fz; z++) {
      if (isVacantFootprintCell(partId, rot, x, z)) continue;
      const wx = sx + x;
      const wz = sz + z;
      const held = ops.some((op) => supportStudAt(op, wx, wz, py));
      if (held) count++;
    }
  }
  return count;
}

function supportStudAt(op: ClutchOp, wx: number, wz: number, py: number): boolean {
  const orot = (op.rot ?? 0) as RotDeg;
  const [fx, fy, fz] = rotatedFootprintOrCell(op.part, orot);
  if (op.at[1] + fy !== py) return false;
  const lx = wx - op.at[0];
  const lz = wz - op.at[2];
  if (lx < 0 || lz < 0 || lx >= fx || lz >= fz) return false;
  if (isVacantFootprintCell(op.part, orot, lx, lz)) return false;
  return hasTopStuds(op.part) === true;
}

/** Collision red wins. Loose amber only when the part is in the model and `py > 0`. */
export function brushGhostLook(opts: {
  collides: boolean;
  clutch: number | null;
  py: number;
  partColor: string;
}): { color: string; loose: boolean } {
  if (opts.collides) return { color: 'red', loose: false };
  if (opts.clutch === 0 && opts.py > 0) return { color: LOOSE_GHOST_COLOR, loose: true };
  return { color: opts.partColor, loose: false };
}
