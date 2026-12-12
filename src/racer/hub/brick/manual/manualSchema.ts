/**
 * @file manualSchema.ts
 * @description Brick assembly manual types + validateManual (BW1 authoring).
 */

import {
  getPart,
  isBrickColorId,
  isBrickPartId,
  materialOf,
  type BrickColorId,
  type BrickPartId,
} from '../brickCatalog';
import { envelopeHalfCells, isRotDeg, rotatedFootprint, type RotDeg } from './partFootprint';

export type ManualVec3 = [number, number, number];

export type ManualPartsListEntry = {
  part: BrickPartId;
  color: BrickColorId;
  qty: number;
};

export type ManualBrickOp = {
  op: 'brick';
  part: BrickPartId;
  color: BrickColorId;
  at: ManualVec3;
  rot?: RotDeg;
};

export type ManualRingOp = {
  op: 'ring';
  part: BrickPartId;
  color: BrickColorId;
  radius: number;
  y: number;
  courses?: number;
  count?: number;
};

export type ManualDiscOp = {
  op: 'disc';
  part: BrickPartId;
  color: BrickColorId;
  radius: number;
  y: number;
  /** Default true. When false (or when `innerRadius` set), keeps a hollow annulus. */
  filled?: boolean;
  /** Studs — disc keeps cells with innerRadius ≤ r ≤ radius (overrides filled). */
  innerRadius?: number;
};

export type ManualWallOp = {
  op: 'wall';
  part: BrickPartId;
  color: BrickColorId;
  from: [number, number];
  to: [number, number];
  y: number;
  heightCourses?: number;
  rot?: RotDeg;
};

export type ManualBoxOp = {
  op: 'box';
  part: BrickPartId;
  color: BrickColorId;
  min: ManualVec3;
  max: ManualVec3;
  rot?: RotDeg;
};

export type ManualOp =
  | ManualBrickOp
  | ManualRingOp
  | ManualDiscOp
  | ManualWallOp
  | ManualBoxOp;

/** Max nesting: top-level step → one level of substeps (HV1). */
export const MANUAL_STEP_MAX_DEPTH = 2;

export type ManualStep = {
  title: string;
  /** Pieces referenced on this notice step (planned BOM), distinct from placed ops. */
  partsList?: ManualPartsListEntry[];
  ops: ManualOp[];
  /** Nested construction sub-steps (depth ≤ {@link MANUAL_STEP_MAX_DEPTH}). */
  substeps?: ManualStep[];
};

/** Prefab catalogue categories (PF1). */
export const PREFAB_CATEGORIES = [
  'plante',
  'maison',
  'batiment',
  'minifigure',
  'vehicule',
  'decor',
  'autre',
] as const;

export type PrefabCategory = (typeof PREFAB_CATEGORIES)[number];

export type BrickManualPrefabMeta = {
  category: PrefabCategory;
  tags?: string[];
};

export function isPrefabCategory(v: unknown): v is PrefabCategory {
  return typeof v === 'string' && (PREFAB_CATEGORIES as readonly string[]).includes(v);
}

export type BrickManual = {
  id: string;
  version: number;
  title?: string;
  origin: ManualVec3;
  envelope: { size: ManualVec3 };
  partsList?: ManualPartsListEntry[];
  steps: ManualStep[];
  /** When set, the manual appears in the Prefab drawer tab. */
  prefab?: BrickManualPrefabMeta;
};

export type ManualValidationIssue = {
  path: string;
  message: string;
  /** Default `error`. Warnings do not fail validation (MT3 allowedMaterials). */
  severity?: 'error' | 'warning';
};

export type ManualValidationResult =
  | { ok: true; manual: BrickManual; warnings?: ManualValidationIssue[] }
  | { ok: false; issues: ManualValidationIssue[] };

function isInt(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && Number.isInteger(n);
}

function isNum(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n);
}

function isPart(v: unknown): v is BrickPartId {
  return typeof v === 'string' && isBrickPartId(v);
}

function isColor(v: unknown): v is BrickColorId {
  return typeof v === 'string' && isBrickColorId(v);
}

function isVec3(v: unknown): v is ManualVec3 {
  return Array.isArray(v) && v.length === 3 && v.every(isNum);
}

function isIntVec3(v: unknown): v is ManualVec3 {
  return Array.isArray(v) && v.length === 3 && v.every(isInt);
}

function pushIssue(
  issues: ManualValidationIssue[],
  path: string,
  message: string,
  severity: 'error' | 'warning' = 'error'
): void {
  issues.push({ path, message, severity });
}

function warnAllowedMaterials(
  issues: ManualValidationIssue[],
  path: string,
  partId: unknown,
  colorId: unknown
): void {
  if (typeof partId !== 'string' || typeof colorId !== 'string') return;
  if (!isPart(partId) || !isColor(colorId)) return;
  const part = getPart(partId);
  const allowed = part?.allowedMaterials;
  if (!allowed || allowed.length === 0) return;
  const finish = materialOf(colorId);
  if (!allowed.includes(finish)) {
    pushIssue(
      issues,
      `${path}.color`,
      `colour finish '${finish}' not in allowedMaterials [${allowed.join(', ')}] for part ${part.id}`,
      'warning'
    );
  }
}

function validateOp(op: unknown, path: string, issues: ManualValidationIssue[]): void {
  if (!op || typeof op !== 'object') {
    pushIssue(issues, path, 'op must be an object');
    return;
  }
  const o = op as Record<string, unknown>;
  const kind = o.op;
  if (typeof kind !== 'string') {
    pushIssue(issues, `${path}.op`, 'missing op');
    return;
  }

  const needPartColor = (): void => {
    if (!isPart(o.part)) pushIssue(issues, `${path}.part`, `unknown part '${String(o.part)}'`);
    if (!isColor(o.color)) pushIssue(issues, `${path}.color`, `unknown color '${String(o.color)}'`);
    warnAllowedMaterials(issues, path, o.part, o.color);
    if (o.rot !== undefined && !isRotDeg(o.rot)) {
      pushIssue(issues, `${path}.rot`, 'rot must be 0|90|180|270');
    }
  };

  switch (kind) {
    case 'brick':
      needPartColor();
      if (!isIntVec3(o.at)) pushIssue(issues, `${path}.at`, 'at must be [sx,py,sz] integers');
      break;
    case 'ring':
      needPartColor();
      if (!isNum(o.radius) || o.radius <= 0) pushIssue(issues, `${path}.radius`, 'radius > 0');
      if (!isInt(o.y)) pushIssue(issues, `${path}.y`, 'y must be integer plates');
      if (o.courses !== undefined && (!isInt(o.courses) || o.courses < 1)) {
        pushIssue(issues, `${path}.courses`, 'courses >= 1');
      }
      if (o.count !== undefined && (!isInt(o.count) || o.count < 3)) {
        pushIssue(issues, `${path}.count`, 'count >= 3');
      }
      break;
    case 'disc':
      needPartColor();
      if (!isNum(o.radius) || o.radius <= 0) pushIssue(issues, `${path}.radius`, 'radius > 0');
      if (!isInt(o.y)) pushIssue(issues, `${path}.y`, 'y must be integer plates');
      if (o.innerRadius !== undefined) {
        if (!isNum(o.innerRadius) || o.innerRadius < 0) {
          pushIssue(issues, `${path}.innerRadius`, 'innerRadius >= 0');
        } else if (isNum(o.radius) && o.innerRadius >= o.radius) {
          pushIssue(issues, `${path}.innerRadius`, 'innerRadius < radius');
        }
      }
      break;
    case 'wall':
      needPartColor();
      if (!Array.isArray(o.from) || o.from.length !== 2 || !o.from.every(isInt)) {
        pushIssue(issues, `${path}.from`, 'from must be [sx,sz] integers');
      }
      if (!Array.isArray(o.to) || o.to.length !== 2 || !o.to.every(isInt)) {
        pushIssue(issues, `${path}.to`, 'to must be [sx,sz] integers');
      }
      if (!isInt(o.y)) pushIssue(issues, `${path}.y`, 'y must be integer plates');
      break;
    case 'box':
      needPartColor();
      if (!isIntVec3(o.min)) pushIssue(issues, `${path}.min`, 'min must be integers');
      if (!isIntVec3(o.max)) pushIssue(issues, `${path}.max`, 'max must be integers');
      if (isIntVec3(o.min) && isIntVec3(o.max)) {
        if (o.min[0] > o.max[0] || o.min[1] > o.max[1] || o.min[2] > o.max[2]) {
          pushIssue(issues, path, 'box min must be <= max on each axis');
        }
      }
      break;
    default:
      pushIssue(issues, `${path}.op`, `unknown op '${kind}'`);
  }
}

function validatePartsListEntries(
  entries: unknown,
  path: string,
  issues: ManualValidationIssue[]
): void {
  if (!Array.isArray(entries)) {
    pushIssue(issues, path, 'partsList must be an array');
    return;
  }
  entries.forEach((e, i) => {
    const p = `${path}[${i}]`;
    if (!e || typeof e !== 'object') {
      pushIssue(issues, p, 'entry must be object');
      return;
    }
    const row = e as Record<string, unknown>;
    if (!isPart(row.part)) pushIssue(issues, `${p}.part`, `unknown part`);
    if (!isColor(row.color)) pushIssue(issues, `${p}.color`, `unknown color`);
    warnAllowedMaterials(issues, p, row.part, row.color);
    if (!isInt(row.qty) || row.qty < 1) pushIssue(issues, `${p}.qty`, 'qty >= 1');
  });
}

function validateStepNode(
  step: unknown,
  path: string,
  depth: number,
  issues: ManualValidationIssue[]
): void {
  if (!step || typeof step !== 'object') {
    pushIssue(issues, path, 'step must be object');
    return;
  }
  const s = step as Record<string, unknown>;
  if (typeof s.title !== 'string' || !s.title) pushIssue(issues, `${path}.title`, 'title required');

  const ops = s.ops;
  const hasOps = Array.isArray(ops) && ops.length > 0;
  const substeps = s.substeps;
  const hasSubsteps = Array.isArray(substeps) && substeps.length > 0;
  const partsList = s.partsList;
  const hasPartsList = Array.isArray(partsList) && partsList.length > 0;

  if (partsList !== undefined) {
    validatePartsListEntries(partsList, `${path}.partsList`, issues);
  }

  if (!Array.isArray(ops)) {
    pushIssue(issues, `${path}.ops`, 'ops must be an array');
  } else if (hasOps) {
    ops.forEach((op, oi) => validateOp(op, `${path}.ops[${oi}]`, issues));
  }

  if (substeps !== undefined) {
    if (!Array.isArray(substeps)) {
      pushIssue(issues, `${path}.substeps`, 'substeps must be an array');
    } else if (depth >= MANUAL_STEP_MAX_DEPTH) {
      pushIssue(
        issues,
        `${path}.substeps`,
        `substeps exceed max depth ${MANUAL_STEP_MAX_DEPTH}`
      );
    } else {
      substeps.forEach((child, ci) =>
        validateStepNode(child, `${path}.substeps[${ci}]`, depth + 1, issues)
      );
    }
  }

  if (!hasOps && !hasSubsteps && !hasPartsList) {
    pushIssue(issues, `${path}.ops`, 'at least one op, nested substeps, or partsList');
  }
}

function collectBrickOpsForEnvelope(
  step: unknown,
  path: string,
  out: Array<{ op: ManualBrickOp; path: string }>
): void {
  if (!step || typeof step !== 'object') return;
  const s = step as { ops?: unknown[]; substeps?: unknown[] };
  if (Array.isArray(s.ops)) {
    s.ops.forEach((op, oi) => {
      if (!op || typeof op !== 'object') return;
      out.push({ op: op as ManualBrickOp, path: `${path}.ops[${oi}]` });
    });
  }
  if (Array.isArray(s.substeps)) {
    s.substeps.forEach((child, ci) =>
      collectBrickOpsForEnvelope(child, `${path}.substeps[${ci}]`, out)
    );
  }
}

/**
 * Depth-first construction order: step ops, then each substep recursively.
 */
export function flattenManualStepOps(step: ManualStep): ManualOp[] {
  const out: ManualOp[] = [...step.ops];
  if (step.substeps) {
    for (const child of step.substeps) {
      out.push(...flattenManualStepOps(child));
    }
  }
  return out;
}

/** Flatten all steps of a manual into a single op list (construction order). */
export function flattenManualOps(manual: Pick<BrickManual, 'steps'>): ManualOp[] {
  const out: ManualOp[] = [];
  for (const step of manual.steps) {
    out.push(...flattenManualStepOps(step));
  }
  return out;
}

/**
 * Structural validation only (catalogue, ints, envelope bounds on brick corners).
 * Overlaps are checked during assembleManual.
 */
export function validateManual(raw: unknown): ManualValidationResult {
  const issues: ManualValidationIssue[] = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, issues: [{ path: '', message: 'manual must be an object' }] };
  }
  const m = raw as Record<string, unknown>;

  if (typeof m.id !== 'string' || !m.id) pushIssue(issues, 'id', 'id required');
  if (!isInt(m.version) || m.version < 1) pushIssue(issues, 'version', 'version >= 1 integer');
  if (!isVec3(m.origin)) pushIssue(issues, 'origin', 'origin [x,y,z] meters');

  const env = m.envelope as { size?: unknown } | undefined;
  if (!env || !isVec3(env.size) || env.size.some((n) => n <= 0)) {
    pushIssue(issues, 'envelope.size', 'positive [sx,sy,sz] meters');
  }

  if (!Array.isArray(m.steps) || m.steps.length === 0) {
    pushIssue(issues, 'steps', 'at least one step');
  } else {
    m.steps.forEach((step, si) => validateStepNode(step, `steps[${si}]`, 1, issues));
  }

  if (m.partsList !== undefined) {
    validatePartsListEntries(m.partsList, 'partsList', issues);
  }

  if (m.prefab !== undefined) {
    if (!m.prefab || typeof m.prefab !== 'object') {
      pushIssue(issues, 'prefab', 'prefab must be an object');
    } else {
      const prefab = m.prefab as Record<string, unknown>;
      if (!isPrefabCategory(prefab.category)) {
        pushIssue(
          issues,
          'prefab.category',
          `unknown category '${String(prefab.category)}' (expected ${PREFAB_CATEGORIES.join('|')})`
        );
      }
      if (prefab.tags !== undefined) {
        if (!Array.isArray(prefab.tags)) {
          pushIssue(issues, 'prefab.tags', 'tags must be an array of strings');
        } else {
          prefab.tags.forEach((tag, ti) => {
            if (typeof tag !== 'string') {
              pushIssue(issues, `prefab.tags[${ti}]`, 'tag must be a string');
            }
          });
        }
      }
    }
  }

  // Envelope bounds on explicit brick corners (macros checked after expand in assemble)
  if (isVec3(env?.size) && Array.isArray(m.steps)) {
    const { halfStudX, halfStudZ, maxPlateY } = envelopeHalfCells(env.size as ManualVec3);
    const bricks: Array<{ op: ManualBrickOp; path: string }> = [];
    m.steps.forEach((step, si) => collectBrickOpsForEnvelope(step, `steps[${si}]`, bricks));
    for (const { op: o, path } of bricks) {
      if (o.op !== 'brick' || !isIntVec3(o.at) || !isPart(o.part)) continue;
      const rot = (o.rot ?? 0) as RotDeg;
      if (!isRotDeg(rot) && o.rot !== undefined) continue;
      const [fx, fy, fz] = rotatedFootprint(o.part, isRotDeg(o.rot) ? o.rot : 0);
      const [sx, py, sz] = o.at;
      if (sx < -halfStudX || sx + fx > halfStudX + 1) {
        pushIssue(issues, path, `brick X outside envelope (±${halfStudX} studs)`);
      }
      if (sz < -halfStudZ || sz + fz > halfStudZ + 1) {
        pushIssue(issues, path, `brick Z outside envelope (±${halfStudZ} studs)`);
      }
      if (py < 0 || py + fy > maxPlateY + 1) {
        pushIssue(issues, path, `brick Y outside envelope (0..${maxPlateY} plates)`);
      }
    }
  }

  const errors = issues.filter((i) => (i.severity ?? 'error') === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  if (errors.length) return { ok: false, issues: errors };

  return {
    ok: true,
    manual: raw as BrickManual,
    ...(warnings.length ? { warnings } : {}),
  };
}

export function formatManualIssues(issues: ManualValidationIssue[]): string {
  return issues
    .map((i) => {
      const prefix = i.severity === 'warning' ? 'warning' : i.path ? i.path : '';
      if (i.severity === 'warning') {
        return i.path ? `warning ${i.path}: ${i.message}` : `warning: ${i.message}`;
      }
      return prefix ? `${i.path}: ${i.message}` : i.message;
    })
    .join('\n');
}
