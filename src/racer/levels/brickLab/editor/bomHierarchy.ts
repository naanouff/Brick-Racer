/**
 * @file bomHierarchy.ts
 * @description Pure BOM tree for brick-lab hierarchy panel (HV3).
 */

import type { EditorBrickOp, EditorState, EditorStepNode } from './editorState';

export type BomEntry = {
  part: string;
  color: string;
  qty: number;
};

export type BomNodeKind = 'manual' | 'step' | 'substep' | 'brick';

export type BomNode = {
  id: string;
  kind: BomNodeKind;
  label: string;
  bom: BomEntry[];
  count: number;
  children: BomNode[];
  /** Present on brick leaves — editor op id for selection sync. */
  opId?: string;
};

function aggregateBom(ops: readonly EditorBrickOp[]): BomEntry[] {
  const map = new Map<string, BomEntry>();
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

function collectOpsForStep(
  node: EditorStepNode,
  ops: readonly EditorBrickOp[]
): EditorBrickOp[] {
  const ids = new Set<string>();
  const walk = (n: EditorStepNode): void => {
    ids.add(n.id);
    for (const c of n.children) walk(c);
  };
  walk(node);
  return ops.filter((o) => ids.has(o.stepId));
}

function brickLabel(op: EditorBrickOp): string {
  const rot = op.rot ? ` · ${op.rot}°` : '';
  return `${op.part} · ${op.color} @ [${op.at.join(', ')}]${rot}`;
}

function brickNode(op: EditorBrickOp): BomNode {
  return {
    id: `brick:${op.id}`,
    kind: 'brick',
    label: brickLabel(op),
    bom: [{ part: op.part, color: op.color, qty: 1 }],
    count: 1,
    children: [],
    opId: op.id,
  };
}

/** a, b, … z, aa — substep letter suffixes. */
function substepSuffix(index: number): string {
  let n = index;
  let s = '';
  do {
    s = String.fromCharCode(97 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
}

function buildStepNode(
  node: EditorStepNode,
  ops: readonly EditorBrickOp[],
  kind: 'step' | 'substep',
  label: string,
  childLabelPrefix: string
): BomNode {
  const direct = ops.filter((o) => o.stepId === node.id);
  const children: BomNode[] = [
    ...direct.map(brickNode),
    ...node.children.map((child, i) => {
      const childLabel = `${childLabelPrefix}.${substepSuffix(i)}`;
      // Prefer author title (e.g. « Prefab · Buisson ») over notice letter alone.
      const display = child.title.trim() || childLabel;
      return buildStepNode(child, ops, 'substep', display, childLabel);
    }),
  ];
  const allOps = collectOpsForStep(node, ops);
  return {
    id: node.id,
    kind,
    label,
    bom: aggregateBom(allOps),
    count: allOps.length,
    children,
  };
}

/**
 * Hierarchy: one manual root → top-level steps (« Étape N ») → substeps (« N.a ») → bricks.
 */
export function buildBomHierarchy(state: EditorState): BomNode[] {
  const stepNodes = state.steps.map((step, i) => {
    const stepNum = String(i + 1);
    return buildStepNode(step, state.ops, 'step', `Étape ${stepNum}`, stepNum);
  });

  return [
    {
      id: `manual:${state.stem}`,
      kind: 'manual',
      label: state.title || state.stem,
      bom: aggregateBom(state.ops),
      count: state.ops.length,
      children: stepNodes,
    },
  ];
}
