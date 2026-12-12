/**
 * @file studGrid.ts
 * @description Stud lattice for brick-lab snap and the local 3D guide (BRICK-GS). No WebGPU.
 */

import { P, S } from '../../../hub/brick/brickUnits';
import { getPart } from '../../../hub/brick/catalog';
import { rotatedFootprintOrCell, type RotDeg } from '../../../hub/brick/manual/partFootprint';
import { stackHeightUnder, type EditorBrickOp } from './editorState';

/** Lift above each plate plane so the ground grid clears the floor mesh. */
export const STUD_GRID_Y_EPSILON = 0.012;
/** Studs of empty space kept around the placed footprints. */
export const STUD_GRID_MARGIN_STUDS = 2;
/** Plates of empty space kept under and over the placed footprints. */
export const STUD_GRID_MARGIN_PLATES = 3;
/** Studs and plates of lattice kept around the brush footprint. */
export const STUD_GRID_BRUSH_CELLS = 3;

/** Leftover floor-plane entity name. The view hides it; new levels do not spawn it. */
export const STUD_GRID_ENTITY_NAME = 'BL_StudGrid';

/**
 * Unpremultiplied gray. The line pass replaces the pixel, so the visible
 * stroke is this color scaled by the per-vertex alpha.
 */
export const STUD_GRID_LINE_RGB: readonly [number, number, number] = [0.8, 0.82, 0.86];
/** Opacity on the brush footprint. The line pass blends this. */
export const STUD_GRID_ALPHA_NEAR = 0.62;
/** Opacity at the outer cells. Still a fade, readable across the floor. */
export const STUD_GRID_ALPHA_FAR = 0.14;

export type StudMin = { sx: number; sz: number };

/** Inclusive stud / plate bounds of the visible lattice. */
export type StudGridVolume = {
  minSx: number;
  maxSx: number;
  minSz: number;
  maxSz: number;
  minPy: number;
  maxPy: number;
};

/**
 * Half-size of the lab floor in studs. The slab is 24 m across (±12 m).
 * The level-0 grid fills that floor instead of a patch clipped to the bricks.
 */
export const STUD_GRID_FLOOR_HALF = Math.floor(12 / S);

/** Flat stud grid covering the lab ground. */
export function studGridFloorVolume(): StudGridVolume {
  const half = STUD_GRID_FLOOR_HALF;
  return {
    minSx: -half,
    maxSx: half,
    minSz: -half,
    maxSz: half,
    minPy: 0,
    maxPy: 0,
  };
}

/** Cage shown before the first brick, so the snap still has a guide. */
export const STUD_GRID_SEED: StudGridVolume = {
  minSx: -4,
  maxSx: 4,
  minSz: -4,
  maxSz: 4,
  minPy: 0,
  maxPy: 3,
};

export type StudGridSegment = {
  axis: 'x' | 'y' | 'z';
  a: readonly [number, number, number];
  b: readonly [number, number, number];
};

/** Horizontal snap plane. The line epsilon is not included. */
export function snapPlaneY(py: number): number {
  return py * P;
}

function lineY(py: number): number {
  return snapPlaneY(py) + STUD_GRID_Y_EPSILON;
}

/**
 * Lattice around bricks already placed.
 * A raised part keeps the cage near it: the floor is not filled in underneath.
 */
export function studGridVolume(
  ops: readonly { part: string; at: readonly [number, number, number]; rot?: RotDeg }[]
): StudGridVolume {
  if (ops.length === 0) return { ...STUD_GRID_SEED };
  let minSx = Infinity;
  let minSz = Infinity;
  let minPy = Infinity;
  let maxSx = -Infinity;
  let maxSz = -Infinity;
  let maxPy = -Infinity;
  for (const op of ops) {
    const [fx, fy, fz] = rotatedFootprintOrCell(op.part, op.rot ?? 0);
    minSx = Math.min(minSx, op.at[0]);
    minSz = Math.min(minSz, op.at[2]);
    minPy = Math.min(minPy, op.at[1]);
    maxSx = Math.max(maxSx, op.at[0] + fx);
    maxSz = Math.max(maxSz, op.at[2] + fz);
    maxPy = Math.max(maxPy, op.at[1] + fy);
  }
  return {
    minSx: minSx - STUD_GRID_MARGIN_STUDS,
    maxSx: maxSx + STUD_GRID_MARGIN_STUDS,
    minSz: minSz - STUD_GRID_MARGIN_STUDS,
    maxSz: maxSz + STUD_GRID_MARGIN_STUDS,
    minPy: Math.max(0, minPy - STUD_GRID_MARGIN_PLATES),
    maxPy: maxPy + STUD_GRID_MARGIN_PLATES,
  };
}

/** Footprint the brush is about to drop, in studs and plates. */
export type StudGridBrush = {
  sx: number;
  py: number;
  sz: number;
  fx: number;
  fy: number;
  fz: number;
};

export function studGridBrushFromPart(
  partId: string,
  sx: number,
  py: number,
  sz: number,
  rot: RotDeg = 0
): StudGridBrush {
  if (!getPart(partId)) return { sx, py, sz, fx: 1, fy: 1, fz: 1 };
  const [fx, fy, fz] = rotatedFootprintOrCell(partId, rot);
  return { sx, py, sz, fx, fy, fz };
}

/** Inclusive window: the brush footprint plus `cells` on every side. */
export function studGridBrushWindow(
  brush: StudGridBrush,
  cells = STUD_GRID_BRUSH_CELLS
): StudGridVolume {
  return {
    minSx: brush.sx - cells,
    maxSx: brush.sx + brush.fx + cells,
    minSz: brush.sz - cells,
    maxSz: brush.sz + brush.fz + cells,
    minPy: Math.max(0, brush.py - cells),
    maxPy: brush.py + brush.fy + cells,
  };
}

/** Intersection. Null when the brush is away from every placed brick. */
export function clipStudGridVolume(
  volume: StudGridVolume,
  mask: StudGridVolume
): StudGridVolume | null {
  const next: StudGridVolume = {
    minSx: Math.max(volume.minSx, mask.minSx),
    maxSx: Math.min(volume.maxSx, mask.maxSx),
    minSz: Math.max(volume.minSz, mask.minSz),
    maxSz: Math.min(volume.maxSz, mask.maxSz),
    minPy: Math.max(volume.minPy, mask.minPy),
    maxPy: Math.min(volume.maxPy, mask.maxPy),
  };
  if (next.minSx > next.maxSx || next.minSz > next.maxSz || next.minPy > next.maxPy) return null;
  return next;
}

/**
 * Lattice near placed bricks, limited to the cells around the brush.
 * On the ground the grid covers the whole floor slab.
 * No brush, or a raised brush far from the build: nothing to draw.
 */
export function studGridMaskedVolume(
  ops: readonly { part: string; at: readonly [number, number, number]; rot?: RotDeg }[],
  brush: StudGridBrush | null
): StudGridVolume | null {
  if (!brush) return null;
  if (brush.py === 0) return studGridFloorVolume();
  return clipStudGridVolume(studGridVolume(ops), studGridBrushWindow(brush));
}

function axisDistance(p: number, min: number, max: number): number {
  if (p < min) return min - p;
  if (p > max) return p - max;
  return 0;
}

/** Chebyshev distance in studs / plates from the brush footprint. */
export function studGridBrushDistance(
  sx: number,
  py: number,
  sz: number,
  brush: StudGridBrush
): number {
  return Math.max(
    axisDistance(sx, brush.sx, brush.sx + brush.fx),
    axisDistance(py, brush.py, brush.py + brush.fy),
    axisDistance(sz, brush.sz, brush.sz + brush.fz)
  );
}

/** Smooth falloff: full near the brush, almost gone at `cells`. */
export function studGridLineAlpha(distanceCells: number, cells = STUD_GRID_BRUSH_CELLS): number {
  const t = Math.min(1, Math.max(0, distanceCells / Math.max(1, cells)));
  const s = t * t * (3 - 2 * t);
  return STUD_GRID_ALPHA_NEAR + (STUD_GRID_ALPHA_FAR - STUD_GRID_ALPHA_NEAR) * s;
}

function splitUnitSegment(seg: StudGridSegment): StudGridSegment[] {
  const parts: StudGridSegment[] = [];
  const step = (from: number, to: number, axis: 'x' | 'y' | 'z'): void => {
    const dir = to >= from ? 1 : -1;
    for (let i = from; i !== to; i += dir) {
      const n = i + dir;
      const a: [number, number, number] = [seg.a[0], seg.a[1], seg.a[2]];
      const b: [number, number, number] = [seg.b[0], seg.b[1], seg.b[2]];
      if (axis === 'x') {
        a[0] = i * S;
        b[0] = n * S;
      } else if (axis === 'z') {
        a[2] = i * S;
        b[2] = n * S;
      } else {
        a[1] = i * P + STUD_GRID_Y_EPSILON;
        b[1] = n * P + STUD_GRID_Y_EPSILON;
      }
      parts.push({ axis, a, b });
    }
  };
  if (seg.axis === 'x') step(Math.round(seg.a[0] / S), Math.round(seg.b[0] / S), 'x');
  else if (seg.axis === 'z') step(Math.round(seg.a[2] / S), Math.round(seg.b[2] / S), 'z');
  else {
    step(
      Math.round((seg.a[1] - STUD_GRID_Y_EPSILON) / P),
      Math.round((seg.b[1] - STUD_GRID_Y_EPSILON) / P),
      'y'
    );
  }
  return parts;
}

/** World-space edges of the lattice. Inclusive integer boundaries, three axes. */
export function studGridSegments(volume: StudGridVolume): StudGridSegment[] {
  const segs: StudGridSegment[] = [];
  const y0 = lineY(volume.minPy);
  const y1 = lineY(volume.maxPy);
  if (volume.maxPy !== volume.minPy) {
    for (let x = volume.minSx; x <= volume.maxSx; x++) {
      const xw = x * S;
      for (let z = volume.minSz; z <= volume.maxSz; z++) {
        const zw = z * S;
        segs.push({ axis: 'y', a: [xw, y0, zw], b: [xw, y1, zw] });
      }
    }
  }
  for (let y = volume.minPy; y <= volume.maxPy; y++) {
    const yw = lineY(y);
    for (let z = volume.minSz; z <= volume.maxSz; z++) {
      const zw = z * S;
      segs.push({
        axis: 'x',
        a: [volume.minSx * S, yw, zw],
        b: [volume.maxSx * S, yw, zw],
      });
    }
    for (let x = volume.minSx; x <= volume.maxSx; x++) {
      const xw = x * S;
      segs.push({
        axis: 'z',
        a: [xw, yw, volume.minSz * S],
        b: [xw, yw, volume.maxSz * S],
      });
    }
  }
  return segs;
}

function writeGridVertex(
  out: Float32Array,
  offset: number,
  x: number,
  y: number,
  z: number,
  brush: StudGridBrush | null
): number {
  const dist = brush
    ? studGridBrushDistance(x / S, (y - STUD_GRID_Y_EPSILON) / P, z / S, brush)
    : STUD_GRID_BRUSH_CELLS;
  const alpha = studGridLineAlpha(dist);
  const [r, g, b] = STUD_GRID_LINE_RGB;
  out[offset++] = x;
  out[offset++] = y;
  out[offset++] = z;
  out[offset++] = r;
  out[offset++] = g;
  out[offset++] = b;
  out[offset++] = alpha;
  return offset;
}

/** True for the floor sheet: one plane, no per-stud fade. */
export function studGridIsFlat(volume: StudGridVolume): boolean {
  return volume.minPy === volume.maxPy;
}

/**
 * Cache key for the line buffer. A flat floor ignores the brush so hover
 * does not allocate a new GPU buffer every move.
 */
export function studGridOverlayKey(volume: StudGridVolume, brush: StudGridBrush | null): string {
  const aim =
    !studGridIsFlat(volume) && brush
      ? `${brush.sx},${brush.py},${brush.sz},${brush.fx},${brush.fy},${brush.fz}`
      : '';
  return `${volume.minSx},${volume.maxSx},${volume.minSz},${volume.maxSz},${volume.minPy},${volume.maxPy}|${aim}`;
}

/**
 * Interleaved xyz + rgba, 7 floats per vertex, two vertices per segment.
 * A raised brush splits each cell so the alpha can fall off.
 * The floor sheet stays as long lines with one alpha, reused while hovering.
 * RGB stays the line color; the pass blends with the alpha.
 */
export function studGridLineVertices(
  volume: StudGridVolume,
  brush: StudGridBrush | null = null
): Float32Array {
  const segs = studGridSegments(volume);
  const fade = brush != null && !studGridIsFlat(volume);
  const pieces = fade ? segs.flatMap(splitUnitSegment) : segs;
  const tint = fade ? brush : null;
  const out = new Float32Array(pieces.length * 14);
  let o = 0;
  for (const seg of pieces) {
    o = writeGridVertex(out, o, seg.a[0], seg.a[1], seg.a[2], tint);
    o = writeGridVertex(out, o, seg.b[0], seg.b[1], seg.b[2], tint);
  }
  return out;
}

/** Min corner of the footprint whose center is nearest the hit. */
export function worldToStudMin(
  hitX: number,
  hitZ: number,
  fx: number,
  fz: number
): StudMin {
  return {
    sx: Math.round(hitX / S - fx * 0.5) || 0,
    sz: Math.round(hitZ / S - fz * 0.5) || 0,
  };
}

export type SnapRay = {
  origin: readonly [number, number, number];
  /** Any scale. Distance comparisons use this same vector. */
  dir: readonly [number, number, number];
};

export type SnapPlaneQuery = {
  ops: readonly EditorBrickOp[];
  partId: string;
  rot: RotDeg;
  autoStack: boolean;
  layerPy: number;
  /** Intersect the view ray with plate layer `py`. Used when `ray` is absent. */
  hitOnPlane: (py: number) => StudMin | null;
  /**
   * View ray. When set in auto mode, the brush rests on the closest brick
   * the ray meets, or on the ground if the ground is closer.
   */
  ray?: SnapRay;
};

type AxisBox = {
  min: [number, number, number];
  max: [number, number, number];
};

function rayEnterBox(
  ray: SnapRay,
  box: AxisBox
): { t: number; point: [number, number, number] } | null {
  let tmin = 0;
  let tmax = Infinity;
  for (let axis = 0; axis < 3; axis++) {
    const origin = ray.origin[axis]!;
    const dir = ray.dir[axis]!;
    const lo = box.min[axis]!;
    const hi = box.max[axis]!;
    if (Math.abs(dir) < 1e-8) {
      if (origin < lo || origin > hi) return null;
      continue;
    }
    let t1 = (lo - origin) / dir;
    let t2 = (hi - origin) / dir;
    if (t1 > t2) {
      const swap = t1;
      t1 = t2;
      t2 = swap;
    }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  if (tmin <= 1e-4) return null;
  const point: [number, number, number] = [
    ray.origin[0] + ray.dir[0] * tmin,
    ray.origin[1] + ray.dir[1] * tmin,
    ray.origin[2] + ray.dir[2] * tmin,
  ];
  return { t: tmin, point };
}

function rayOnPlaneY(
  ray: SnapRay,
  y: number
): { t: number; x: number; z: number } | null {
  if (Math.abs(ray.dir[1]) < 1e-8) return null;
  const t = (y - ray.origin[1]) / ray.dir[1];
  if (t <= 1e-4) return null;
  return {
    t,
    x: ray.origin[0] + ray.dir[0] * t,
    z: ray.origin[2] + ray.dir[2] * t,
  };
}

/**
 * Closest support along the ray. A brick the ray enters wins.
 * A hit on the ground plane stays at level 0.
 */
function footprintOrCell(partId: string, rot: RotDeg): [number, number, number] {
  return rotatedFootprintOrCell(partId, rot);
}

function stackHitAlongRay(
  query: SnapPlaneQuery,
  ray: SnapRay
): (StudMin & { py: number }) | null {
  const [fx, , fz] = footprintOrCell(query.partId, query.rot);
  const best: { current: { t: number; sx: number; sz: number; py: number } | null } = {
    current: null,
  };
  const offer = (t: number, sx: number, sz: number, py: number): void => {
    if (!(t > 1e-4) || !Number.isFinite(sx) || !Number.isFinite(sz) || !Number.isFinite(py)) return;
    if (!best.current || t < best.current.t) best.current = { t, sx, sz, py };
  };
  const supportAt = (sx: number, sz: number): number => {
    try {
      return stackHeightUnder(query.ops, query.partId, sx, sz, query.rot);
    } catch {
      return 0;
    }
  };

  const ground = rayOnPlaneY(ray, 0);
  if (ground) {
    const cell = worldToStudMin(ground.x, ground.z, fx, fz);
    offer(ground.t, cell.sx, cell.sz, 0);
  }

  const nudge = S * 0.05;
  for (const op of query.ops) {
    const [ox, oy, oz] = op.at;
    const orot = (op.rot ?? 0) as RotDeg;
    const [ofx, ofy, ofz] = footprintOrCell(op.part, orot);
    const box: AxisBox = {
      min: [ox * S, oy * P, oz * S],
      max: [(ox + ofx) * S, (oy + ofy) * P, (oz + ofz) * S],
    };
    const hit = rayEnterBox(ray, box);
    if (!hit) continue;
    const cx = (box.min[0] + box.max[0]) * 0.5;
    const cz = (box.min[2] + box.max[2]) * 0.5;
    const x = hit.point[0] + Math.sign(cx - hit.point[0]) * nudge;
    const z = hit.point[2] + Math.sign(cz - hit.point[2]) * nudge;
    const cell = worldToStudMin(x, z, fx, fz);
    const py = Math.max(supportAt(cell.sx, cell.sz), oy + ofy);
    offer(hit.t, cell.sx, cell.sz, py);
  }
  return best.current
    ? { py: best.current.py, sx: best.current.sx, sz: best.current.sz }
    : null;
}

/**
 * Locked layer: one hit on `layerPy`.
 * Auto with a ray: the closest brick the ray enters, else level 0 on the ground.
 * Auto without a ray: hit the ground, read the AABB top, hit that plane again.
 */
export function resolveSnapPlanePy(
  query: SnapPlaneQuery
): (StudMin & { py: number }) | null {
  if (!query.autoStack) {
    const hit = query.hitOnPlane(query.layerPy);
    return hit ? { py: query.layerPy, sx: hit.sx, sz: hit.sz } : null;
  }
  if (query.ray) {
    const along = stackHitAlongRay(query, query.ray);
    if (along) return along;
  }
  const first = query.hitOnPlane(0);
  if (!first) return null;
  const py = stackHeightUnder(query.ops, query.partId, first.sx, first.sz, query.rot);
  const second = query.hitOnPlane(py);
  if (!second) return null;
  return { py, sx: second.sx, sz: second.sz };
}
