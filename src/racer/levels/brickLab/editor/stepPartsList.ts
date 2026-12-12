/**
 * @file stepPartsList.ts
 * @description Placed vs referenced parts for a construction step (KE3).
 */

import type { ManualPartsListEntry } from '../../../hub/brick/manual/manualSchema';
import type { EditorBrickOp, EditorStepNode } from './editorState';

function bomKey(part: string, color: string): string {
  return `${part}|${color}`;
}

function sortBom(entries: ManualPartsListEntry[]): ManualPartsListEntry[] {
  return [...entries].sort(
    (a, b) => a.part.localeCompare(b.part) || a.color.localeCompare(b.color)
  );
}

/** Aggregate placed bricks for a single step id (direct ops only). */
export function placedQtyForStep(
  stepId: string,
  ops: readonly EditorBrickOp[]
): ManualPartsListEntry[] {
  const map = new Map<string, ManualPartsListEntry>();
  for (const op of ops) {
    if (op.stepId !== stepId) continue;
    const key = bomKey(op.part, op.color);
    const prev = map.get(key);
    if (prev) prev.qty += 1;
    else map.set(key, { part: op.part, color: op.color, qty: 1 });
  }
  return sortBom([...map.values()]);
}

/**
 * Referenced qty − placed qty (floored at 0). Entries fully satisfied are omitted.
 */
export function remainingForStep(
  step: Pick<EditorStepNode, 'id' | 'partsList'>,
  ops: readonly EditorBrickOp[]
): ManualPartsListEntry[] {
  const referenced = step.partsList ?? [];
  if (referenced.length === 0) return [];
  const placed = new Map<string, number>();
  for (const e of placedQtyForStep(step.id, ops)) {
    placed.set(bomKey(e.part, e.color), e.qty);
  }
  const out: ManualPartsListEntry[] = [];
  for (const e of referenced) {
    const used = placed.get(bomKey(e.part, e.color)) ?? 0;
    const left = e.qty - used;
    if (left > 0) out.push({ part: e.part, color: e.color, qty: left });
  }
  return sortBom(out);
}
