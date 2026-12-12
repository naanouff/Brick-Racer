/**
 * @file BrickLabBuildPanel.tsx
 * @description brick-lab editor: canvas pose + portals for toolbar / catalog (ED6).
 */

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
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
  upsertStaging,
} from '../../racer/hub/brick/catalog';
import { BRICK_GHOST_OPACITY } from '../../racer/hub/brick/brickCatalog';
import {
  gridMinToWorldCenter,
  rotToYawRad,
  type RotDeg,
} from '../../racer/hub/brick/manual/partFootprint';
import {
  brushGhostLook,
  clutchCount,
  LOOSE_GHOST_STATUS,
} from '../../racer/hub/brick/manual/studClutch';
import { validateManual, type BrickManual } from '../../racer/hub/brick/manual';
import type { BrickRacerHost } from '../../racer/host/startBrickRacerHost';
import {
  BRICK_LAB_VIEWS,
  brickLabViewLabel,
  setBrickLabLeftMouseMode,
  type BrickLabView,
} from '../../racer/levels/brickLab/brickLabCamera';
import {
  addAssemblyToSet,
  addEditorStep,
  addPartToActiveStepPartsList,
  applyMcpCommand,
  checkpointSet,
  clearEditorDraft,
  createEmptyEditorState,
  createSetSession,
  editorStateToManual,
  buildOccupancy,
  findOpAtCell,
  findTopOpAtStud,
  footprintCollides,
  isValidManualStem,
  loadEditorDraft,
  makeSetAssemblyStem,
  manualToEditorState,
  markAssemblyDirty,
  mcpCommandNeedsSceneSync,
  moveEditorBrick,
  placeEditorBrick,
  placeEditorPrefab,
  redoEditor,
  removeEditorBrick,
  resolveSnapPlanePy,
  rotateEditorBrush,
  setActiveStepId,
  setIdFromStem,
  studGridBrushFromPart,
  type StudGridBrush,
  switchAssembly,
  rotateSelectedBrick,
  saveEditorDraft,
  screenToStudHit,
  screenToStudRay,
  type SetSession,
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
import {
  readBrickLabStudGrid,
  writeBrickLabStudGrid,
} from '../../racer/hub/brick/manuals/labPrefs';
import { applyStudGrid, ensureStudGridOverlay } from '../../racer/levels/brickLab/studGridView';
import { BrickPrefabPanel } from './BrickPrefabPanel';

import {
  Focus,
  Grid3x3,
  Hand,
  Layers,
  MousePointer2,
  Paintbrush,
  PanelLeft,
  RectangleVertical,
  Rotate3d,
  RotateCw,
  Settings,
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

function chipClass(
  active: boolean,
  variant?: 'accent' | 'ghost' | 'icon' | 'icon-label'
): string {
  const parts = ['br-atelier-chip'];
  if (active) parts.push('is-active');
  if (variant === 'accent') parts.push('br-atelier-chip--accent');
  if (variant === 'ghost') parts.push('br-atelier-chip--ghost');
  if (variant === 'icon') parts.push('br-atelier-chip--icon');
  if (variant === 'icon-label') {
    parts.push('br-atelier-chip--icon');
    parts.push('br-atelier-chip--icon-label');
  }
  return parts.join(' ');
}

function cloneStepTree(nodes: readonly EditorStepNode[]): EditorStepNode[] {
  return nodes.map((n) => ({
    id: n.id,
    title: n.title,
    ...(n.partsList?.length
      ? { partsList: n.partsList.map((e) => ({ ...e })) }
      : {}),
    children: cloneStepTree(n.children),
  }));
}

function findStepNode(nodes: readonly EditorStepNode[], id: string): EditorStepNode | null {
  for (const n of nodes) {
    if (n.id === id) return n;
    const child = findStepNode(n.children, id);
    if (child) return child;
  }
  return null;
}

export type BrickLabBuildHandle = {
  newStructure: () => void;
  saveStructure: () => void;
  loadStructure: () => void;
  checkpointSet: () => void;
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
    const [prefsOpen, setPrefsOpen] = useState(false);
    const [prefsDir, setPrefsDir] = useState('');
    const [prefsDefaultDir, setPrefsDefaultDir] = useState('');
    const [prefsCustom, setPrefsCustom] = useState(false);
    const [prefsErr, setPrefsErr] = useState<string | null>(null);
    const [prefabEntries, setPrefabEntries] = useState<PrefabEntry[]>(() => listPrefabs());
    const [studGridOn, setStudGridOn] = useState(() => readBrickLabStudGrid());
    const studGridOnRef = useRef(studGridOn);
    studGridOnRef.current = studGridOn;
    const gridAimRef = useRef<StudGridBrush | null>(null);
    const [looseHint, setLooseHint] = useState(false);
    const [hostsReady, setHostsReady] = useState(0);
    const [filterToStepParts, setFilterToStepParts] = useState(false);
    const [setSession, setSetSession] = useState<SetSession | null>(() => {
      const sid = setIdFromStem(state.stem);
      if (!sid) return null;
      const session = createSetSession(sid);
      addAssemblyToSet(session, {
        stem: state.stem,
        title: state.title,
        state,
        dirty: false,
      });
      return session;
    });
    const setSessionRef = useRef(setSession);
    setSessionRef.current = setSession;
    const stateRef = useRef(state);
    stateRef.current = state;

    const touchSetDirty = useCallback((): void => {
      const session = setSessionRef.current;
      const stem = stateRef.current.stem;
      if (!session) return;
      const slot = session.assemblies.find((a) => a.stem === stem);
      if (slot) slot.state = stateRef.current;
      markAssemblyDirty(session, stem);
      setSetSession({ ...session, assemblies: [...session.assemblies] });
    }, []);

    const ensureSetSessionForStem = useCallback((next: EditorState): SetSession | null => {
      const sid = setIdFromStem(next.stem);
      if (!sid) {
        setSessionRef.current = null;
        setSetSession(null);
        return null;
      }
      const prev = setSessionRef.current;
      const session = prev && prev.setId === sid ? prev : createSetSession(sid);
      addAssemblyToSet(session, {
        stem: next.stem,
        title: next.title,
        state: next,
        dirty: false,
      });
      session.activeStem = next.stem;
      const snapshot = { ...session, assemblies: [...session.assemblies] };
      setSessionRef.current = snapshot;
      setSetSession(snapshot);
      return snapshot;
    }, []);
    /** Skip one dirty mark after load / new / checkpoint restore. */
    const skipDirtyRef = useRef(true);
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
      const list = window.brickRacer?.listBrickPrefabs;
      const read = window.brickRacer?.readBrickPrefab;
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

    const applyPrefsSnapshot = useCallback(
      (snap: { prefabDir: string; defaultPrefabDir: string; isCustom: boolean }) => {
        setPrefsDir(snap.prefabDir);
        setPrefsDefaultDir(snap.defaultPrefabDir);
        setPrefsCustom(snap.isCustom);
        setPrefsErr(null);
      },
      []
    );

    const openPrefs = useCallback(async (): Promise<void> => {
      setPrefsOpen(true);
      setPrefsErr(null);
      const get = window.brickRacer?.getBrickLabPrefs;
      if (!get) {
        setPrefsErr('Préférences indisponibles (hors Electron)');
        return;
      }
      try {
        applyPrefsSnapshot(await get());
      } catch (err) {
        setPrefsErr(err instanceof Error ? err.message : String(err));
      }
    }, [applyPrefsSnapshot]);

    const onBrowsePrefabDir = useCallback(async (): Promise<void> => {
      const browse = window.brickRacer?.browseBrickPrefabDir;
      if (!browse) {
        setPrefsErr('Parcourir indisponible (hors Electron)');
        return;
      }
      try {
        const res = await browse();
        if (!res.ok) {
          if (!('canceled' in res && res.canceled)) {
            setPrefsErr(res.error ?? 'Parcourir échoué');
          }
          return;
        }
        applyPrefsSnapshot(res);
        await refreshPrefabs();
        setMsg(`Dossier prefabs · ${res.prefabDir}`);
      } catch (err) {
        setPrefsErr(err instanceof Error ? err.message : String(err));
      }
    }, [applyPrefsSnapshot, refreshPrefabs]);

    const onResetPrefabDir = useCallback(async (): Promise<void> => {
      const setDir = window.brickRacer?.setBrickPrefabDir;
      if (!setDir) {
        setPrefsErr('Réinitialiser indisponible (hors Electron)');
        return;
      }
      try {
        const res = await setDir(null);
        if (!res.ok) {
          setPrefsErr(res.error);
          return;
        }
        applyPrefsSnapshot(res);
        await refreshPrefabs();
        setMsg('Dossier prefabs · défaut repo');
      } catch (err) {
        setPrefsErr(err instanceof Error ? err.message : String(err));
      }
    }, [applyPrefsSnapshot, refreshPrefabs]);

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
      const session = setSessionRef.current;
      if (session) {
        const slot = session.assemblies.find((a) => a.stem === state.stem);
        if (slot) slot.state = state;
      }
      if (skipDirtyRef.current) {
        skipDirtyRef.current = false;
        ensureSetSessionForStem(state);
        return;
      }
      touchSetDirty();
    }, [state, ensureSetSessionForStem, touchSetDirty]);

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
      skipDirtyRef.current = true;
      const next = createEmptyEditorState('untitled', 'Nouvelle structure');
      setSetSession(null);
      setState(next);
      syncScene(next);
      setMsg('Nouvelle structure');
    }, [syncScene]);

    /** Empty editor tagged as prefab — user builds then saves into prefabs/. */
    const onNewPrefab = useCallback((): void => {
      if (stateRef.current.ops.length > 0) {
        const ok = window.confirm(
          'Remplacer la scène actuelle par un nouveau prefab vide ?'
        );
        if (!ok) return;
      }
      clearEditorDraft();
      setEditingManualStem(null);
      skipDirtyRef.current = true;
      const next = createEmptyEditorState('untitled', 'Nouveau prefab');
      next.prefab = { category: 'autre' };
      setSetSession(null);
      setState(next);
      syncScene(next);
      setSaveAsPrefab(true);
      setSavePrefabCategory('autre');
      setSaveStem('');
      setSaveErr(null);
      setSaveOpen(true);
      setMsg('Nouveau prefab — choisissez un nom, construisez, sauvez');
    }, [syncScene]);

    const onCheckpointSet = useCallback(async (): Promise<void> => {
      const session = setSessionRef.current;
      if (!session) {
        setMsg('Pas de set (stem type 31105-… requis)');
        return;
      }
      // Flush current editor into its slot.
      const cur = stateRef.current;
      addAssemblyToSet(session, {
        stem: cur.stem,
        title: cur.title,
        state: cur,
        dirty: true,
      });
      const result = await checkpointSet(session, async (stem, st) => {
        const issues = validateEditorManual(st);
        if (issues.length) {
          setMsg(`${stem}: ${issues[0]}`);
          return false;
        }
        const write = window.brickRacer?.writeBrickManual;
        if (!write) {
          setMsg('IPC writeBrickManual indisponible (Electron)');
          return false;
        }
        const res = await write(stem, editorStateToManual(st));
        return res.ok;
      });
      setSetSession({ ...session, assemblies: [...session.assemblies] });
      if (result.saved.length) {
        skipDirtyRef.current = true;
        setMsg(`Checkpoint · ${result.saved.join(', ')}`);
      } else if (result.failed.length) {
        setMsg(`Checkpoint échoué · ${result.failed.join(', ')}`);
      } else {
        setMsg('Checkpoint · rien à sauver');
      }
      void refreshPrefabs();
    }, [refreshPrefabs]);

    const onSwitchAssembly = useCallback(
      async (stem: string): Promise<void> => {
        const session = setSessionRef.current;
        if (!session || !switchAssembly(session, stem)) return;
        const slot = session.assemblies.find((a) => a.stem === stem);
        if (slot?.state) {
          skipDirtyRef.current = true;
          stateRef.current = slot.state;
          setState(slot.state);
          syncScene(slot.state);
          setSetSession({ ...session, assemblies: [...session.assemblies] });
          setMsg(`Assemblage · ${stem}`);
          return;
        }
        const read = window.brickRacer?.readBrickManual;
        if (!read) {
          setMsg('IPC readBrickManual indisponible');
          return;
        }
        const res = await read(stem);
        if (!res.ok) {
          setMsg(res.error ?? 'lecture échouée');
          return;
        }
        const checked = validateManual(res.manual);
        if (!checked.ok) {
          setMsg(checked.issues[0]?.message ?? 'manuel invalide');
          return;
        }
        const next = manualToEditorState(checked.manual, stem);
        skipDirtyRef.current = true;
        addAssemblyToSet(session, { stem, title: next.title, state: next, dirty: false });
        session.activeStem = stem;
        setSetSession({ ...session, assemblies: [...session.assemblies] });
        setState(next);
        syncScene(next);
        setMsg(`Assemblage · ${stem}`);
      },
      [syncScene]
    );

    const onNewAssembly = useCallback((): void => {
      const session = setSessionRef.current;
      const cur = stateRef.current;
      const sid = session?.setId ?? setIdFromStem(cur.stem);
      if (!sid) {
        setMsg('Définis un stem set (ex. 31105-toy-store) avant un nouvel assemblage');
        return;
      }
      const slug = window.prompt('Slug du nouvel assemblage', 'assembly');
      if (slug == null) return;
      const stem = makeSetAssemblyStem(sid, slug);
      const next = createEmptyEditorState(stem, slug.trim() || stem);
      // Keep current in session memory.
      const sess = session ?? createSetSession(sid);
      addAssemblyToSet(sess, {
        stem: cur.stem,
        title: cur.title,
        state: cur,
        dirty: true,
      });
      addAssemblyToSet(sess, { stem, title: next.title, state: next, dirty: true });
      sess.activeStem = stem;
      skipDirtyRef.current = true;
      setSetSession({ ...sess, assemblies: [...sess.assemblies] });
      setState(next);
      syncScene(next);
      setMsg(`Nouvel assemblage · ${stem}`);
    }, [syncScene]);

    /** Push editor state into the 3D scene on mount (clears empty boot / leftover landmarks). */
    useEffect(() => {
      if (!host) return;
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
        const write = wantPrefab
          ? window.brickRacer?.writeBrickPrefab
          : window.brickRacer?.writeBrickManual;
        if (!write) {
          const err = wantPrefab
            ? 'IPC writeBrickPrefab indisponible (Electron)'
            : 'IPC writeBrickManual indisponible (Electron)';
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
        skipDirtyRef.current = true;
        stateRef.current = nextState;
        setState(nextState);
        ensureSetSessionForStem(nextState);
        const session = setSessionRef.current;
        if (session) {
          const slot = session.assemblies.find((a) => a.stem === stem);
          if (slot) {
            slot.dirty = false;
            slot.state = nextState;
            slot.title = nextState.title;
          }
          setSetSession({ ...session, assemblies: [...session.assemblies] });
        }
        setSaveOpen(false);
        setSaveErr(null);
        setMsg(
          wantPrefab
            ? `Prefab sauvé · ${stem}.prefab.json (${prefabCat})`
            : `Structure sauvée · ${stem}.manual.json`
        );
        void refreshPrefabs();
        return true;
      },
      [refreshPrefabs, saveAsPrefab, savePrefabCategory, ensureSetSessionForStem]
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
        checkpointSet: () => {
          void onCheckpointSet();
        },
      }),
      [onNew, onSave, onLoadMenu, onCheckpointSet]
    );

    const onLoadStem = async (stem: string, confirmReplace = true): Promise<void> => {
      if (confirmReplace && stateRef.current.ops.length > 0) {
        const ok = window.confirm(
          'Remplacer la scène actuelle par ce prefab / manuel ?'
        );
        if (!ok) return;
      }
      const readPrefab = window.brickRacer?.readBrickPrefab;
      const readManual = window.brickRacer?.readBrickManual;
      if (!readPrefab && !readManual) {
        setMsg('IPC readBrickPrefab / readBrickManual indisponible (Electron)');
        return;
      }
      let res =
        readPrefab != null ? await readPrefab(stem) : ({ ok: false as const, error: 'skip' });
      if (!res.ok && readManual) res = await readManual(stem);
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
      skipDirtyRef.current = true;
      // Park current assembly in set session before replace when same set.
      const prev = stateRef.current;
      const prevSid = setIdFromStem(prev.stem);
      const nextSid = setIdFromStem(stem);
      if (prevSid && nextSid && prevSid === nextSid && prev.stem !== stem) {
        const sess = setSessionRef.current ?? createSetSession(prevSid);
        addAssemblyToSet(sess, {
          stem: prev.stem,
          title: prev.title,
          state: prev,
          dirty: true,
        });
        setSessionRef.current = sess;
      }
      ensureSetSessionForStem(next);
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
          const readPrefab = window.brickRacer?.readBrickPrefab;
          const readManual = window.brickRacer?.readBrickManual;
          if (!readPrefab && !readManual) {
            setMsg('Impossible de lire le prefab');
            return;
          }
          let res =
            readPrefab != null
              ? await readPrefab(entry.stem)
              : ({ ok: false as const, error: 'skip' });
          if (!res.ok && readManual) res = await readManual(entry.stem);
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
      if (!host) return;
      ensureStudGridOverlay(host.engine);
      return () => {
        gridAimRef.current = null;
        applyStudGrid(host.engine, [], false, null);
      };
    }, [host]);

    useEffect(() => {
      if (!host) return;
      applyStudGrid(host.engine, state.ops, studGridOn, gridAimRef.current);
    }, [host, state.ops, studGridOn]);

    useEffect(() => {
      if (!canvas || !host) return;

      const noteLoose = (loose: boolean): void => {
        setLooseHint((prev) => (prev === loose ? prev : loose));
      };

      const aim = (
        s: EditorState,
        clientX: number,
        clientY: number,
        partId: string,
        rot: RotDeg,
        ops = s.ops
      ) =>
        resolveSnapPlanePy({
          ops,
          partId,
          rot,
          autoStack: s.autoStack,
          layerPy: s.layerPy,
          ray: screenToStudRay(host.engine, canvas, clientX, clientY) ?? undefined,
          hitOnPlane: (py) => {
            const hit = screenToStudHit(host.engine, canvas, clientX, clientY, py, partId, rot);
            return hit ? { sx: hit.sx, sz: hit.sz } : null;
          },
        });

      const followBrush = (ops: EditorState['ops'], brush: StudGridBrush | null): void => {
        gridAimRef.current = brush;
        applyStudGrid(host.engine, ops, studGridOnRef.current, brush);
      };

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
        const position = gridMinToWorldCenter([0, 0, 0], sx, py, sz, partId, rot);
        const yaw = rotToYawRad(rot);
        const ldrawId = part?.ldrawId ?? part?.id ?? partId;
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
          footprint: part?.footprint ?? [1, 1, 1],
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
          noteLoose(false);
          followBrush(s.ops, null);
          return;
        }
        const dragId = dragOpIdRef.current;

        if (s.tool === 'select' && dragId && (e.buttons & 1) === 1) {
          const op = s.ops.find((o) => o.id === dragId);
          if (!op) return;
          const rot = (op.rot ?? 0) as RotDeg;
          const others = s.ops.filter((o) => o.id !== dragId);
          const aimed = aim(s, e.clientX, e.clientY, op.part, rot, others);
          if (!aimed) {
            followBrush(s.ops, null);
            return;
          }
          followBrush(s.ops, studGridBrushFromPart(op.part, aimed.sx, aimed.py, aimed.sz, rot));
          noteLoose(false);
          previewGhost(op.part, op.color, rot, aimed.sx, aimed.py, aimed.sz);
          if (aimed.sx !== op.at[0] || aimed.py !== op.at[1] || aimed.sz !== op.at[2]) {
            const firstStep = !dragMovedRef.current;
            dragMovedRef.current = true;
            commitRef.current((st) => {
              moveEditorBrick(st, dragId, aimed.sx, aimed.py, aimed.sz, firstStep);
            });
          }
          return;
        }

        if (s.tool === 'select') {
          noteLoose(false);
          const selected = s.selectedOpId
            ? s.ops.find((o) => o.id === s.selectedOpId)
            : null;
          const aimed = aim(s, e.clientX, e.clientY, '3024', 0);
          followBrush(
            s.ops,
            aimed ? studGridBrushFromPart('3024', aimed.sx, aimed.py, aimed.sz, 0) : null
          );
          if (selected) {
            const rot = (selected.rot ?? 0) as RotDeg;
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

        if (s.tool === 'brush' && s.brushPrefabStem && brushPrefabManualRef.current) {
          const aimed = aim(s, e.clientX, e.clientY, '3005', 0);
          if (!aimed) {
            host.clearCatalogPreview();
            noteLoose(false);
            followBrush(s.ops, null);
            return;
          }
          const bounds = brushPrefabBoundsRef.current;
          followBrush(s.ops, {
            sx: aimed.sx,
            py: aimed.py,
            sz: aimed.sz,
            fx: bounds[0],
            fy: bounds[1],
            fz: bounds[2],
          });
          const dry = placeEditorPrefab(
            {
              ...s,
              ops: s.ops,
              steps: s.steps,
              undo: [],
              redo: [],
            },
            brushPrefabManualRef.current,
            [aimed.sx, aimed.py, aimed.sz],
            undefined,
            true
          );
          noteLoose(false);
          const colorId = dry.ok ? 'lime' : 'red';
          host.previewCatalogPart({
            footprint: bounds,
            colorId,
            position: gridMinToWorldCenter([0, 0, 0], aimed.sx, aimed.py, aimed.sz, '3005', 0),
            yaw: 0,
            partId: 'prefab-bounds',
            opacity: BRICK_GHOST_OPACITY,
          });
          return;
        }
        const aimed = aim(s, e.clientX, e.clientY, s.partId, s.rot);
        if (!aimed) {
          host.clearCatalogPreview();
          noteLoose(false);
          followBrush(s.ops, null);
          return;
        }
        followBrush(s.ops, studGridBrushFromPart(s.partId, aimed.sx, aimed.py, aimed.sz, s.rot));
        const collides = footprintCollides(
          buildOccupancy(s.ops),
          s.partId,
          aimed.sx,
          aimed.py,
          aimed.sz,
          s.rot
        );
        const look = brushGhostLook({
          collides,
          clutch: clutchCount(s.ops, s.partId, aimed.sx, aimed.py, aimed.sz, s.rot),
          py: aimed.py,
          partColor: s.colorId,
        });
        noteLoose(look.loose);
        previewGhost(s.partId, look.color, s.rot, aimed.sx, aimed.py, aimed.sz, BRICK_GHOST_OPACITY);
      };

      const onDown = (e: PointerEvent): void => {
        const s = stateRef.current;
        if (s.tool === 'orbit' || s.tool === 'pan') return;
        if (e.button !== 0 && e.button !== 2) return;
        e.preventDefault();
        const aimPart = s.brushPrefabStem ? '3005' : s.partId;
        const aimRot: RotDeg = s.brushPrefabStem ? 0 : s.rot;
        const aimed = aim(s, e.clientX, e.clientY, aimPart, aimRot);
        if (!aimed) return;

        if (s.tool === 'select') {
          if (e.button === 2) {
            const under = findTopOpAtStud(s.ops, aimed.sx, aimed.sz);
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
          const under = findTopOpAtStud(s.ops, aimed.sx, aimed.sz);
          dragOpIdRef.current = under?.id ?? null;
          dragMovedRef.current = false;
          setState((st) => ({ ...st, selectedOpId: under?.id ?? null }));
          if (under) {
            setMsg(`Sélection · ${under.part}`);
          }
          return;
        }

        if (e.button === 2) {
          const py = s.autoStack ? Math.max(0, aimed.py - 1) : s.layerPy;
          const under = findOpAtCell(s.ops, aimed.sx, py, aimed.sz);
          if (under) {
            commitRef.current((st) => {
              removeEditorBrick(st, under.id);
            });
          }
          return;
        }
        if (e.altKey) {
          const under = findTopOpAtStud(s.ops, aimed.sx, aimed.sz);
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
          commitRef.current((st) => {
            const res = placeEditorPrefab(
              st,
              brushPrefabManualRef.current!,
              [aimed.sx, aimed.py, aimed.sz],
              brushPrefabManualRef.current!.title ?? s.brushPrefabStem ?? undefined
            );
            if (!res.ok) setMsg(res.error === 'collision' ? 'Prefab : collision' : res.error ?? 'Pose refusée');
            else setMsg(`Prefab posé · ${res.placed.length} briques`);
          });
          return;
        }
        if (!getPart(s.partId)) {
          setMsg(`Pièce hors catalogue : ${s.partId}`);
          return;
        }
        commitRef.current((st) => {
          const placed = placeEditorBrick(st, aimed.sx, aimed.py, aimed.sz);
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

      const onLeave = (): void => {
        followBrush(stateRef.current.ops, null);
      };

      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerleave', onLeave);
      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('pointerup', onUp);
      canvas.addEventListener('pointercancel', onUp);
      canvas.addEventListener('contextmenu', onContext);
      window.addEventListener('keydown', onKey);
      return () => {
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerleave', onLeave);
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

    const activeStepParts = useMemo(() => {
      const id = state.activeStepId;
      if (!id) return [] as { part: string; color: string; qty: number }[];
      return findStepNode(state.steps, id)?.partsList ?? [];
    }, [state.activeStepId, state.steps]);

    const stepPartIds = useMemo(
      () => new Set(activeStepParts.map((e) => e.part)),
      [activeStepParts]
    );

    const setAssemblyRows = useMemo(() => {
      if (!setSession) return undefined;
      return setSession.assemblies.map((a) => ({
        stem: a.stem,
        title: a.title,
        dirty: a.dirty,
        active: a.stem === (setSession.activeStem ?? state.stem),
      }));
    }, [setSession, state.stem]);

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
        onActivateStep={(stepId) => {
          commit((st) => {
            setActiveStepId(st, stepId);
          });
          setMsg('Étape active');
        }}
        onAddStep={() => {
          commit((st) => {
            addEditorStep(st);
          });
          setMsg('Nouvelle étape');
        }}
        onBrushPart={(part, color) => {
          setState((s) => ({
            ...s,
            tool: 'brush',
            partId: part,
            colorId: color,
            brushPrefabStem: null,
            selectedOpId: null,
          }));
          setMsg(`Pinceau · ${part} · ${color}`);
        }}
        setAssemblies={setAssemblyRows}
        onSwitchAssembly={(stem) => {
          void onSwitchAssembly(stem);
        }}
        onNewAssembly={onNewAssembly}
      />
    );

    const rotDeg =
      state.tool === 'select' && state.selectedOpId
        ? ((state.ops.find((o) => o.id === state.selectedOpId)?.rot ?? 0) as number)
        : state.rot;

    const toolbar = (
      <div className="br-brick-toolbar" role="toolbar" aria-label="Outils brick-lab">
        <div className="br-atelier-chips" role="group" aria-label="Mode">
          <button
            type="button"
            className={chipClass(state.tool === 'select', 'icon')}
            title="Sélection / déplacement (V)"
            aria-label="Sélection / déplacement (V)"
            aria-pressed={state.tool === 'select'}
            onClick={() => setTool('select')}
          >
            <MousePointer2 {...LI} />
          </button>
          <button
            type="button"
            className={chipClass(state.tool === 'brush', 'icon')}
            title="Pinceau (B)"
            aria-label="Pinceau (B)"
            aria-pressed={state.tool === 'brush'}
            onClick={() => setTool('brush')}
          >
            <Paintbrush {...LI} />
          </button>
          <button
            type="button"
            className={chipClass(state.tool === 'orbit', 'icon')}
            title="Orbite caméra (C)"
            aria-label="Orbite caméra (C)"
            aria-pressed={state.tool === 'orbit'}
            onClick={() => setTool('orbit')}
          >
            <Rotate3d {...LI} />
          </button>
          <button
            type="button"
            className={chipClass(state.tool === 'pan', 'icon')}
            title="Pan caméra (H)"
            aria-label="Pan caméra (H)"
            aria-pressed={state.tool === 'pan'}
            onClick={() => setTool('pan')}
          >
            <Hand {...LI} />
          </button>
        </div>
        <span className="br-brick-toolbar__sep" aria-hidden="true" />
        <div className="br-atelier-chips" role="group" aria-label="Vue">
          {BRICK_LAB_VIEWS.map((view) => {
            const Icon = VIEW_ICON[view];
            const label = brickLabViewLabel(view);
            return (
              <button
                key={view}
                type="button"
                className={chipClass(view === brickLabView, 'icon')}
                disabled={view === brickLabView}
                title={label}
                aria-label={label}
                aria-pressed={view === brickLabView}
                onClick={() => onSelectBrickLabView(view)}
              >
                <Icon {...LI} />
              </button>
            );
          })}
          <button
            type="button"
            className={chipClass(studGridOn, 'icon')}
            aria-pressed={studGridOn}
            title="Grille de studs"
            aria-label="Grille de studs"
            onClick={() => {
              setStudGridOn((on) => {
                const next = !on;
                writeBrickLabStudGrid(next);
                return next;
              });
            }}
          >
            <Grid3x3 {...LI} />
          </button>
        </div>
        <span className="br-brick-toolbar__sep" aria-hidden="true" />
        {state.tool === 'brush' ? (
          <button
            type="button"
            className={chipClass(state.autoStack, 'icon')}
            title="Empile automatique"
            aria-label="Empile automatique"
            aria-pressed={state.autoStack}
            onClick={() => setState((s) => ({ ...s, autoStack: !s.autoStack }))}
          >
            <Layers {...LI} />
          </button>
        ) : null}
        <button
          type="button"
          className={chipClass(false, 'icon-label')}
          title={`Rotation ${rotDeg}°`}
          aria-label={`Rotation ${rotDeg}°`}
          onClick={() =>
            commit((st) => {
              if (st.tool === 'select' && st.selectedOpId) rotateSelectedBrick(st);
              else rotateEditorBrush(st);
            })
          }
        >
          <RotateCw {...LI} />
          <span>{rotDeg}°</span>
        </button>
        <button
          type="button"
          className={chipClass(false, 'icon')}
          title="Annuler"
          aria-label="Annuler"
          onClick={() =>
            commit((st) => {
              undoEditor(st);
            })
          }
        >
          <Undo2 {...LI} />
        </button>
        <span className="br-brick-toolbar__sep" aria-hidden="true" />
        <button
          type="button"
          className={chipClass(prefsOpen, 'icon')}
          title="Paramètres"
          aria-label="Paramètres"
          aria-pressed={prefsOpen}
          onClick={() => void openPrefs()}
        >
          <Settings {...LI} />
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
          {state.tool === 'brush' && looseHint ? ` · ${LOOSE_GHOST_STATUS}` : ''}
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
          stepPartIds={stepPartIds}
          filterToStepParts={filterToStepParts}
          onFilterToStepPartsChange={setFilterToStepParts}
          onAddToStep={(part) => {
            const def = {
              id: part.id,
              name: part.name,
              category: part.category,
              footprint: part.footprint,
              mesh: { status: 'box' as const },
              ...(part.ldrawId ? { ldrawId: part.ldrawId } : {}),
            };
            registerPartRuntime(def);
            upsertStaging(def);
            commit((st) => {
              addPartToActiveStepPartsList(st, part.id, st.colorId, 1);
            });
            setMsg(`Étape + ${part.id} · ${stateRef.current.colorId}`);
          }}
          onUsePart={(part) => {
            const def = {
              id: part.id,
              name: part.name,
              category: part.category,
              footprint: part.footprint,
              mesh: { status: 'box' as const },
              ...(part.ldrawId ? { ldrawId: part.ldrawId } : {}),
            };
            registerPartRuntime(def);
            upsertStaging(def);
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
        onNewPrefab={onNewPrefab}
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

    const prefsDialog = prefsOpen ? (
      <div className="br-build__dialog br-build__dialog--overlay" role="dialog" aria-modal="true">
        <div className="br-build__dialog-card">
          <p className="br-atelier-label">Paramètres</p>
          <label className="br-atelier-field">
            <span className="br-atelier-label">Dossier prefabs</span>
            <input
              className="br-atelier-input"
              type="text"
              readOnly
              value={prefsDir}
              spellCheck={false}
              aria-label="Dossier prefabs"
            />
          </label>
          {prefsCustom ? (
            <p className="br-atelier-meta">Personnalisé (défaut : {prefsDefaultDir})</p>
          ) : (
            <p className="br-atelier-meta">Défaut dépôt</p>
          )}
          {prefsErr ? <p className="br-catalog__error">{prefsErr}</p> : null}
          <div className="br-build__dialog-actions">
            <button
              type="button"
              className={chipClass(true, 'accent')}
              onClick={() => void onBrowsePrefabDir()}
            >
              Parcourir
            </button>
            <button
              type="button"
              className={chipClass(false, 'ghost')}
              disabled={!prefsCustom}
              onClick={() => void onResetPrefabDir()}
            >
              Réinitialiser
            </button>
            <button
              type="button"
              className={chipClass(false, 'ghost')}
              onClick={() => {
                setPrefsOpen(false);
                setPrefsErr(null);
              }}
            >
              Fermer
            </button>
          </div>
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
        {prefsDialog ? createPortal(prefsDialog, document.body) : null}
      </>
    );
  }
);
