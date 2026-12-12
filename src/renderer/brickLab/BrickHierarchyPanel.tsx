/**
 * @file BrickHierarchyPanel.tsx
 * @description Read-only BOM hierarchy tree for brick-lab (HV6).
 */

import { useCallback, useState, type KeyboardEvent, type ReactElement } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import {
  buildBomHierarchy,
  type BomNode,
} from '../../racer/levels/brickLab/editor/bomHierarchy';
import type { EditorState } from '../../racer/levels/brickLab/editor/editorState';
import '../atelier/atelier.css';

const LI = { size: 14, strokeWidth: 2, 'aria-hidden': true as const };

export type BrickHierarchyPanelProps = {
  state: EditorState;
  onSelectOp: (opId: string | null) => void;
};

function BomChips({ bom }: { bom: BomNode['bom'] }): ReactElement | null {
  if (bom.length === 0) return null;
  return (
    <ul className="br-atelier-bom" aria-label="BOM">
      {bom.slice(0, 12).map((e) => (
        <li key={`${e.part}|${e.color}`} className="br-atelier-bom__chip" title={`${e.part} · ${e.color}`}>
          <span className="br-atelier-bom__qty">{e.qty}×</span>
          <span className="br-atelier-bom__part">{e.part}</span>
          <span className="br-atelier-bom__color">{e.color}</span>
        </li>
      ))}
      {bom.length > 12 ? (
        <li className="br-atelier-bom__more">+{bom.length - 12}</li>
      ) : null}
    </ul>
  );
}

function TreeItem(props: {
  node: BomNode;
  depth: number;
  selectedOpId: string | null;
  expanded: Set<string>;
  onToggle: (id: string) => void;
  onSelectOp: (opId: string | null) => void;
}): ReactElement {
  const { node, depth, selectedOpId, expanded, onToggle, onSelectOp } = props;
  const hasChildren = node.children.length > 0;
  const isOpen = expanded.has(node.id);
  const isBrick = node.kind === 'brick';
  const selected = isBrick && node.opId != null && node.opId === selectedOpId;

  const onActivate = (): void => {
    if (isBrick) {
      onSelectOp(node.opId ?? null);
      return;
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
      ]
        .filter(Boolean)
        .join(' ')}
      role="treeitem"
      aria-expanded={hasChildren ? isOpen : undefined}
      aria-selected={selected}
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
        {node.kind !== 'brick' ? (
          <span className="br-atelier-tree__badge">{node.count}</span>
        ) : null}
      </div>
      {node.kind !== 'brick' && isOpen ? <BomChips bom={node.bom} /> : null}
      {hasChildren && isOpen ? (
        <div role="group" className="br-atelier-tree__children">
          {node.children.map((child) => (
            <TreeItem
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedOpId={selectedOpId}
              expanded={expanded}
              onToggle={onToggle}
              onSelectOp={onSelectOp}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function BrickHierarchyPanel(props: BrickHierarchyPanelProps): ReactElement {
  const roots = buildBomHierarchy(props.state);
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
            expanded={expanded}
            onToggle={onToggle}
            onSelectOp={props.onSelectOp}
          />
        ))}
      </div>
    </div>
  );
}
