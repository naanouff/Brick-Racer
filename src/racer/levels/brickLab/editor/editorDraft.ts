/**
 * @file editorDraft.ts
 * @description Persist brick-lab editor across React remount / Vite HMR after save (ED4).
 *
 * Writing `manuals/*.manual.json` can invalidate the eager registry glob; without a draft,
 * BrickLabBuildPanel remounts as empty `untitled` and the scene looks reset.
 */

import {
  createEmptyEditorState,
  type EditorBrickOp,
  type EditorState,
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
  v: 1;
  stem: string;
  title: string;
  ops: EditorBrickOp[];
  tool: EditorTool;
  selectedOpId: string | null;
  layerPy: number;
  autoStack: boolean;
  rot: 0 | 90 | 180 | 270;
  partId: string;
  colorId: string;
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

function parseOps(raw: unknown): EditorBrickOp[] | null {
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
    const op: EditorBrickOp = {
      id: o.id,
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
    v: 1,
    stem: state.stem,
    title: state.title,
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
    if (!parsed || parsed.v !== 1) return null;
    if (typeof parsed.stem !== 'string' || !isValidManualStem(parsed.stem)) return null;
    if (typeof parsed.title !== 'string') return null;
    const ops = parseOps(parsed.ops);
    if (!ops) return null;
    if (!isTool(parsed.tool) || !isRot(parsed.rot)) return null;
    if (typeof parsed.partId !== 'string' || typeof parsed.colorId !== 'string') return null;
    if (typeof parsed.layerPy !== 'number' || !Number.isFinite(parsed.layerPy)) return null;
    if (typeof parsed.autoStack !== 'boolean') return null;
    if (parsed.selectedOpId != null && typeof parsed.selectedOpId !== 'string') return null;

    const state = createEmptyEditorState(parsed.stem, parsed.title);
    state.ops = ops;
    state.tool = parsed.tool;
    state.selectedOpId = parsed.selectedOpId;
    state.layerPy = parsed.layerPy;
    state.autoStack = parsed.autoStack;
    state.rot = parsed.rot;
    state.partId = parsed.partId;
    state.colorId = parsed.colorId;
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
