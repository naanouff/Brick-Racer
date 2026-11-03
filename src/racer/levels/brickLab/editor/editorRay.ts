/**
 * @file editorRay.ts
 * @description Screen → stud grid from camera viewProjection (ED5).
 */

import { mat4, vec3, vec4 } from 'gl-matrix';
import type { Engine } from '@naanouff/w3dts-core';
import { P, S } from '../../../hub/brick/brickUnits';
import { rotatedFootprintOrCell, type RotDeg } from '../../../hub/brick/manual/partFootprint';
import { worldToStudMin } from './studGrid';

export type StudHit = {
  /** Proposed brick min-corner studs (snapped). */
  sx: number;
  sz: number;
  world: [number, number, number];
};

export type StudRay = {
  origin: [number, number, number];
  /** Far minus near. Not normalized. */
  dir: [number, number, number];
};

/**
 * Unproject canvas client coords to a world ray. The direction is not normalized.
 */
export function screenToStudRay(
  engine: Engine,
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number
): StudRay | null {
  const active = engine.getActiveCamera?.();
  const vp = active?.component?.viewProjectionMatrix;
  if (!vp) return null;

  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
  const ndcY = 1 - ((clientY - rect.top) / rect.height) * 2;

  const inv = mat4.create();
  if (!mat4.invert(inv, vp as mat4)) return null;

  const near = vec4.fromValues(ndcX, ndcY, 0, 1);
  const far = vec4.fromValues(ndcX, ndcY, 1, 1);
  vec4.transformMat4(near, near, inv);
  vec4.transformMat4(far, far, inv);
  if (Math.abs(near[3]) < 1e-8 || Math.abs(far[3]) < 1e-8) return null;
  const ox = near[0] / near[3];
  const oy = near[1] / near[3];
  const oz = near[2] / near[3];
  const dir: [number, number, number] = [
    far[0] / far[3] - ox,
    far[1] / far[3] - oy,
    far[2] / far[3] - oz,
  ];
  if (dir[0] === 0 && dir[1] === 0 && dir[2] === 0) return null;
  return { origin: [ox, oy, oz], dir };
}

/**
 * Unproject canvas client coords to a ray, intersect y = layerPy * P, snap to studs.
 * Footprint is centered under the hit.
 */
export function screenToStudHit(
  engine: Engine,
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
  layerPy: number,
  partId: string,
  rot: RotDeg
): StudHit | null {
  const ray = screenToStudRay(engine, canvas, clientX, clientY);
  if (!ray || Math.abs(ray.dir[1]) < 1e-8) return null;

  const planeY = layerPy * P;
  const k = (planeY - ray.origin[1]) / ray.dir[1];
  if (k < 0) return null;
  const hitX = ray.origin[0] + ray.dir[0] * k;
  const hitZ = ray.origin[2] + ray.dir[2] * k;

  const [fx, , fz] = rotatedFootprintOrCell(partId, rot);
  const { sx, sz } = worldToStudMin(hitX, hitZ, fx, fz);

  return {
    sx,
    sz,
    world: [(sx + fx * 0.5) * S, planeY + 0.05, (sz + fz * 0.5) * S],
  };
}
