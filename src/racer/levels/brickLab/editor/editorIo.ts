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
import { rotatedFootprint, type RotDeg } from '../../../hub/brick/manual/partFootprint';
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
    const [fx, fy, fz] = rotatedFootprint(op.part, rot);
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

function cloneStepTree(nodes: readonly EditorStepNode[]): EditorStepNode[] {
  return nodes.map((n) => ({
    id: n.id,
    title: n.title,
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
  if (manualOps.length === 0 && substeps.length === 0) return null;
  const out: ManualStep = { title: node.title, ops: manualOps };
  if (substeps.length) out.substeps = substeps;
  return out;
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

function ingestManualStep(
  step: ManualStep,
  ops: EditorBrickOp[]
): EditorStepNode {
  const node: EditorStepNode = {
    id: createEditorStepId(),
    title: step.title,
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
