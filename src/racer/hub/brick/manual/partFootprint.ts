/**
 * @file partFootprint.ts
 * @description Stud×plate occupancy from BC1 catalog (manual assemble / shell bake).
 */

import type { BrickPartId } from '../brickCatalog';
import { partFootprintFromCatalog } from '../catalog';
import { B, P, S } from '../brickUnits';

export type RotDeg = 0 | 90 | 180 | 270;

/** Footprint in studs (X) × plates (Y) × studs (Z) at rot 0. */
export function partFootprintPlates(partId: BrickPartId): [number, number, number] {
  const [sx, py, sz] = partFootprintFromCatalog(partId);
  return [sx, py, sz];
}

/** Apply yaw: swap X/Z for 90/270. */
export function rotatedFootprint(
  partId: BrickPartId,
  rot: RotDeg = 0
): [number, number, number] {
  const [sx, py, sz] = partFootprintPlates(partId);
  if (rot === 90 || rot === 270) return [sz, py, sx];
  return [sx, py, sz];
}

/**
 * Same as {@link rotatedFootprint}, or a 1×1×1 cell when the id is not in the catalog.
 * The editor uses this so one unknown part cannot hide the brush or wipe the view.
 */
export function rotatedFootprintOrCell(
  partId: string,
  rot: RotDeg = 0
): [number, number, number] {
  try {
    return rotatedFootprint(partId as BrickPartId, rot);
  } catch {
    return [1, 1, 1];
  }
}

/**
 * 27263 is a 2×2 tile with one corner missing.
 * At rot 0 the hole is the AABB min (game −X, −Z). The mesh yaw is clockwise
 * from above, so rot 90 puts the hole at max X and rot 270 at max Z.
 */
export function isVacantFootprintCell(partId: string, rot: RotDeg, x: number, z: number): boolean {
  if (partId !== '27263') return false;
  const [fx, , fz] = rotatedFootprint(partId, rot);
  if (rot === 0) return x === 0 && z === 0;
  if (rot === 90) return x === fx - 1 && z === 0;
  if (rot === 180) return x === fx - 1 && z === fz - 1;
  return x === 0 && z === fz - 1;
}

export function isRotDeg(v: unknown): v is RotDeg {
  return v === 0 || v === 90 || v === 180 || v === 270;
}

export function rotToYawRad(rot: RotDeg = 0): number {
  return (rot * Math.PI) / 180;
}

/** World-space center (m) from integer grid min corner. */
export function gridMinToWorldCenter(
  origin: readonly [number, number, number],
  sx: number,
  py: number,
  sz: number,
  partId: BrickPartId,
  rot: RotDeg = 0
): [number, number, number] {
  const [fx, fy, fz] = rotatedFootprintOrCell(partId, rot);
  return [
    origin[0] + (sx + fx * 0.5) * S,
    origin[1] + (py + fy * 0.5) * P,
    origin[2] + (sz + fz * 0.5) * S,
  ];
}

/** Half extents of envelope in studs / plates (from size meters). */
export function envelopeHalfCells(sizeM: readonly [number, number, number]): {
  halfStudX: number;
  halfStudZ: number;
  maxPlateY: number;
} {
  // ceil so Ø 3 m (≈4.55 S) admits an outer ring at radius 4 studs.
  return {
    halfStudX: Math.ceil(sizeM[0] / (2 * S) - 1e-9),
    halfStudZ: Math.ceil(sizeM[2] / (2 * S) - 1e-9),
    maxPlateY: Math.floor(sizeM[1] / P + 1e-6),
  };
}

export function cellKey(sx: number, py: number, sz: number): string {
  return `${sx},${py},${sz}`;
}

export { B, P, S };
