/**
 * @file studGridView.ts
 * @description Local 3D stud lattice drawn with the engine line overlay.
 * Vertex rgba is straight: the helper line pass blends the alpha.
 */

import {
  NameComponent,
  RenderableComponent,
  type Engine,
  type System,
} from '@naanouff/w3dts-core';
import type { EditorBrickOp } from './editor/editorState';
import {
  STUD_GRID_ENTITY_NAME,
  studGridLineVertices,
  studGridMaskedVolume,
  studGridOverlayKey,
  type StudGridBrush,
  type StudGridVolume,
} from './editor/studGrid';

type GridRuntime = {
  lineBuffer: GPUBuffer | null;
  vertexCount: number;
  visible: boolean;
  volumeKey: string;
  retired: GPUBuffer | null;
  installed: boolean;
};

const RUNTIME_KEY = '__brickRacerStudGrid';

function runtime(): GridRuntime {
  const g = globalThis as typeof globalThis & { [RUNTIME_KEY]?: GridRuntime };
  if (!g[RUNTIME_KEY]) {
    g[RUNTIME_KEY] = {
      lineBuffer: null,
      vertexCount: 0,
      visible: false,
      volumeKey: '',
      retired: null,
      installed: false,
    };
  }
  return g[RUNTIME_KEY];
}

function volumeKeyOf(volume: StudGridVolume, brush: StudGridBrush | null): string {
  return studGridOverlayKey(volume, brush);
}

/** The first grid was a floor plane. Hide it if a running session still has the entity. */
function hideLegacyPlane(engine: Engine): void {
  const world = engine.ecsWorld;
  for (const [id, [nm]] of world.query<[NameComponent]>([NameComponent]).iter()) {
    if (nm.name !== STUD_GRID_ENTITY_NAME && !nm.name.startsWith('BL_StudGridRing_')) continue;
    const rend = world.getComponent(id, RenderableComponent);
    if (rend) rend.visible = false;
  }
}

function retireBuffer(buffer: GPUBuffer): void {
  const state = runtime();
  if (state.retired) {
    try {
      state.retired.destroy();
    } catch {
      /* Scene clear may already have destroyed it. */
    }
  }
  state.retired = buffer;
}

export function applyStudGrid(
  engine: Engine,
  ops: readonly EditorBrickOp[],
  on: boolean,
  brush: StudGridBrush | null = null
): void {
  hideLegacyPlane(engine);
  const state = runtime();
  const volume = on ? studGridMaskedVolume(ops, brush) : null;
  state.visible = volume != null;
  if (!volume) return;
  const next = volumeKeyOf(volume, brush);
  if (next === state.volumeKey && state.lineBuffer) return;
  state.volumeKey = next;
  const data = studGridLineVertices(volume, brush);
  if (state.lineBuffer) retireBuffer(state.lineBuffer);
  state.lineBuffer = engine.resourceManager.createLineOverlayVertexBuffer(
    data,
    'BL_StudGridLines'
  );
  state.vertexCount = data.length / 7;
}

export function createStudGridOverlaySystem(engine: Engine): System {
  return function studGridOverlaySystem(): void {
    hideLegacyPlane(engine);
    const state = runtime();
    if (!state.visible || !state.lineBuffer || state.vertexCount < 2) return;
    engine.renderer.enqueueLineOverlayDraw(state.lineBuffer, state.vertexCount, 'line-list');
  };
}

/** Registers the overlay once. A later module reload still drives the same system. */
export function ensureStudGridOverlay(engine: Engine): void {
  const state = runtime();
  if (state.installed) return;
  state.installed = true;
  engine.scheduler.addSystem(createStudGridOverlaySystem(engine));
}
