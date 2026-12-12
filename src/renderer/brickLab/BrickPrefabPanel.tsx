/**
 * @file BrickPrefabPanel.tsx
 * @description Prefab tab — same list / grid listing as the part catalog (thumbs).
 */

import { useMemo, useState, type ReactElement } from 'react';
import { LayoutGrid, LayoutList, Plus } from 'lucide-react';
import {
  PREFAB_CATEGORIES,
  type PrefabCategory,
} from '../../racer/hub/brick/manual/manualSchema';
import {
  filterPrefabs,
  type PrefabEntry,
} from '../../racer/hub/brick/manuals/prefabIndex';
import { brickManualOverlayUrl } from '../../racer/hub/brick/manuals/registry';

const LI = { size: 15, strokeWidth: 2, 'aria-hidden': true as const };
const ROW_H = 36;

const CAT_LABEL: Record<PrefabCategory | 'all', string> = {
  all: 'Tous',
  plante: 'Plante',
  maison: 'Maison',
  batiment: 'Bâtiment',
  minifigure: 'Minifig',
  vehicule: 'Véhicule',
  decor: 'Décor',
  autre: 'Autre',
};

type ViewMode = 'list' | 'grid';

function chipClass(active: boolean): string {
  return active ? 'br-atelier-chip is-active' : 'br-atelier-chip';
}

export type BrickPrefabPanelProps = {
  entries: readonly PrefabEntry[];
  activeStem: string | null;
  onBrush: (entry: PrefabEntry) => void;
  onEdit: (entry: PrefabEntry) => void;
  /** Start an empty user prefab (PS store — no shipped prefabs). */
  onNewPrefab?: () => void;
};

function PrefabThumb(props: { stem: string; title: string }): ReactElement {
  const src = brickManualOverlayUrl(props.stem);
  if (!src) {
    return <span className="br-catalog__row-thumb br-catalog__row-thumb--empty" aria-hidden />;
  }
  return <img className="br-catalog__row-thumb" src={src} alt="" loading="lazy" />;
}

export function BrickPrefabPanel(props: BrickPrefabPanelProps): ReactElement {
  const { entries, activeStem, onBrush, onEdit, onNewPrefab } = props;
  const [category, setCategory] = useState<PrefabCategory | 'all'>('all');
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedStem, setSelectedStem] = useState<string | null>(activeStem);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: entries.length };
    for (const c of PREFAB_CATEGORIES) map[c] = 0;
    for (const e of entries) map[e.category] = (map[e.category] ?? 0) + 1;
    return map;
  }, [entries]);

  const filtered = useMemo(
    () => filterPrefabs(entries, { category, query }),
    [entries, category, query]
  );

  const selected =
    filtered.find((e) => e.stem === selectedStem) ??
    filtered.find((e) => e.stem === activeStem) ??
    null;

  return (
    <div className="br-atelier-prefab br-catalog br-catalog--embedded" aria-label="Catalogue prefab">
      <div className="br-catalog__filters">
        <label className="br-atelier-field">
          <span className="br-atelier-label">Recherche</span>
          <input
            className="br-atelier-input"
            type="search"
            value={query}
            placeholder="titre, stem ou tag…"
            aria-label="Recherche prefab"
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="br-catalog__iconbar" role="group" aria-label="Vue">
          <button
            type="button"
            className={`${chipClass(viewMode === 'list')} br-atelier-chip--icon`}
            title="Liste"
            aria-label="Liste"
            aria-pressed={viewMode === 'list'}
            onClick={() => setViewMode('list')}
          >
            <LayoutList {...LI} />
          </button>
          <button
            type="button"
            className={`${chipClass(viewMode === 'grid')} br-atelier-chip--icon`}
            title="Grille"
            aria-label="Grille"
            aria-pressed={viewMode === 'grid'}
            onClick={() => setViewMode('grid')}
          >
            <LayoutGrid {...LI} />
          </button>
        </div>
      </div>

      <div className="br-atelier-chips" role="group" aria-label="Actions prefab">
        {onNewPrefab ? (
          <button type="button" className="br-atelier-chip br-atelier-chip--accent" onClick={onNewPrefab}>
            <Plus {...LI} /> Nouveau prefab
          </button>
        ) : null}
      </div>

      <div className="br-atelier-chips" role="group" aria-label="Catégorie prefab">
        {(['all', ...PREFAB_CATEGORIES] as const).map((c) => (
          <button
            key={c}
            type="button"
            className={chipClass(c === category)}
            onClick={() => setCategory(c)}
          >
            {CAT_LABEL[c]}
            <span className="br-atelier-meta"> {counts[c] ?? 0}</span>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="br-atelier-empty">
          {category === 'all'
            ? 'Aucun prefab — créez-en un avec « Nouveau prefab », puis sauvegardez.'
            : `Aucun prefab ${CAT_LABEL[category]} — créez-en un et choisissez cette catégorie à la sauvegarde.`}
        </p>
      ) : viewMode === 'grid' ? (
        <div className="br-catalog__grid" role="listbox" aria-label="Prefabs">
          {filtered.map((entry) => {
            const active = entry.stem === (selected?.stem ?? activeStem);
            const src = brickManualOverlayUrl(entry.stem);
            return (
              <button
                key={entry.stem}
                type="button"
                role="option"
                aria-selected={active}
                className={active ? 'br-catalog__cell is-active' : 'br-catalog__cell'}
                title={entry.title}
                aria-label={entry.title}
                onClick={() => setSelectedStem(entry.stem)}
              >
                {src ? (
                  <img src={src} alt="" loading="lazy" />
                ) : (
                  <span className="br-catalog__cell-fallback" aria-hidden>
                    {entry.title.slice(0, 2)}
                  </span>
                )}
                <span className="br-catalog__cell-id">{entry.category}</span>
                <span className="br-catalog__cell-tip">{entry.title}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="br-catalog__list" role="listbox" aria-label="Prefabs">
          <div style={{ height: filtered.length * ROW_H, position: 'relative' }}>
            {filtered.map((entry, idx) => {
              const active = entry.stem === (selected?.stem ?? activeStem);
              return (
                <button
                  key={entry.stem}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={active ? 'br-catalog__row br-catalog__row--active' : 'br-catalog__row'}
                  style={{ top: idx * ROW_H, height: ROW_H - 2 }}
                  onClick={() => setSelectedStem(entry.stem)}
                >
                  <PrefabThumb stem={entry.stem} title={entry.title} />
                  <span className="br-catalog__id">{entry.category}</span>
                  <span className="br-catalog__name">{entry.title}</span>
                  <span className="br-catalog__badge">
                    {entry.brickCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {selected ? (
        <div className="br-catalog__detail">
          <p className="br-catalog__detail-title">{selected.title}</p>
          <p className="br-atelier-meta">
            {selected.category} · {selected.brickCount} briques · {selected.size[0]}×
            {selected.size[1]}×{selected.size[2]}
          </p>
          <div className="br-atelier-chips">
            <button
              type="button"
              className="br-atelier-chip br-atelier-chip--accent"
              onClick={() => onBrush(selected)}
            >
              Pinceau
            </button>
            <button type="button" className="br-atelier-chip" onClick={() => onEdit(selected)}>
              Modifier
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
