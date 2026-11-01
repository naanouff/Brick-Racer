/**
 * @file BrickLabBuildPanel.tsx
 * @description brick-lab editor: canvas pose + portals for toolbar / catalog (ED6).
 */

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactElement,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import {
  BRICK_CATALOG,
  fetchLdrawPart,
  getCachedLdrawMesh,
  getPart,
  readStaging,
  registerPartRuntime,
} from '../../racer/hub/brick/catalog';
import { BRICK_GHOST_OPACITY } from '../../racer/hub/brick/brickCatalog';
import {
  gridMinToWorldCenter,
  rotToYawRad,
  type RotDeg,
} from '../../racer/hub/brick/manual/partFootprint';
import { validateManual, type BrickManual } from '../../racer/hub/brick/manual';
import type { BrickRacerHost } from '../../racer/host/startBrickRacerHost';
import {
  BRICK_LAB_VIEWS,
  brickLabViewLabel,
  setBrickLabLeftMouseMode,
  type BrickLabView,
} from '../../racer/levels/brickLab/brickLabCamera';
import {
  applyMcpCommand,
  clearEditorDraft,
  createEmptyEditorState,
  editorStateToManual,
  findOpAtCell,
  findTopOpAtStud,
  isValidManualStem,
  loadEditorDraft,
  manualToEditorState,
  mcpCommandNeedsSceneSync,
  moveEditorBrick,
  placeEditorBrick,
  placeEditorPrefab,
  redoEditor,
  removeEditorBrick,
  rotateEditorBrush,
  rotateSelectedBrick,
  saveEditorDraft,
  screenToStudHit,
  stackHeightUnder,
  undoEditor,
  validateEditorManual,
  type EditorState,
  type EditorStepNode,
  type EditorTool,
} from '../../racer/levels/brickLab/editor';
import {
  PREFAB_CATEGORIES,
  type PrefabCategory,
} from '../../racer/hub/brick/manual/manualSchema';
import {
  assemblyBounds,
  listPrefabs,
  listPrefabsFromManuals,
  type PrefabEntry,
} from '../../racer/hub/brick/manuals/prefabIndex';
import {
  getBrickManual,
  isBrickManualId,
  setEditingManualStem,
} from '../../racer/hub/brick/manuals/registry';
import { BrickPrefabPanel } from './BrickPrefabPanel';

import {
  Focus,
  Hand,
  Layers,
  MousePointer2,
  Paintbrush,
  PanelLeft,
  RectangleVertical,
  Rotate3d,
  RotateCw,
  Square,
  Undo2,
} from 'lucide-react';
import { LegoColorPicker } from '../atelier/LegoColorPicker';
import { CatalogBrowserPanel } from '../catalog/CatalogBrowserPanel';
import { BrickHierarchyPanel } from './BrickHierarchyPanel';
import '../atelier/atelier.css';

const LI = { size: 16, strokeWidth: 2, 'aria-hidden': true as const };

const VIEW_ICON: Record<BrickLabView, typeof Focus> = {
  orbit: Focus,
  face: RectangleVertical,
  side: PanelLeft,
  top: Square,
};

function chipClass(active: boolean, variant?: 'accent' | 'ghost'): string {
  const parts = ['br-atelier-chip'];
  if (active) parts.push('is-active');
  if (variant === 'accent') parts.push('br-atelier-chip--accent');
  if (variant === 'ghost') parts.push('br-atelier-chip--ghost');
  return parts.join(' ');
}

function cloneStepTree(nodes: readonly EditorStepNode[]): EditorStepNode[] {
  return nodes.map((n) => ({
    id: n.id,
    title: n.title,
    children: cloneStepTree(n.children),
  }));
}

export type BrickLabBuildHandle = {
  newStructure: () => void;
  saveStructure: () => void;
  loadStructure: () => void;
};

export type BrickLabBuildPanelProps = {
  host: BrickRacerHost | null;
  canvas: HTMLCanvasElement | null;
  toolbarHost: RefObject<HTMLElement | null>;
  catalogHost: RefObject<HTMLElement | null>;
  prefabHost: RefObject<HTMLElement | null>;
  hierarchyHost: RefObject<HTMLElement | null>;
  brickLabView: BrickLabView;
  onSelectBrickLabView: (view: BrickLabView) => void;
  onStats?: (line: string | null) => void;
};

export const BrickLabBuildPanel = forwardRef<BrickLabBuildHandle, BrickLabBuildPanelProps>(
  function BrickLabBuildPanel(props, ref): ReactElement | null {
    const {
      host,
      canvas,
      toolbarHost,
      catalogHost,
      prefabHost,
      hierarchyHost,
      brickLabView,
      onSelectBrickLabView,
      onStats,
    } = props;
    const [state, setState] = useState<EditorState>(
      () => loadEditorDraft() ?? createEmptyEditorState('untitled', 'Nouvelle structure')
    );
    const [msg, setMsg] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [loadOpen, setLoadOpen] = useState(false);
    const [loadStems, setLoadStems] = useState<string[]>([]);
    const [loadErr, setLoadErr] = useState<string | null>(null);
    const [saveOpen, setSaveOpen] = useState(false);
    const [saveStem, setSaveStem] = useState('');
    const [saveErr, setSaveErr] = useState<string | null>(null);
    const [saveAsPrefab, setSaveAsPrefab] = useState(false);
    const [savePrefabCategory, setSavePrefabCategory] = useState<PrefabCategory>('autre');
    const [prefabEntries, setPrefabEntries] = useState<PrefabEntry[]>(() => listPrefabs());
    const [hostsReady, setHostsReady] = useState(0);
    const stateRef = useRef(state);
    stateRef.current = state;
    const draftRestoredRef = useRef(state.ops.length > 0 || state.stem !== 'untitled');
    const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const dragOpIdRef = useRef<string | null>(null);
    const dragMovedRef = useRef(false);
    /** LDraw ids already requested for brush ghost (one fetch per part). */
    const ghostFetchRef = useRef<Set<string>>(new Set());
    const brushPrefabManualRef = useRef<BrickManual | null>(null);
    const brushPrefabBoundsRef = useRef<[number, number, number]>([1, 1, 1]);

    useEffect(() => {
      setHostsReady((n) => n + 1);
    }, [toolbarHost, catalogHost, prefabHost, hierarchyHost]);

    const refreshPrefabs = useCallback(async (): Promise<void> => {
      const map = new Map<string, BrickManual>();
      for (const e of listPrefabs()) {
        if (isBrickManualId(e.stem)) map.set(e.stem, getBrickManual(e.stem));
      }
      const list = window.brickRacer?.listBrickManuals;
      const read = window.brickRacer?.readBrickManual;
      if (list && read) {
        const listed = await list();
        if (listed.ok) {
          for (const stem of listed.stems) {
            const res = await read(stem);
            if (!res.ok) continue;
            const checked = validateManual(res.manual);
            if (checked.ok && checked.manual.prefab) {
              map.set(stem, checked.manual);
            }
          }
        }
      }
      setPrefabEntries(listPrefabsFromManuals(map));
    }, []);

    useEffect(() => {
      void refreshPrefabs();
    }, [refreshPrefabs]);

    /** CF2 — reload BC1 staging into runtime catalog on brick-lab mount. */
    useEffect(() => {
      for (const part of readStaging()) {
        registerPartRuntime(part);
      }
    }, []);

    /** ED4 — keep draft + editing stem so save/HMR does not wipe the session. */
    useEffect(() => {
      saveEditorDraft(state);
      setEditingManualStem(state.stem);
    }, [state]);

    useEffect(() => {
      return () => setEditingManualStem(null);
    }, []);

    const onStatsRef = useRef(onStats);
    onStatsRef.current = onStats;

    const syncScene = useCallback(
      (next: EditorState) => {
        if (!host) return;
        if (syncTimer.current) clearTimeout(syncTimer.current);
        syncTimer.current = setTimeout(() => {
          const manual = editorStateToManual(next);
          setBusy(true);
          void host
            .syncBrickLabManual(manual, false)
            .then((stats) => {
              // null = coalesced into an in-flight sync; that call finishes busy/stats.
              if (stats == null) return;
              onStatsRef.current?.(stats);
              setBusy(false);
            })
            .catch((err) => {
              setMsg(err instanceof Error ? err.message : String(err));
              setBusy(false);
            });
        }, 80);
      },
      [host]
    );

    const commit = useCallback(
      (mutate: (s: EditorState) => void) => {
        setState((prev) => {
          const next = {
            ...prev,
            steps: cloneStepTree(prev.steps),
            ops: [...prev.ops],
            undo: [...prev.undo],
            redo: [...prev.redo],
          };
          mutate(next);
          syncScene(next);
          return {
            ...next,
            steps: cloneStepTree(next.steps),
            ops: [...next.ops],
          };
        });
      },
      [syncScene]
    );
    const commitRef = useRef(commit);
    commitRef.current = commit;

    const onNew = useCallback((): void => {
      clearEditorDraft();
      setEditingManualStem(null);
      const next = createEmptyEditorState('untitled', 'Nouvelle structure');
      setState(next);
      syncScene(next);
      setMsg('Nouvelle structure');
    }, [syncScene]);

    /** After remount, push restored draft back into the 3D scene. */
    useEffect(() => {
      if (!host || !draftRestoredRef.current) return;
      draftRestoredRef.current = false;
      syncScene(stateRef.current);
    }, [host, syncScene]);

    const writeStructure = useCallback(
      async (stemRaw: string, asPrefab?: boolean, category?: PrefabCategory): Promise<boolean> => {
        const stem = stemRaw.trim().toLowerCase();
        if (!isValidManualStem(stem) || stem === 'untitled') {
          setSaveErr('Nom invalide ([a-z0-9-]+, pas untitled)');
          setMsg('Nom invalide ([a-z0-9-]+)');
          return false;
        }
        const wantPrefab = asPrefab ?? saveAsPrefab;
        const prefabCat = category ?? savePrefabCategory;
        const nextState: EditorState = {
          ...stateRef.current,
          stem,
          steps: cloneStepTree(stateRef.current.steps),
          ops: [...stateRef.current.ops],
        };
        if (wantPrefab) {
          nextState.prefab = {
            category: prefabCat,
            ...(stateRef.current.prefab?.tags
              ? { tags: [...stateRef.current.prefab.tags] }
              : {}),
          };
        } else {
          delete nextState.prefab;
        }
        const issues = validateEditorManual(nextState);
        if (issues.length) {
          setSaveErr(issues[0]!);
          setMsg(issues[0]!);
          return false;
        }
        const write = window.brickRacer?.writeBrickManual;
        if (!write) {
          const err = 'IPC writeBrickManual indisponible (Electron)';
          setSaveErr(err);
          setMsg(err);
          return false;
        }
        const manual = editorStateToManual(nextState);
        const res = await write(stem, manual);
        if (!res.ok) {
          setSaveErr(res.error ?? 'échec');
          setMsg(res.error ?? 'échec');
          return false;
        }
        stateRef.current = nextState;
        setState(nextState);
        setSaveOpen(false);
        setSaveErr(null);
        setMsg(
          wantPrefab
            ? `Prefab sauvé · ${stem}.manual.json (${prefabCat})`
            : `Structure sauvée · ${stem}.manual.json`
        );
        void refreshPrefabs();
        return true;
      },
      [refreshPrefabs, saveAsPrefab, savePrefabCategory]
    );

    const onSave = useCallback(async (): Promise<void> => {
      const current = stateRef.current;
      const stem = current.stem.trim();
      setSaveAsPrefab(Boolean(current.prefab));
      setSavePrefabCategory(current.prefab?.category ?? 'autre');
      if (!isValidManualStem(stem) || stem === 'untitled') {
        setSaveStem('');
        setSaveErr(null);
        setSaveOpen(true);
        return;
      }
      setSaveStem(stem);
      setSaveErr(null);
      setSaveOpen(true);
    }, []);

    const onLoadMenu = useCallback(async (): Promise<void> => {
      const list = window.brickRacer?.listBrickManuals;
      if (!list) {
        setMsg('IPC listBrickManuals indisponible (Electron)');
        return;
      }
      setLoadErr(null);
      const res = await list();
      if (!res.ok) {
        setLoadErr(res.error);
        setLoadStems([]);
      } else {
        setLoadStems(res.stems);
      }
      setLoadOpen(true);
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        newStructure: onNew,
        saveStructure: () => {
          void onSave();
        },
        loadStructure: () => {
          void onLoadMenu();
        },
      }),
      [onNew, onSave, onLoadMenu]
    );

    const onLoadStem = async (stem: string, confirmReplace = true): Promise<void> => {
      if (confirmReplace && stateRef.current.ops.length > 0) {
        const ok = window.confirm(
          'Remplacer la scène actuelle par ce prefab / manuel ?'
        );
        if (!ok) return;
      }
      const read = window.brickRacer?.readBrickManual;
      if (!read) {
        setMsg('IPC readBrickManual indisponible (Electron)');
        return;
      }
      const res = await read(stem);
      if (!res.ok) {
        setMsg(res.error);
        return;
      }
      const checked = validateManual(res.manual);
      if (!checked.ok) {
        setMsg(
          checked.issues[0]
            ? `${checked.issues[0].path}: ${checked.issues[0].message}`
            : 'manuel invalide'
        );
        return;
      }
      const next = manualToEditorState(checked.manual as BrickManual, stem);
      brushPrefabManualRef.current = null;
      next.brushPrefabStem = null;
      setState(next);
      syncScene(next);
      setLoadOpen(false);
      setMsg(`Structure chargée · ${stem}`);
    };

    const activatePrefabBrush = (entry: PrefabEntry): void => {
      let manual: BrickManual | null = null;
      if (isBrickManualId(entry.stem)) {
        try {
          manual = getBrickManual(entry.stem);
        } catch {
          manual = null;
        }
      }
      if (!manual) {
        void (async () => {
          const read = window.brickRacer?.readBrickManual;
          if (!read) {
            setMsg('Impossible de lire le prefab');
            return;
          }
          const res = await read(entry.stem);
          if (!res.ok) {
            setMsg(res.error);
            return;
          }
          const checked = validateManual(res.manual);
          if (!checked.ok) {
            setMsg('Prefab invalide');
            return;
          }
          brushPrefabManualRef.current = checked.manual;
          brushPrefabBoundsRef.current = assemblyBounds(checked.manual);
          setState((s) => ({
            ...s,
            tool: 'brush',
            brushPrefabStem: entry.stem,
            selectedOpId: null,
          }));
          setMsg(`Pinceau prefab · ${entry.title}`);
        })();
        return;
      }
      brushPrefabManualRef.current = manual;
      brushPrefabBoundsRef.current = assemblyBounds(manual);
      setState((s) => ({
        ...s,
        tool: 'brush',
        brushPrefabStem: entry.stem,
        selectedOpId: null,
      }));
      setMsg(`Pinceau prefab · ${entry.title}`);
    };

    const setTool = (tool: EditorTool): void => {
      setState((s) => ({
        ...s,
        tool,
        selectedOpId: tool === 'select' ? s.selectedOpId : null,
      }));
      dragOpIdRef.current = null;
      const label =
        tool === 'brush'
          ? 'Mode pinceau'
          : tool === 'select'
            ? 'Mode sélection'
            : tool === 'orbit'
              ? 'Mode orbite'
              : 'Mode pan';
      setMsg(label);
    };

    useEffect(() => {
      if (!host) return;
      const mode =
        state.tool === 'orbit' ? 'rotate' : state.tool === 'pan' ? 'pan' : null;
      setBrickLabLeftMouseMode(host.engine, mode);
    }, [host, state.tool]);

    /** LT4 — MCP bus → editorState → scene. */
    useEffect(() => {
      const subscribe = window.brickRacer?.onBrickLabMcpCommand;
      if (!subscribe) return;
      return subscribe(async (cmd) => {
        const working: EditorState = {
          ...stateRef.current,
          steps: cloneStepTree(stateRef.current.steps),
          ops: [...stateRef.current.ops],
          undo: [...stateRef.current.undo],
          redo: [...stateRef.current.redo],
        };
        const type =
          cmd && typeof cmd === 'object' && 'type' in cmd
            ? String((cmd as { type: unknown }).type)
            : '';
        const dryRun =
          cmd && typeof cmd === 'object' && 'dryRun' in cmd
            ? Boolean((cmd as { dryRun?: boolean }).dryRun)
            : false;
        const result = await applyMcpCommand(cmd, {
          levelId: 'brick-lab',
          state: working,
          writeManual: async (stem, manual) => {
            const write = window.brickRacer?.writeBrickManual;
            if (!write) return { ok: false, error: 'writeBrickManual indisponible' };
            return write(stem, manual);
          },
          readManual: async (stem) => {
            const read = window.brickRacer?.readBrickManual;
            if (!read) return { ok: false, error: 'readBrickManual indisponible' };
            const res = await read(stem);
            if (!res.ok) return { ok: false, error: res.error };
            return { ok: true, stem: res.stem, manual: res.manual };
          },
          setView: (view) => {
            onSelectBrickLabView(view);
          },
          mergeBc1Parts: async (staging) => {
            const merge = window.brickRacer?.mergeBc1Parts;
            if (!merge) return { ok: false, error: 'mergeBc1Parts indisponible' };
            return merge(staging);
          },
        });
        stateRef.current = working;
        setState({
          ...working,
          steps: cloneStepTree(working.steps),
          ops: [...working.ops],
          undo: [...working.undo],
          redo: [...working.redo],
        });
        if (result.ok && mcpCommandNeedsSceneSync(type) && !dryRun) {
          syncScene(working);
        }
        const placedN = (result as { placed?: unknown[] }).placed?.length;
        if (
          result.ok &&
          (type === 'place_bricks' ||
            type === 'place_assembly' ||
            type === 'fill_rect' ||
            type === 'wall' ||
            type === 'ring' ||
            type === 'disc' ||
            type === 'column')
        ) {
          setMsg(
            dryRun
              ? `MCP · dryRun · ${String(placedN ?? (result as { placedCount?: number }).placedCount ?? 0)} ok`
              : `MCP · ${type} · ${String(placedN ?? (result as { placedCount?: number }).placedCount ?? 0)} briques`
          );
        } else if (
          result.ok &&
          (type === 'new' ||
            type === 'load' ||
            type === 'save' ||
            type === 'set_view' ||
            type === 'promote_parts' ||
            type === 'promote_bom' ||
            type === 'promote_status')
        ) {
          const reg = (result as { registered?: string[] }).registered;
          setMsg(
            type.startsWith('promote')
              ? `MCP · ${type} · +${String(reg?.length ?? 0)} pièces`
              : `MCP · ${type} · ${working.stem}`
          );
        } else if (!result.ok && result.error) {
          setMsg(`MCP · ${result.error}`);
        }
        return result;
      });
    }, [syncScene, onSelectBrickLabView]);

    useEffect(() => {
      if (!canvas || !host) return;

      const previewGhost = (
        partId: string,
        colorId: string,
        rot: RotDeg,
        sx: number,
        py: number,
        sz: number,
        opacity?: number
      ): void => {
        const part = BRICK_CATALOG.parts.find((p) => p.id === partId);
        if (!part) return;
        const position = gridMinToWorldCenter([0, 0, 0], sx, py, sz, partId, rot);
        const yaw = rotToYawRad(rot);
        const ldrawId = part.ldrawId ?? part.id;
        const look = {
          colorId,
          position,
          yaw,
          partId,
          ...(opacity != null ? { opacity } : {}),
        };
        if (getCachedLdrawMesh(ldrawId)) {
          const mesh = host.previewCatalogMesh({
            key: ldrawId,
            ...look,
          });
          if (mesh.triangleCount > 0) return;
        }
        host.previewCatalogPart({
          footprint: part.footprint,
          ...look,
        });
        if (!ghostFetchRef.current.has(ldrawId)) {
          ghostFetchRef.current.add(ldrawId);
          void fetchLdrawPart(ldrawId, 'ground-center').then((res) => {
            if (!res?.ok) return;
            host.previewCatalogMesh({
              key: ldrawId,
              ...res.source,
              ...look,
            });
          });
        }
      };

      const onMove = (e: PointerEvent): void => {
        const s = stateRef.current;
        if (s.tool === 'orbit' || s.tool === 'pan') {
          host.clearCatalogPreview();
          return;
        }
        const dragId = dragOpIdRef.current;

        if (s.tool === 'select' && dragId && (e.buttons & 1) === 1) {
          const op = s.ops.find((o) => o.id === dragId);
          if (!op) return;
          const rot = (op.rot ?? 0) as 0 | 90 | 180 | 270;
          const planePy = s.autoStack ? op.at[1] : s.layerPy;
          const hit = screenToStudHit(
            host.engine,
            canvas,
            e.clientX,
            e.clientY,
            planePy,
            op.part,
            rot
          );
          if (!hit) return;
          const others = s.ops.filter((o) => o.id !== dragId);
          const py = s.autoStack
            ? stackHeightUnder(others, op.part, hit.sx, hit.sz, rot)
            : s.layerPy;
          previewGhost(op.part, op.color, rot, hit.sx, py, hit.sz);
          if (hit.sx !== op.at[0] || py !== op.at[1] || hit.sz !== op.at[2]) {
            const firstStep = !dragMovedRef.current;
            dragMovedRef.current = true;
            commitRef.current((st) => {
              moveEditorBrick(st, dragId, hit.sx, py, hit.sz, firstStep);
            });
          }
          return;
        }

        if (s.tool === 'select') {
          const selected = s.selectedOpId
            ? s.ops.find((o) => o.id === s.selectedOpId)
            : null;
          if (selected) {
            const rot = (selected.rot ?? 0) as 0 | 90 | 180 | 270;
            previewGhost(
              selected.part,
              selected.color,
              rot,
              selected.at[0],
              selected.at[1],
              selected.at[2]
            );
          } else {
            host.clearCatalogPreview();
          }
          return;
        }

        const planePy = s.autoStack ? Math.max(0, s.layerPy) : s.layerPy;
        if (s.tool === 'brush' && s.brushPrefabStem && brushPrefabManualRef.current) {
          const hit = screenToStudHit(
            host.engine,
            canvas,
            e.clientX,
            e.clientY,
            planePy,
            '3005',
            0
          );
          if (!hit) {
            host.clearCatalogPreview();
            return;
          }
          const bounds = brushPrefabBoundsRef.current;
          const dry = placeEditorPrefab(
            {
              ...s,
              ops: s.ops,
              steps: s.steps,
              undo: [],
              redo: [],
            },
            brushPrefabManualRef.current,
            [hit.sx, planePy, hit.sz],
            undefined,
            true
          );
          const colorId = dry.ok ? 'lime' : 'red';
          host.previewCatalogPart({
            footprint: bounds,
            colorId,
            position: gridMinToWorldCenter([0, 0, 0], hit.sx, planePy, hit.sz, '3005', 0),
            yaw: 0,
            partId: 'prefab-bounds',
            opacity: BRICK_GHOST_OPACITY,
          });
          return;
        }
        const hit = screenToStudHit(
          host.engine,
          canvas,
          e.clientX,
          e.clientY,
          planePy,
          s.partId,
          s.rot
        );
        if (!hit) {
          host.clearCatalogPreview();
          return;
        }
        const py = s.autoStack
          ? stackHeightUnder(s.ops, s.partId, hit.sx, hit.sz, s.rot)
          : s.layerPy;
        previewGhost(s.partId, s.colorId, s.rot, hit.sx, py, hit.sz, BRICK_GHOST_OPACITY);
      };

      const onDown = (e: PointerEvent): void => {
        const s = stateRef.current;
        if (s.tool === 'orbit' || s.tool === 'pan') return;
        if (e.button !== 0 && e.button !== 2) return;
        e.preventDefault();
        const probePy = s.autoStack ? 0 : s.layerPy;
        const hit = screenToStudHit(
          host.engine,
          canvas,
          e.clientX,
          e.clientY,
          probePy,
          s.partId,
          s.rot
        );
        if (!hit) return;

        if (s.tool === 'select') {
          if (e.button === 2) {
            const under = findTopOpAtStud(s.ops, hit.sx, hit.sz);
            if (under && under.id === s.selectedOpId) {
              commitRef.current((st) => {
                removeEditorBrick(st, under.id);
              });
            } else {
              setState((st) => ({ ...st, selectedOpId: null }));
              host.clearCatalogPreview();
            }
            return;
          }
          const under = findTopOpAtStud(s.ops, hit.sx, hit.sz);
          dragOpIdRef.current = under?.id ?? null;
          dragMovedRef.current = false;
          setState((st) => ({ ...st, selectedOpId: under?.id ?? null }));
          if (under) {
            setMsg(`Sélection · ${under.part}`);
          }
          return;
        }

        if (e.button === 2) {
          const py = s.autoStack
            ? Math.max(0, stackHeightUnder(s.ops, s.partId, hit.sx, hit.sz, s.rot) - 1)
            : s.layerPy;
          const under = findOpAtCell(s.ops, hit.sx, py, hit.sz);
          if (under) {
            commitRef.current((st) => {
              removeEditorBrick(st, under.id);
            });
          }
          return;
        }
        if (e.altKey) {
          const under = findTopOpAtStud(s.ops, hit.sx, hit.sz);
          if (under) {
            setState((st) => ({
              ...st,
              partId: under.part,
              colorId: under.color,
              rot: under.rot ?? 0,
            }));
          }
          return;
        }
        if (s.brushPrefabStem && brushPrefabManualRef.current) {
          const planePy = s.autoStack ? Math.max(0, s.layerPy) : s.layerPy;
          commitRef.current((st) => {
            const res = placeEditorPrefab(
              st,
              brushPrefabManualRef.current!,
              [hit.sx, planePy, hit.sz],
              brushPrefabManualRef.current!.title ?? s.brushPrefabStem ?? undefined
            );
            if (!res.ok) setMsg(res.error === 'collision' ? 'Prefab : collision' : res.error ?? 'Pose refusée');
            else setMsg(`Prefab posé · ${res.placed.length} briques`);
          });
          return;
        }
        const py = s.autoStack
          ? stackHeightUnder(s.ops, s.partId, hit.sx, hit.sz, s.rot)
          : s.layerPy;
        commitRef.current((st) => {
          const placed = placeEditorBrick(st, hit.sx, py, hit.sz);
          if (!placed) setMsg('Emplacement occupé');
        });
      };

      const onUp = (): void => {
        dragOpIdRef.current = null;
        dragMovedRef.current = false;
      };

      const onKey = (e: KeyboardEvent): void => {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (e.key === 'v' || e.key === 'V') {
          setTool('select');
          return;
        }
        if (e.key === 'b' || e.key === 'B') {
          setTool('brush');
          return;
        }
        if (e.key === 'c' || e.key === 'C') {
          setTool('orbit');
          return;
        }
        if (e.key === 'h' || e.key === 'H') {
          setTool('pan');
          return;
        }
        if (e.key === 'r' || e.key === 'R') {
          const s = stateRef.current;
          if (s.tool === 'orbit' || s.tool === 'pan') return;
          if (s.tool === 'select' && s.selectedOpId) {
            commitRef.current((st) => {
              rotateSelectedBrick(st);
            });
          } else {
            commitRef.current((st) => {
              rotateEditorBrush(st);
            });
          }
        } else if (e.key === 'Delete' || e.key === 'Backspace') {
          const s = stateRef.current;
          if (s.tool === 'select' && s.selectedOpId) {
            e.preventDefault();
            const id = s.selectedOpId;
            commitRef.current((st) => {
              removeEditorBrick(st, id);
            });
          }
        } else if (e.key === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey) {
          e.preventDefault();
          commitRef.current((st) => {
            undoEditor(st);
          });
        } else if (
          (e.key === 'y' && (e.ctrlKey || e.metaKey)) ||
          (e.key === 'z' && e.shiftKey && (e.ctrlKey || e.metaKey))
        ) {
          e.preventDefault();
          commitRef.current((st) => {
            redoEditor(st);
          });
        } else if (e.key === 'PageUp') {
          commitRef.current((st) => {
            st.autoStack = false;
            st.layerPy = Math.max(0, st.layerPy + (e.shiftKey ? 3 : 1));
          });
        } else if (e.key === 'PageDown') {
          commitRef.current((st) => {
            st.autoStack = false;
            st.layerPy = Math.max(0, st.layerPy - (e.shiftKey ? 3 : 1));
          });
        }
      };

      const onContext = (e: Event): void => {
        if (stateRef.current.tool === 'orbit' || stateRef.current.tool === 'pan') return;
        e.preventDefault();
      };

      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('pointerup', onUp);
      canvas.addEventListener('pointercancel', onUp);
      canvas.addEventListener('contextmenu', onContext);
      window.addEventListener('keydown', onKey);
      return () => {
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('pointercancel', onUp);
        canvas.removeEventListener('contextmenu', onContext);
        window.removeEventListener('keydown', onKey);
        setBrickLabLeftMouseMode(host.engine, null);
      };
    }, [canvas, host]);

    void hostsReady;
    const toolbarEl = toolbarHost.current;
    const catalogEl = catalogHost.current;
    const hierarchyEl = hierarchyHost.current;

    const hierarchy = (
      <BrickHierarchyPanel
        state={state}
        onSelectOp={(opId) => {
          const part = opId
            ? stateRef.current.ops.find((o) => o.id === opId)?.part
            : null;
          setState((st) => ({
            ...st,
            tool: 'select',
            selectedOpId: opId,
          }));
          setMsg(opId ? `sel ${part ?? '?'}` : 'sélection vidée');
        }}
      />
    );

    const toolbar = (
      <div className="br-brick-toolbar" role="toolbar" aria-label="Outils brick-lab">
        <div className="br-atelier-chips" role="group" aria-label="Mode">
          <button
            type="button"
            className={chipClass(state.tool === 'select')}
            title="Sélection / déplacement (V)"
            onClick={() => setTool('select')}
          >
            <MousePointer2 {...LI} /> Sélection
          </button>
          <button
            type="button"
            className={chipClass(state.tool === 'brush')}
            title="Pinceau (B)"
            onClick={() => setTool('brush')}
          >
            <Paintbrush {...LI} /> Pinceau
          </button>
          <button
            type="button"
            className={chipClass(state.tool === 'orbit')}
            title="Orbite caméra (C)"
            onClick={() => setTool('orbit')}
          >
            <Rotate3d {...LI} /> Orbite
          </button>
          <button
            type="button"
            className={chipClass(state.tool === 'pan')}
            title="Pan caméra (H)"
            onClick={() => setTool('pan')}
          >
            <Hand {...LI} /> Pan
          </button>
        </div>
        <span className="br-brick-toolbar__sep" aria-hidden="true" />
        <div className="br-atelier-chips" role="group" aria-label="Vue">
          {BRICK_LAB_VIEWS.map((view) => {
            const Icon = VIEW_ICON[view];
            return (
              <button
                key={view}
                type="button"
                className={chipClass(view === brickLabView)}
                disabled={view === brickLabView}
                onClick={() => onSelectBrickLabView(view)}
              >
                <Icon {...LI} /> {brickLabViewLabel(view)}
              </button>
            );
          })}
        </div>
        <span className="br-brick-toolbar__sep" aria-hidden="true" />
        {state.tool === 'brush' ? (
          <button
            type="button"
            className={chipClass(state.autoStack)}
            onClick={() => setState((s) => ({ ...s, autoStack: !s.autoStack }))}
          >
            <Layers {...LI} /> Empile
          </button>
        ) : null}
        <button
          type="button"
          className={chipClass(false)}
          onClick={() =>
            commit((st) => {
              if (st.tool === 'select' && st.selectedOpId) rotateSelectedBrick(st);
              else rotateEditorBrush(st);
            })
          }
        >
          <RotateCw {...LI} />{' '}
          {state.tool === 'select' && state.selectedOpId
            ? ((state.ops.find((o) => o.id === state.selectedOpId)?.rot ?? 0) as number)
            : state.rot}
          °
        </button>
        <button
          type="button"
          className={chipClass(false, 'ghost')}
          onClick={() =>
            commit((st) => {
              undoEditor(st);
            })
          }
        >
          <Undo2 {...LI} /> Annuler
        </button>
        <span className="br-brick-toolbar__meta">
          {state.tool === 'select'
            ? state.selectedOpId
              ? `sel ${state.ops.find((o) => o.id === state.selectedOpId)?.part ?? '?'}`
              : 'aucune sélection'
            : state.tool === 'orbit'
              ? 'orbite'
              : state.tool === 'pan'
                ? 'pan'
                : state.brushPrefabStem
                  ? `prefab ${state.brushPrefabStem} (rot 0)`
                  : `${state.autoStack ? 'auto' : `${state.layerPy}P`} · ${state.partId}`}
          {' · '}
          {state.ops.length}
        </span>
        {state.tool === 'brush' ? (
          <LegoColorPicker
            value={state.colorId}
            allowedMaterials={getPart(state.partId)?.allowedMaterials}
            onChange={(id) => setState((s) => ({ ...s, colorId: id }))}
          />
        ) : null}
        {msg ? <span className="br-brick-toolbar__msg">{msg}</span> : null}
        {busy ? <span className="br-brick-toolbar__msg">Sync…</span> : null}
      </div>
    );

    const catalog = (
      <div className="br-brick-catalog">
        <header className="br-brick-catalog__head">
          <h2 className="br-atelier-drawer__title">Catalogue</h2>
          <p className="br-atelier-meta">
            pinceau <b>{state.brushPrefabStem ? `prefab:${state.brushPrefabStem}` : state.partId}</b>
          </p>
        </header>
        <CatalogBrowserPanel
          host={host}
          embedded
          pickerMode
          onUsePart={(part) => {
            registerPartRuntime({
              id: part.id,
              name: part.name,
              category: part.category,
              footprint: part.footprint,
              mesh: { status: 'box' },
              ...(part.ldrawId ? { ldrawId: part.ldrawId } : {}),
            });
            brushPrefabManualRef.current = null;
            setState((s) => ({
              ...s,
              tool: 'brush',
              partId: part.id,
              brushPrefabStem: null,
              selectedOpId: null,
            }));
            setMsg(`Pinceau · ${part.id}`);
          }}
        />
      </div>
    );

    const prefabPanel = (
      <BrickPrefabPanel
        entries={prefabEntries}
        activeStem={state.brushPrefabStem}
        onBrush={activatePrefabBrush}
        onEdit={(entry) => {
          void onLoadStem(entry.stem, true);
        }}
      />
    );

    const loadDialog = loadOpen ? (
      <div className="br-build__dialog br-build__dialog--overlay" role="dialog" aria-modal="true">
        <div className="br-build__dialog-card">
          <p className="br-atelier-label">Charger la structure</p>
          {loadErr ? <p className="br-catalog__error">{loadErr}</p> : null}
          {loadStems.length === 0 && !loadErr ? (
            <p className="br-atelier-empty">Aucun fichier .manual.json</p>
          ) : (
            <ul className="br-build__dialog-list">
              {loadStems.map((stem) => (
                <li key={stem}>
                  <button
                    type="button"
                    className="br-build__dialog-item"
                    onClick={() => void onLoadStem(stem)}
                  >
                    {stem}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className={chipClass(false, 'ghost')} onClick={() => setLoadOpen(false)}>
            Fermer
          </button>
        </div>
      </div>
    ) : null;

    const saveDialog = saveOpen ? (
      <div className="br-build__dialog br-build__dialog--overlay" role="dialog" aria-modal="true">
        <div className="br-build__dialog-card">
          <p className="br-atelier-label">Enregistrer la structure</p>
          <label className="br-atelier-field">
            <span className="br-atelier-label">Nom (a-z, 0-9, -)</span>
            <input
              className="br-atelier-input"
              type="text"
              autoFocus
              value={saveStem}
              placeholder="ma-structure"
              spellCheck={false}
              onChange={(e) => {
                setSaveStem(e.target.value);
                setSaveErr(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void writeStructure(saveStem, saveAsPrefab, savePrefabCategory);
                }
                if (e.key === 'Escape') setSaveOpen(false);
              }}
            />
          </label>
          <label className="br-atelier-field" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={saveAsPrefab}
              onChange={(e) => setSaveAsPrefab(e.target.checked)}
            />
            <span className="br-atelier-label" style={{ margin: 0 }}>
              Prefab (apparaît dans l’onglet Prefab)
            </span>
          </label>
          {saveAsPrefab ? (
            <label className="br-atelier-field">
              <span className="br-atelier-label">Catégorie</span>
              <select
                className="br-atelier-input"
                value={savePrefabCategory}
                onChange={(e) => setSavePrefabCategory(e.target.value as PrefabCategory)}
              >
                {PREFAB_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {saveErr ? <p className="br-catalog__error">{saveErr}</p> : null}
          <div className="br-build__dialog-actions">
            <button
              type="button"
              className={chipClass(true, 'accent')}
              onClick={() => void writeStructure(saveStem, saveAsPrefab, savePrefabCategory)}
            >
              Sauver
            </button>
            <button
              type="button"
              className={chipClass(false, 'ghost')}
              onClick={() => {
                setSaveOpen(false);
                setSaveErr(null);
              }}
            >
              Annuler
            </button>
          </div>
        </div>
      </div>
    ) : null;

    const prefabEl = prefabHost.current;
    return (
      <>
        {toolbarEl ? createPortal(toolbar, toolbarEl) : null}
        {catalogEl ? createPortal(catalog, catalogEl) : null}
        {prefabEl ? createPortal(prefabPanel, prefabEl) : null}
        {hierarchyEl ? createPortal(hierarchy, hierarchyEl) : null}
        {loadDialog ? createPortal(loadDialog, document.body) : null}
        {saveDialog ? createPortal(saveDialog, document.body) : null}
      </>
    );
  }
);
