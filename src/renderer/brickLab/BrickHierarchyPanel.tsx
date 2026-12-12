/**
 * @file BrickHierarchyPanel.tsx
 * @description BOM hierarchy + étape active / pièces référencées (HV6 + KE5).
 */

import { useCallback, useMemo, useState, type KeyboardEvent, type ReactElement } from 'react';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import {
  buildBomHierarchy,
  type BomEntry,
  type BomNode,
} from '../../racer/levels/brickLab/editor/bomHierarchy';
import {
  type EditorState,
  type EditorStepNode,
} from '../../racer/levels/brickLab/editor/editorState';
import { remainingForStep } from '../../racer/levels/brickLab/editor/stepPartsList';
import '../atelier/atelier.css';

const LI = { size: 14, strokeWidth: 2, 'aria-hidden': true as const };

export type BrickHierarchyPanelProps = {
  state: EditorState;
  onSelectOp: (opId: string | null) => void;
  onActivateStep?: (stepId: string) => void;
  onAddStep?: () => void;
  onBrushPart?: (part: string, color: string) => void;
  /** Assemblages du set (KE7). */
  setAssemblies?: { stem: string; title: string; dirty: boolean; active: boolean }[];
  onSwitchAssembly?: (stem: string) => void;
  onNewAssembly?: () => void;
};

function findStepNode(nodes: readonly EditorStepNode[], id: string): EditorStepNode | null {
  for (const n of nodes) {
    if (n.id === id) return n;
    const child = findStepNode(n.children, id);
    if (child) return child;
  }
  return null;
}

function BomChips(props: {
  bom: BomEntry[];
  label: string;
  variant?: 'placed' | 'planned' | 'remaining';
  onPick?: (part: string, color: string) => void;
}): ReactElement | null {
  const { bom, label, variant = 'placed', onPick } = props;
  if (bom.length === 0) return null;
  return (
    <ul className={`br-atelier-bom is-${variant}`} aria-label={label}>
      {bom.slice(0, 12).map((e) => (
        <li key={`${e.part}|${e.color}`} className="br-atelier-bom__chip" title={`${e.part} · ${e.color}`}>
          {onPick ? (
            <button
              type="button"
              className="br-atelier-bom__pick"
              onClick={(ev) => {
                ev.stopPropagation();
                onPick(e.part, e.color);
              }}
            >
              <span className="br-atelier-bom__qty">{e.qty}×</span>
              <span className="br-atelier-bom__part">{e.part}</span>
              <span className="br-atelier-bom__color">{e.color}</span>
            </button>
          ) : (
            <>
              <span className="br-atelier-bom__qty">{e.qty}×</span>
              <span className="br-atelier-bom__part">{e.part}</span>
              <span className="br-atelier-bom__color">{e.color}</span>
            </>
          )}
        </li>
      ))}
      {bom.length > 12 ? <li className="br-atelier-bom__more">+{bom.length - 12}</li> : null}
    </ul>
  );
}

function TreeItem(props: {
  node: BomNode;
  depth: number;
  selectedOpId: string | null;
  activeStepId: string | null;
  state: EditorState;
  expanded: Set<string>;
  onToggle: (id: string) => void;
  onSelectOp: (opId: string | null) => void;
  onActivateStep?: (stepId: string) => void;
  onBrushPart?: (part: string, color: string) => void;
}): ReactElement {
  const {
    node,
    depth,
    selectedOpId,
    activeStepId,
    state,
    expanded,
    onToggle,
    onSelectOp,
    onActivateStep,
    onBrushPart,
  } = props;
  const hasChildren = node.children.length > 0;
  const isOpen = expanded.has(node.id);
  const isBrick = node.kind === 'brick';
  const isStep = node.kind === 'step' || node.kind === 'substep';
  const selected = isBrick && node.opId != null && node.opId === selectedOpId;
  const isActive = isStep && node.id === activeStepId;
  const stepNode = isStep ? findStepNode(state.steps, node.id) : null;
  const planned = stepNode?.partsList ?? [];
  const remaining = stepNode ? remainingForStep(stepNode, state.ops) : [];

  const onActivate = (): void => {
    if (isBrick) {
      onSelectOp(node.opId ?? null);
      return;
    }
    if (isStep && onActivateStep) {
      onActivateStep(node.id);
    }
    if (hasChildren) onToggle(node.id);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onActivate();
      return;
    }
    if (e.key === 'ArrowRight' && hasChildren && !isOpen) {
      e.preventDefault();
      onToggle(node.id);
      return;
    }
    if (e.key === 'ArrowLeft' && hasChildren && isOpen) {
      e.preventDefault();
      onToggle(node.id);
    }
  };

  return (
    <div
      className={[
        'br-atelier-tree__item',
        `is-${node.kind}`,
        selected ? 'is-selected' : '',
        isActive ? 'is-active-step' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      role="treeitem"
      aria-expanded={hasChildren ? isOpen : undefined}
      aria-selected={selected || isActive}
      aria-current={isActive ? 'step' : undefined}
      tabIndex={0}
      style={{ ['--depth' as string]: depth }}
      onClick={(e) => {
        e.stopPropagation();
        onActivate();
      }}
      onKeyDown={onKeyDown}
    >
      <div className="br-atelier-tree__row">
        {hasChildren ? (
          <button
            type="button"
            className="br-atelier-tree__chevron"
            aria-label={isOpen ? 'Replier' : 'Déplier'}
            onClick={(e) => {
              e.stopPropagation();
              onToggle(node.id);
            }}
          >
            {isOpen ? <ChevronDown {...LI} /> : <ChevronRight {...LI} />}
          </button>
        ) : (
          <span className="br-atelier-tree__chevron-spacer" aria-hidden="true" />
        )}
        <span className="br-atelier-tree__label">{node.label}</span>
        {isActive ? <span className="br-atelier-tree__active">active</span> : null}
        {node.kind !== 'brick' ? (
          <span className="br-atelier-tree__badge">{node.count}</span>
        ) : null}
      </div>
      {isStep && isOpen ? (
        <>
          <BomChips
            bom={planned}
            label="Pièces référencées"
            variant="planned"
            onPick={onBrushPart}
          />
          <BomChips bom={remaining} label="Restant à poser" variant="remaining" />
          <BomChips bom={node.bom} label="BOM placée" variant="placed" />
        </>
      ) : null}
      {!isStep && node.kind !== 'brick' && isOpen ? (
        <BomChips bom={node.bom} label="BOM" variant="placed" />
      ) : null}
      {hasChildren && isOpen ? (
        <div role="group" className="br-atelier-tree__children">
          {node.children.map((child) => (
            <TreeItem
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedOpId={selectedOpId}
              activeStepId={activeStepId}
              state={state}
              expanded={expanded}
              onToggle={onToggle}
              onSelectOp={onSelectOp}
              onActivateStep={onActivateStep}
              onBrushPart={onBrushPart}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function BrickHierarchyPanel(props: BrickHierarchyPanelProps): ReactElement {
  const roots = useMemo(() => buildBomHierarchy(props.state), [props.state]);
  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const ids = new Set<string>();
    for (const r of roots) {
      ids.add(r.id);
      for (const s of r.children) ids.add(s.id);
    }
    return ids;
  });

  const onToggle = useCallback((id: string): void => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  return (
    <div className="br-atelier-tree__panel">
      <div className="br-atelier-tree__scroll" role="tree" aria-label="Hiérarchie BOM">
        {roots.map((node) => (
          <TreeItem
            key={node.id}
            node={node}
            depth={0}
            selectedOpId={props.state.selectedOpId}
            activeStepId={props.state.activeStepId}
            state={props.state}
            expanded={expanded}
            onToggle={onToggle}
            onSelectOp={props.onSelectOp}
            onActivateStep={props.onActivateStep}
            onBrushPart={props.onBrushPart}
          />
        ))}
      </div>
      <div className="br-atelier-tree__footer">
        {props.onAddStep ? (
          <button type="button" className="br-atelier-chip" onClick={props.onAddStep}>
            <Plus {...LI} /> Nouvelle étape
          </button>
        ) : null}
        {props.setAssemblies && props.setAssemblies.length > 0 ? (
          <div className="br-atelier-tree__assemblies" aria-label="Assemblages du set">
            <p className="br-atelier-label">Assemblages</p>
            <ul className="br-atelier-tree__assembly-list">
              {props.setAssemblies.map((a) => (
                <li key={a.stem}>
                  <button
                    type="button"
                    className={
                      a.active
                        ? 'br-atelier-chip is-active'
                        : 'br-atelier-chip br-atelier-chip--ghost'
                    }
                    onClick={() => props.onSwitchAssembly?.(a.stem)}
                    title={a.stem}
                  >
                    {a.title || a.stem}
                    {a.dirty ? ' ·' : ''}
                  </button>
                </li>
              ))}
            </ul>
            {props.onNewAssembly ? (
              <button type="button" className="br-atelier-chip" onClick={props.onNewAssembly}>
                <Plus {...LI} /> Nouvel assemblage
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
