/**
 * @file editorDraft.ts
 * @description Persist brick-lab editor across React remount / Vite HMR after save (ED4).
 *
 * Writing `manuals/*.manual.json` can invalidate the eager registry glob; without a draft,
 * BrickLabBuildPanel remounts as empty `untitled` and the scene looks reset.
 */

import {
  isPrefabCategory,
  type BrickManualPrefabMeta,
  type ManualPartsListEntry,
} from '../../../hub/brick/manual/manualSchema';
import { isBrickColorId, isBrickPartId } from '../../../hub/brick/brickCatalog';
import {
  createDefaultEditorStep,
  createEmptyEditorState,
  ensureActiveStepId,
  type EditorBrickOp,
  type EditorState,
  type EditorStepNode,
  type EditorTool,
} from './editorState';
import { isValidManualStem } from './editorIo';

export const BRICK_LAB_EDITOR_DRAFT_KEY = 'brick-racer.brickLab.editorDraft';

export type DraftStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

type DraftPayload = {
  /** v1 = flat ops; v2 = steps tree + stepId; v3 = + activeStepId + step partsList (KE). */
  v: 1 | 2 | 3;
  stem: string;
  title: string;
  ops: EditorBrickOp[];
  steps?: EditorStepNode[];
  activeStepId?: string | null;
  tool: EditorTool;
  selectedOpId: string | null;
  layerPy: number;
  autoStack: boolean;
  rot: 0 | 90 | 180 | 270;
  partId: string;
  colorId: string;
  brushPrefabStem?: string | null;
  prefab?: BrickManualPrefabMeta;
};

function defaultStorage(): DraftStorage | null {
  if (typeof sessionStorage === 'undefined') return null;
  return sessionStorage;
}

function isRot(v: unknown): v is 0 | 90 | 180 | 270 {
  return v === 0 || v === 90 || v === 180 || v === 270;
}

function isTool(v: unknown): v is EditorTool {
  return v === 'brush' || v === 'select' || v === 'orbit' || v === 'pan';
}

function parsePartsList(raw: unknown): ManualPartsListEntry[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) return undefined;
  const out: ManualPartsListEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return undefined;
    const e = item as Record<string, unknown>;
    if (typeof e.part !== 'string' || typeof e.color !== 'string') return undefined;
    if (!isBrickPartId(e.part) || !isBrickColorId(e.color)) return undefined;
    if (typeof e.qty !== 'number' || !Number.isInteger(e.qty) || e.qty < 1) return undefined;
    out.push({ part: e.part, color: e.color, qty: e.qty });
  }
  return out;
}

function parseStepTree(raw: unknown): EditorStepNode[] | null {
  if (!Array.isArray(raw)) return null;
  const out: EditorStepNode[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const s = item as Record<string, unknown>;
    if (typeof s.id !== 'string' || typeof s.title !== 'string') return null;
    const children = s.children === undefined ? [] : parseStepTree(s.children);
    if (!children) return null;
    const partsList = parsePartsList(s.partsList);
    if (s.partsList !== undefined && partsList === undefined) return null;
    out.push({
      id: s.id,
      title: s.title,
      ...(partsList?.length ? { partsList } : {}),
      children,
    });
  }
  return out;
}

function parseOps(raw: unknown, fallbackStepId: string): EditorBrickOp[] | null {
  if (!Array.isArray(raw)) return null;
  const ops: EditorBrickOp[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const o = item as Record<string, unknown>;
    if (o.op !== 'brick' || typeof o.part !== 'string' || typeof o.color !== 'string') return null;
    if (typeof o.id !== 'string') return null;
    if (!Array.isArray(o.at) || o.at.length !== 3) return null;
    const at = o.at.map(Number) as [number, number, number];
    if (at.some((n) => !Number.isFinite(n))) return null;
    const stepId = typeof o.stepId === 'string' ? o.stepId : fallbackStepId;
    const op: EditorBrickOp = {
      id: o.id,
      stepId,
      op: 'brick',
      part: o.part,
      color: o.color,
      at,
    };
    if (o.rot != null) {
      if (!isRot(o.rot)) return null;
      op.rot = o.rot;
    }
    ops.push(op);
  }
  return ops;
}

export function saveEditorDraft(state: EditorState, storage: DraftStorage | null = defaultStorage()): void {
  if (!storage) return;
  const payload: DraftPayload = {
    v: 3,
    stem: state.stem,
    title: state.title,
    steps: state.steps,
    activeStepId: state.activeStepId,
    ops: state.ops.map((o) => ({
      ...o,
      at: [o.at[0], o.at[1], o.at[2]] as [number, number, number],
    })),
    tool: state.tool,
    selectedOpId: state.selectedOpId,
    layerPy: state.layerPy,
    autoStack: state.autoStack,
    rot: state.rot,
    partId: state.partId,
    colorId: state.colorId,
    brushPrefabStem: state.brushPrefabStem,
    ...(state.prefab
      ? {
          prefab: {
            category: state.prefab.category,
            ...(state.prefab.tags ? { tags: [...state.prefab.tags] } : {}),
          },
        }
      : {}),
  };
  try {
    storage.setItem(BRICK_LAB_EDITOR_DRAFT_KEY, JSON.stringify(payload));
  } catch {
    /* quota / private mode */
  }
}

export function loadEditorDraft(storage: DraftStorage | null = defaultStorage()): EditorState | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(BRICK_LAB_EDITOR_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DraftPayload;
    if (!parsed || (parsed.v !== 1 && parsed.v !== 2 && parsed.v !== 3)) return null;
    if (typeof parsed.stem !== 'string' || !isValidManualStem(parsed.stem)) return null;
    if (typeof parsed.title !== 'string') return null;
    if (!isTool(parsed.tool) || !isRot(parsed.rot)) return null;
    if (typeof parsed.partId !== 'string' || typeof parsed.colorId !== 'string') return null;
    if (typeof parsed.layerPy !== 'number' || !Number.isFinite(parsed.layerPy)) return null;
    if (typeof parsed.autoStack !== 'boolean') return null;
    if (parsed.selectedOpId != null && typeof parsed.selectedOpId !== 'string') return null;

    const state = createEmptyEditorState(parsed.stem, parsed.title);
    const steps =
      (parsed.v === 2 || parsed.v === 3) && parsed.steps
        ? parseStepTree(parsed.steps)
        : [createDefaultEditorStep()];
    if (!steps || steps.length === 0) return null;
    state.steps = steps;
    if (typeof parsed.activeStepId === 'string') {
      state.activeStepId = parsed.activeStepId;
    }
    const fallbackStepId = ensureActiveStepId(state);
    const ops = parseOps(parsed.ops, fallbackStepId);
    if (!ops) return null;
    state.ops = ops;
    state.tool = parsed.tool;
    state.selectedOpId = parsed.selectedOpId;
    state.layerPy = parsed.layerPy;
    state.autoStack = parsed.autoStack;
    state.rot = parsed.rot;
    state.partId = parsed.partId;
    state.colorId = parsed.colorId;
    state.brushPrefabStem =
      typeof parsed.brushPrefabStem === 'string' ? parsed.brushPrefabStem : null;
    if (
      parsed.prefab &&
      typeof parsed.prefab === 'object' &&
      isPrefabCategory(parsed.prefab.category)
    ) {
      state.prefab = {
        category: parsed.prefab.category,
        ...(Array.isArray(parsed.prefab.tags)
          ? { tags: parsed.prefab.tags.filter((t): t is string => typeof t === 'string') }
          : {}),
      };
    }
    return state;
  } catch {
    return null;
  }
}

export function clearEditorDraft(storage: DraftStorage | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(BRICK_LAB_EDITOR_DRAFT_KEY);
  } catch {
    /* ignore */
  }
}
