/**
 * @file editorIo.ts
 * @description EditorState ↔ BrickManual (ED4 + HV2 steps).
 */

import { S, P } from '../../../hub/brick/brickUnits';
import type {
  BrickManual,
  BrickManualPrefabMeta,
  ManualBrickOp,
  ManualPartsListEntry,
  ManualStep,
} from '../../../hub/brick/manual/manualSchema';
import { isPrefabCategory, validateManual } from '../../../hub/brick/manual/manualSchema';
import { isBrickPartId } from '../../../hub/brick/brickCatalog';
import { rotatedFootprintOrCell, type RotDeg } from '../../../hub/brick/manual/partFootprint';
import {
  createEditorOpId,
  createEditorStepId,
  createEmptyEditorState,
  ensureActiveStepId,
  type EditorBrickOp,
  type EditorState,
  type EditorStepNode,
} from './editorState';

const STEM_RE = /^[a-z0-9-]+$/;

export function isValidManualStem(stem: string): boolean {
  return STEM_RE.test(stem);
}

export function editorOpsToManualOps(ops: readonly EditorBrickOp[]): ManualBrickOp[] {
  return ops.map((o) => {
    const out: ManualBrickOp = {
      op: 'brick',
      part: o.part,
      color: o.color,
      at: [o.at[0], o.at[1], o.at[2]],
    };
    if (o.rot) out.rot = o.rot;
    return out;
  });
}

function computePartsList(ops: readonly ManualBrickOp[]): ManualPartsListEntry[] {
  const map = new Map<string, ManualPartsListEntry>();
  for (const op of ops) {
    const key = `${op.part}|${op.color}`;
    const prev = map.get(key);
    if (prev) prev.qty += 1;
    else map.set(key, { part: op.part, color: op.color, qty: 1 });
  }
  return [...map.values()].sort(
    (a, b) => a.part.localeCompare(b.part) || a.color.localeCompare(b.color)
  );
}

/**
 * Envelope is validated as origin-centered (±halfStud from 0).
 * Size must cover every brick corner from the origin — not just the AABB span.
 * (`validateManual`: sx >= -half && sx+fx <= half+1)
 */
function computeEnvelope(ops: readonly ManualBrickOp[]): {
  size: [number, number, number];
} {
  if (ops.length === 0) {
    return { size: [8 * S, 6 * P, 8 * S] };
  }
  let halfX = 0;
  let halfZ = 0;
  let maxY = 0;
  for (const op of ops) {
    const [sx, py, sz] = op.at;
    const rot = (op.rot ?? 0) as RotDeg;
    const [fx, fy, fz] = rotatedFootprintOrCell(op.part, rot);
    // Need half >= -sx and half >= sx+fx-1 (same for Z).
    halfX = Math.max(halfX, -sx, sx + fx - 1);
    halfZ = Math.max(halfZ, -sz, sz + fz - 1);
    maxY = Math.max(maxY, py + fy);
  }
  const pad = 2;
  const studX = Math.max(8, 2 * (halfX + pad));
  const studZ = Math.max(8, 2 * (halfZ + pad));
  const plates = Math.max(6, maxY + 2);
  return { size: [studX * S, plates * P, studZ * S] };
}

function clonePartsList(
  list: ManualPartsListEntry[] | undefined
): ManualPartsListEntry[] | undefined {
  if (!list?.length) return undefined;
  return list.map((e) => ({ part: e.part, color: e.color, qty: e.qty }));
}

function cloneStepTree(nodes: readonly EditorStepNode[]): EditorStepNode[] {
  return nodes.map((n) => ({
    id: n.id,
    title: n.title,
    ...(n.partsList?.length ? { partsList: clonePartsList(n.partsList) } : {}),
    children: cloneStepTree(n.children),
  }));
}

function stepNodeToManual(
  node: EditorStepNode,
  ops: readonly EditorBrickOp[]
): ManualStep | null {
  const direct = ops.filter((o) => o.stepId === node.id);
  const manualOps = editorOpsToManualOps(direct);
  const substeps: ManualStep[] = [];
  for (const child of node.children) {
    const sub = stepNodeToManual(child, ops);
    if (sub) substeps.push(sub);
  }
  const partsList = clonePartsList(node.partsList);
  if (manualOps.length === 0 && substeps.length === 0 && !partsList?.length) return null;
  const out: ManualStep = { title: node.title, ops: manualOps };
  if (partsList?.length) out.partsList = partsList;
  if (substeps.length) out.substeps = substeps;
  return out;
}

function withoutUnknownBricks(step: ManualStep, skipped: string[]): ManualStep | null {
  const ops = step.ops.filter((op) => {
    if (op.op === 'brick' && !isBrickPartId(op.part)) {
      skipped.push(op.part);
      return false;
    }
    return true;
  });
  const substeps = (step.substeps ?? [])
    .map((child) => withoutUnknownBricks(child, skipped))
    .filter((child): child is ManualStep => child != null);
  const partsList = clonePartsList(step.partsList);
  if (ops.length === 0 && substeps.length === 0 && !partsList?.length) return null;
  const out: ManualStep = { title: step.title, ops };
  if (partsList?.length) out.partsList = partsList;
  if (substeps.length) out.substeps = substeps;
  return out;
}

function bricksInSteps(steps: readonly ManualStep[]): ManualBrickOp[] {
  const out: ManualBrickOp[] = [];
  const walk = (step: ManualStep): void => {
    for (const op of step.ops) {
      if (op.op === 'brick') out.push(op);
    }
    for (const child of step.substeps ?? []) walk(child);
  };
  for (const step of steps) walk(step);
  return out;
}

/**
 * Copy used to respawn the lab view. A part id missing from the catalog is left
 * in the editor draft, but it must not fail the whole assembly.
 */
export function manualForLabView(manual: BrickManual): { manual: BrickManual; skipped: string[] } {
  const skipped: string[] = [];
  const steps = manual.steps
    .map((step) => withoutUnknownBricks(step, skipped))
    .filter((step): step is ManualStep => step != null);
  const bricks = bricksInSteps(steps);
  return {
    skipped,
    manual: {
      ...manual,
      steps: steps.length > 0 ? steps : [{ title: '1 — construction', ops: [] }],
      envelope: computeEnvelope(bricks),
      partsList: computePartsList(bricks),
    },
  };
}

export function editorStateToManual(state: EditorState): BrickManual {
  const ops = editorOpsToManualOps(state.ops);
  const steps: ManualStep[] = [];
  for (const node of state.steps) {
    const step = stepNodeToManual(node, state.ops);
    if (step) steps.push(step);
  }
  if (steps.length === 0) {
    steps.push({ title: '1 — construction', ops });
  }
  const manual: BrickManual = {
    id: `landmark.${state.stem}`,
    version: 1,
    title: state.title,
    origin: [0, 0, 0],
    envelope: computeEnvelope(ops),
    partsList: computePartsList(ops),
    steps,
  };
  if (state.prefab) manual.prefab = { ...state.prefab, tags: state.prefab.tags ? [...state.prefab.tags] : undefined };
  return manual;
}

/** Empty lab scene for brick-lab boot (no landmark / fountain by default). */
export function emptyBrickLabManual(stem = 'untitled'): BrickManual {
  return editorStateToManual(createEmptyEditorState(stem));
}

function ingestManualStep(
  step: ManualStep,
  ops: EditorBrickOp[]
): EditorStepNode {
  const node: EditorStepNode = {
    id: createEditorStepId(),
    title: step.title,
    ...(step.partsList?.length ? { partsList: clonePartsList(step.partsList) } : {}),
    children: [],
  };
  for (const op of step.ops) {
    if (op.op !== 'brick') continue;
    ops.push({
      id: createEditorOpId(),
      stepId: node.id,
      op: 'brick',
      part: op.part,
      color: op.color,
      at: [op.at[0], op.at[1], op.at[2]],
      ...(op.rot ? { rot: op.rot } : {}),
    });
  }
  if (step.substeps) {
    for (const child of step.substeps) {
      node.children.push(ingestManualStep(child, ops));
    }
  }
  return node;
}

function clonePrefabMeta(meta: BrickManualPrefabMeta): BrickManualPrefabMeta {
  return {
    category: meta.category,
    ...(meta.tags ? { tags: [...meta.tags] } : {}),
  };
}

export function manualToEditorState(manual: BrickManual, stem: string): EditorState {
  const state = createEmptyEditorState(stem, manual.title ?? stem);
  const ops: EditorBrickOp[] = [];
  const steps: EditorStepNode[] = [];
  for (const step of manual.steps) {
    steps.push(ingestManualStep(step, ops));
  }
  state.steps = steps.length ? steps : [state.steps[0]!];
  state.activeStepId = state.steps[state.steps.length - 1]?.id ?? state.activeStepId;
  state.ops = ops;
  if (manual.prefab && isPrefabCategory(manual.prefab.category)) {
    state.prefab = clonePrefabMeta(manual.prefab);
  }
  return state;
}

export function validateEditorManual(state: EditorState): string[] {
  const manual = editorStateToManual(state);
  const result = validateManual(manual);
  if (result.ok) return [];
  return result.issues.map((i) => `${i.path}: ${i.message}`);
}

/** Serialize step tree for MCP get_assembly (ids + titles only). */
export function editorStepsForAssembly(state: EditorState): EditorStepNode[] {
  return cloneStepTree(state.steps);
}

/** Ensure new MCP / brush ops receive a stepId on the active top-level step. */
export function assignActiveStepId(state: EditorState, op: EditorBrickOp): void {
  op.stepId = ensureActiveStepId(state);
}
