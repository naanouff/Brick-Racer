/**
 * @file editorState.ts
 * @description In-memory brick-lab editor ops + occupancy (ED4).
 */

import { isBrickColorId, isBrickPartId } from '../../../hub/brick/brickCatalog';
import {
  flattenManualOps,
  type BrickManual,
  type BrickManualPrefabMeta,
  type ManualBrickOp,
  type ManualPartsListEntry,
} from '../../../hub/brick/manual/manualSchema';
import {
  cellKey,
  isRotDeg,
  isVacantFootprintCell,
  rotatedFootprintOrCell,
  type RotDeg,
} from '../../../hub/brick/manual/partFootprint';

export type EditorBrickOp = ManualBrickOp & { id: string; stepId: string };

/** brush/select edit; orbit/pan navigate (LT2). */
export type EditorTool = 'brush' | 'select' | 'orbit' | 'pan';

/** Construction hierarchy node (mirrors ManualStep / substeps). */
export type EditorStepNode = {
  id: string;
  title: string;
  /** Pieces referenced on this notice step (KE1). */
  partsList?: ManualPartsListEntry[];
  children: EditorStepNode[];
};

export type EditorState = {
  stem: string;
  title: string;
  /** Top-level construction steps (substeps in `children`). */
  steps: EditorStepNode[];
  /** Step that receives new placements (KE2). */
  activeStepId: string | null;
  ops: EditorBrickOp[];
  tool: EditorTool;
  /** Selected op id in select tool (null = none). */
  selectedOpId: string | null;
  /** Locked plate layer when autoStack is false. */
  layerPy: number;
  autoStack: boolean;
  rot: RotDeg;
  partId: string;
  colorId: string;
  /** When set with tool=brush, place this prefab stem instead of a single part. */
  brushPrefabStem: string | null;
  /** Optional prefab meta written on save (PF7). */
  prefab?: BrickManualPrefabMeta;
  undo: EditorBrickOp[][];
  redo: EditorBrickOp[][];
};

export type PrefabPlaceConflict = {
  index: number;
  reason: string;
  cell?: [number, number, number];
};

export type PlacePrefabResult = {
  ok: boolean;
  stepId?: string;
  placed: { index: number; id: string }[];
  rejected: PrefabPlaceConflict[];
  dryRun: boolean;
  error?: string;
};

let nextOpId = 1;
let nextStepId = 1;

export function createEditorOpId(): string {
  return `op${nextOpId++}`;
}

export function createEditorStepId(): string {
  return `step${nextStepId++}`;
}

export function createDefaultEditorStep(
  title = '1 — construction'
): EditorStepNode {
  return { id: createEditorStepId(), title, children: [] };
}

function findStepNode(nodes: readonly EditorStepNode[], id: string): EditorStepNode | null {
  for (const n of nodes) {
    if (n.id === id) return n;
    const child = findStepNode(n.children, id);
    if (child) return child;
  }
  return null;
}

/** Resolve active step id; creates default step if empty; falls back to last top-level. */
export function ensureActiveStepId(state: EditorState): string {
  if (state.steps.length === 0) {
    const step = createDefaultEditorStep();
    state.steps.push(step);
    state.activeStepId = step.id;
    return step.id;
  }
  if (state.activeStepId && findStepNode(state.steps, state.activeStepId)) {
    return state.activeStepId;
  }
  const fallback = state.steps[state.steps.length - 1]!.id;
  state.activeStepId = fallback;
  return fallback;
}

/** Select the step that receives new placements (any depth). */
export function setActiveStepId(state: EditorState, stepId: string): boolean {
  if (!findStepNode(state.steps, stepId)) return false;
  state.activeStepId = stepId;
  return true;
}

/** Append a top-level construction step and make it active. */
export function addEditorStep(state: EditorState, title?: string): EditorStepNode {
  const n = state.steps.length + 1;
  const step = createDefaultEditorStep(title?.trim() || `${n} — construction`);
  state.steps.push(step);
  state.activeStepId = step.id;
  return step;
}

/** Add qty of part×color to the active step's referenced partsList. */
export function addPartToActiveStepPartsList(
  state: EditorState,
  part: string,
  color: string,
  qty = 1
): boolean {
  if (!isBrickPartId(part) || !isBrickColorId(color) || !Number.isInteger(qty) || qty < 1) {
    return false;
  }
  const stepId = ensureActiveStepId(state);
  const step = findStepNode(state.steps, stepId);
  if (!step) return false;
  const list = step.partsList ? [...step.partsList] : [];
  const idx = list.findIndex((e) => e.part === part && e.color === color);
  if (idx >= 0) {
    list[idx] = { ...list[idx]!, qty: list[idx]!.qty + qty };
  } else {
    list.push({
      part: part as ManualPartsListEntry['part'],
      color: color as ManualPartsListEntry['color'],
      qty,
    });
  }
  step.partsList = list;
  return true;
}

export function createEmptyEditorState(stem = 'untitled', title = 'Nouveau décor'): EditorState {
  const step = createDefaultEditorStep();
  return {
    stem,
    title,
    steps: [step],
    activeStepId: step.id,
    ops: [],
    tool: 'brush',
    selectedOpId: null,
    layerPy: 0,
    autoStack: true,
    rot: 0,
    partId: '3005',
    colorId: 'gray',
    brushPrefabStem: null,
    undo: [],
    redo: [],
  };
}

function cloneOps(ops: readonly EditorBrickOp[]): EditorBrickOp[] {
  return ops.map((o) => ({ ...o, at: [...o.at] as [number, number, number] }));
}

export function pushUndo(state: EditorState): void {
  state.undo.push(cloneOps(state.ops));
  if (state.undo.length > 80) state.undo.shift();
  state.redo = [];
}

export function buildOccupancy(ops: readonly EditorBrickOp[]): Set<string> {
  const occ = new Set<string>();
  for (const op of ops) {
    const [sx, py, sz] = op.at;
    const rot = (op.rot ?? 0) as RotDeg;
    const [fx, fy, fz] = rotatedFootprintOrCell(op.part, rot);
    for (let x = 0; x < fx; x++) {
      for (let y = 0; y < fy; y++) {
        for (let z = 0; z < fz; z++) {
          if (isVacantFootprintCell(op.part, rot, x, z)) continue;
          occ.add(cellKey(sx + x, py + y, sz + z));
        }
      }
    }
  }
  return occ;
}

export function footprintCollides(
  occ: Set<string>,
  partId: string,
  sx: number,
  py: number,
  sz: number,
  rot: RotDeg
): boolean {
  const [fx, fy, fz] = rotatedFootprintOrCell(partId, rot);
  for (let x = 0; x < fx; x++) {
    for (let y = 0; y < fy; y++) {
      for (let z = 0; z < fz; z++) {
        if (isVacantFootprintCell(partId, rot, x, z)) continue;
        if (occ.has(cellKey(sx + x, py + y, sz + z))) return true;
      }
    }
  }
  return false;
}

/** Highest plate top under the footprint (exclusive top). */
export function stackHeightUnder(
  ops: readonly EditorBrickOp[],
  partId: string,
  sx: number,
  sz: number,
  rot: RotDeg
): number {
  const [fx, , fz] = rotatedFootprintOrCell(partId, rot);
  let maxTop = 0;
  for (const op of ops) {
    const [ox, oy, oz] = op.at;
    const orot = (op.rot ?? 0) as RotDeg;
    const [ofx, ofy, ofz] = rotatedFootprintOrCell(op.part, orot);
    const overlapX = ox < sx + fx && ox + ofx > sx;
    const overlapZ = oz < sz + fz && oz + ofz > sz;
    if (overlapX && overlapZ) maxTop = Math.max(maxTop, oy + ofy);
  }
  return maxTop;
}

export function findOpAtCell(
  ops: readonly EditorBrickOp[],
  sx: number,
  py: number,
  sz: number
): EditorBrickOp | null {
  for (let i = ops.length - 1; i >= 0; i--) {
    const op = ops[i]!;
    const [ox, oy, oz] = op.at;
    const rot = (op.rot ?? 0) as RotDeg;
    const [fx, fy, fz] = rotatedFootprintOrCell(op.part, rot);
    if (sx >= ox && sx < ox + fx && py >= oy && py < oy + fy && sz >= oz && sz < oz + fz) {
      if (isVacantFootprintCell(op.part, rot, sx - ox, sz - oz)) continue;
      return op;
    }
  }
  return null;
}

/** Topmost brick whose footprint covers stud (sx, sz), any height. */
export function findTopOpAtStud(
  ops: readonly EditorBrickOp[],
  sx: number,
  sz: number
): EditorBrickOp | null {
  let best: EditorBrickOp | null = null;
  let bestTop = -Infinity;
  for (const op of ops) {
    const [ox, oy, oz] = op.at;
    const rot = (op.rot ?? 0) as RotDeg;
    const [fx, fy, fz] = rotatedFootprintOrCell(op.part, rot);
    if (sx < ox || sx >= ox + fx || sz < oz || sz >= oz + fz) continue;
    if (isVacantFootprintCell(op.part, rot, sx - ox, sz - oz)) continue;
    const top = oy + fy;
    if (top >= bestTop) {
      bestTop = top;
      best = op;
    }
  }
  return best;
}

/** Move an existing op; occupancy ignores the op itself. */
export function moveEditorBrick(
  state: EditorState,
  opId: string,
  sx: number,
  py: number,
  sz: number,
  recordUndo = true
): boolean {
  const idx = state.ops.findIndex((o) => o.id === opId);
  if (idx < 0) return false;
  const op = state.ops[idx]!;
  if (op.at[0] === sx && op.at[1] === py && op.at[2] === sz) return true;
  const others = state.ops.filter((o) => o.id !== opId);
  const occ = buildOccupancy(others);
  const rot = (op.rot ?? 0) as RotDeg;
  if (footprintCollides(occ, op.part, sx, py, sz, rot)) return false;
  if (recordUndo) pushUndo(state);
  state.ops[idx] = { ...op, at: [sx, py, sz] };
  state.selectedOpId = opId;
  return true;
}

export function rotateSelectedBrick(state: EditorState): boolean {
  if (!state.selectedOpId) return false;
  const op = state.ops.find((o) => o.id === state.selectedOpId);
  if (!op) return false;
  const order: RotDeg[] = [0, 90, 180, 270];
  const cur = (op.rot ?? 0) as RotDeg;
  const next = order[(order.indexOf(cur) + 1) % order.length]!;
  const others = state.ops.filter((o) => o.id !== op.id);
  const occ = buildOccupancy(others);
  if (footprintCollides(occ, op.part, op.at[0], op.at[1], op.at[2], next)) return false;
  pushUndo(state);
  if (next === 0) delete op.rot;
  else op.rot = next;
  return true;
}

export function placeEditorBrick(
  state: EditorState,
  sx: number,
  py: number,
  sz: number
): EditorBrickOp | null {
  const rot = state.rot;
  const occ = buildOccupancy(state.ops);
  if (footprintCollides(occ, state.partId, sx, py, sz, rot)) return null;
  pushUndo(state);
  const op: EditorBrickOp = {
    id: createEditorOpId(),
    stepId: ensureActiveStepId(state),
    op: 'brick',
    part: state.partId as ManualBrickOp['part'],
    color: state.colorId as ManualBrickOp['color'],
    at: [sx, py, sz],
    ...(rot !== 0 ? { rot } : {}),
  };
  state.ops.push(op);
  return op;
}

export function removeEditorBrick(state: EditorState, opId: string): boolean {
  const idx = state.ops.findIndex((o) => o.id === opId);
  if (idx < 0) return false;
  pushUndo(state);
  state.ops.splice(idx, 1);
  if (state.selectedOpId === opId) state.selectedOpId = null;
  return true;
}

export function undoEditor(state: EditorState): boolean {
  const prev = state.undo.pop();
  if (!prev) return false;
  state.redo.push(cloneOps(state.ops));
  state.ops = prev;
  return true;
}

export function redoEditor(state: EditorState): boolean {
  const next = state.redo.pop();
  if (!next) return false;
  state.undo.push(cloneOps(state.ops));
  state.ops = next;
  return true;
}

export function rotateEditorBrush(state: EditorState): RotDeg {
  const order: RotDeg[] = [0, 90, 180, 270];
  const i = order.indexOf(state.rot);
  state.rot = order[(i + 1) % order.length]!;
  return state.rot;
}

/**
 * Place a prefab assembly as one sub-step under the active top-level step (PF3).
 * All-or-nothing: any collision / invalid brick → no mutation (except dryRun probe).
 */
export function placeEditorPrefab(
  state: EditorState,
  manual: Pick<BrickManual, 'steps' | 'title'>,
  at: readonly [number, number, number],
  title?: string,
  dryRun = false
): PlacePrefabResult {
  const [ox, oy, oz] = at;
  const specs: Array<{
    part: string;
    color: string;
    at: [number, number, number];
    rot: RotDeg;
  }> = [];
  for (const op of flattenManualOps(manual)) {
    if (op.op !== 'brick') continue;
    specs.push({
      part: op.part,
      color: op.color,
      at: [op.at[0] + ox, op.at[1] + oy, op.at[2] + oz],
      rot: ((op.rot ?? 0) as RotDeg),
    });
  }
  if (specs.length === 0) {
    return { ok: false, placed: [], rejected: [], dryRun, error: 'assemblage vide' };
  }

  const occ = buildOccupancy(state.ops);
  const rejected: PrefabPlaceConflict[] = [];

  for (let i = 0; i < specs.length; i++) {
    const b = specs[i]!;
    if (!isBrickPartId(b.part)) {
      rejected.push({ index: i, reason: `pièce inconnue: ${b.part}` });
      continue;
    }
    if (!isBrickColorId(b.color)) {
      rejected.push({ index: i, reason: `couleur inconnue: ${b.color}` });
      continue;
    }
    if (!isRotDeg(b.rot)) {
      rejected.push({ index: i, reason: `rot invalide: ${String(b.rot)}` });
      continue;
    }
    const [sx, py, sz] = b.at;
    if (footprintCollides(occ, b.part, sx, py, sz, b.rot)) {
      rejected.push({ index: i, reason: 'collision', cell: [sx, py, sz] });
      continue;
    }
    // Reserve cells for subsequent bricks in this assembly.
    const [fx, fy, fz] = rotatedFootprintOrCell(b.part, b.rot);
    for (let x = 0; x < fx; x++) {
      for (let y = 0; y < fy; y++) {
        for (let z = 0; z < fz; z++) {
          occ.add(cellKey(sx + x, py + y, sz + z));
        }
      }
    }
  }

  if (rejected.length > 0) {
    return {
      ok: false,
      placed: [],
      rejected,
      dryRun,
      error: 'collision',
    };
  }

  if (dryRun) {
    return {
      ok: true,
      placed: specs.map((_, i) => ({ index: i, id: `dry${i}` })),
      rejected: [],
      dryRun: true,
    };
  }

  pushUndo(state);
  const parentId = ensureActiveStepId(state);
  // Prefab sub-step attaches under the active top-level ancestor.
  let parent = state.steps.find((s) => s.id === parentId) ?? null;
  if (!parent) {
    for (const top of state.steps) {
      if (findStepNode([top], parentId)) {
        parent = top;
        break;
      }
    }
  }
  if (!parent) parent = state.steps[state.steps.length - 1] ?? null;
  const stepId = createEditorStepId();
  const label = `Prefab · ${(title ?? manual.title ?? 'assemblage').trim() || 'assemblage'}`;
  if (parent) {
    parent.children.push({ id: stepId, title: label, children: [] });
  }

  const placed: { index: number; id: string }[] = [];
  for (let i = 0; i < specs.length; i++) {
    const b = specs[i]!;
    const op: EditorBrickOp = {
      id: createEditorOpId(),
      stepId,
      op: 'brick',
      part: b.part as ManualBrickOp['part'],
      color: b.color as ManualBrickOp['color'],
      at: [b.at[0], b.at[1], b.at[2]],
      ...(b.rot !== 0 ? { rot: b.rot } : {}),
    };
    state.ops.push(op);
    placed.push({ index: i, id: op.id });
  }

  return { ok: true, stepId, placed, rejected: [], dryRun: false };
}
