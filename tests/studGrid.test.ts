/**
 * @file studGrid.test.ts
 * @description Stud lattice snap plane (BRICK-GS1 / GS2).
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HELPER_LINE_BLEND, HELPER_LINE_DEPTH } from '../src/racer/host/helperLineBlend';
import { P, S } from '../src/racer/hub/brick/brickUnits';
import type { EditorBrickOp } from '../src/racer/levels/brickLab/editor/editorState';
import {
  STUD_GRID_ALPHA_FAR,
  STUD_GRID_ALPHA_NEAR,
  STUD_GRID_BRUSH_CELLS,
  STUD_GRID_LINE_RGB,
  STUD_GRID_MARGIN_PLATES,
  STUD_GRID_MARGIN_STUDS,
  STUD_GRID_SEED,
  STUD_GRID_Y_EPSILON,
  resolveSnapPlanePy,
  snapPlaneY,
  STUD_GRID_FLOOR_HALF,
  studGridBrushFromPart,
  studGridBrushWindow,
  studGridFloorVolume,
  studGridLineVertices,
  studGridOverlayKey,
  studGridMaskedVolume,
  studGridSegments,
  studGridVolume,
  worldToStudMin,
} from '../src/racer/levels/brickLab/editor/studGrid';

const root = process.cwd();

function brick(at: [number, number, number], part = '3001'): EditorBrickOp {
  return {
    id: 'op1',
    stepId: 'step1',
    op: 'brick',
    part,
    color: 'gray',
    at,
  };
}

describe('stud grid', () => {
  it('keeps the line epsilon out of the snap plane', () => {
    expect(snapPlaneY(0)).toBe(0);
    expect(snapPlaneY(3)).toBeCloseTo(3 * P);
    expect(STUD_GRID_Y_EPSILON).toBeGreaterThan(0);
  });

  it('draws a 3d lattice around bricks already placed', () => {
    const volume = studGridVolume([brick([4, 0, 4])]);
    expect(volume).toEqual({
      minSx: 4 - STUD_GRID_MARGIN_STUDS,
      maxSx: 4 + 2 + STUD_GRID_MARGIN_STUDS,
      minSz: 4 - STUD_GRID_MARGIN_STUDS,
      maxSz: 4 + 4 + STUD_GRID_MARGIN_STUDS,
      minPy: 0,
      maxPy: 3 + STUD_GRID_MARGIN_PLATES,
    });
    const segs = studGridSegments(volume);
    expect(new Set(segs.map((seg) => seg.axis))).toEqual(new Set(['x', 'y', 'z']));
    const vertical = segs.find((seg) => seg.axis === 'y');
    expect(vertical?.a[1]).toBeCloseTo(STUD_GRID_Y_EPSILON);
    expect(vertical?.b[1]).toBeCloseTo(volume.maxPy * P + STUD_GRID_Y_EPSILON);
    const alongX = segs.find((seg) => seg.axis === 'x');
    expect(alongX?.a[0]).toBeCloseTo(volume.minSx * S);
    expect(alongX?.b[0]).toBeCloseTo(volume.maxSx * S);
    expect(studGridLineVertices(volume).length).toBe(segs.length * 14);
  });

  it('keeps the lattice when a placed part is unknown', () => {
    const volume = studGridVolume([brick([0, 0, 0]), brick([8, 0, 0], '0901')]);
    expect(Number.isFinite(volume.minSx)).toBe(true);
    expect(volume.maxSx).toBeGreaterThanOrEqual(8);
  });

  it('hangs the cage on a raised brick instead of the floor', () => {
    const volume = studGridVolume([brick([0, 6, 0], '3024')]);
    expect(volume.minPy).toBe(6 - STUD_GRID_MARGIN_PLATES);
    expect(volume.maxPy).toBe(6 + 1 + STUD_GRID_MARGIN_PLATES);
    expect(volume.minPy).toBeGreaterThan(0);
  });

  it('seeds a small cage when nothing is placed', () => {
    expect(studGridVolume([])).toEqual(STUD_GRID_SEED);
    expect(STUD_GRID_SEED.maxSx - STUD_GRID_SEED.minSx).toBeLessThan(32);
  });

  it('masks the lattice to three cells around the brush', () => {
    const ops = [brick([0, 0, 0]), brick([8, 0, 0])];
    const full = studGridVolume(ops);
    const brush = studGridBrushFromPart('3024', 4, 0, 2, 0);
    const window = studGridBrushWindow(brush);
    expect(STUD_GRID_BRUSH_CELLS).toBe(3);
    expect(window).toEqual({
      minSx: 4 - STUD_GRID_BRUSH_CELLS,
      maxSx: 4 + brush.fx + STUD_GRID_BRUSH_CELLS,
      minSz: 2 - STUD_GRID_BRUSH_CELLS,
      maxSz: 2 + brush.fz + STUD_GRID_BRUSH_CELLS,
      minPy: 0,
      maxPy: brush.fy + STUD_GRID_BRUSH_CELLS,
    });
    const raised = studGridBrushWindow(studGridBrushFromPart('3024', 4, 6, 2, 0));
    expect(raised.minPy).toBe(6 - STUD_GRID_BRUSH_CELLS);
    const masked = studGridMaskedVolume(ops, brush);
    expect(masked).toEqual(studGridFloorVolume());
    expect(STUD_GRID_FLOOR_HALF * S).toBeGreaterThan(11);
    expect(masked!.maxSx - masked!.minSx).toBeGreaterThan(full.maxSx - full.minSx);
    expect(masked!.minSx).toBeLessThan(window.minSx);
    expect(masked!.maxSx).toBeGreaterThan(window.maxSx);
    const groundSegs = studGridSegments(masked!);
    expect(new Set(groundSegs.map((seg) => seg.axis))).toEqual(new Set(['x', 'z']));
    expect(groundSegs[0]!.a[0]).toBeCloseTo(-STUD_GRID_FLOOR_HALF * S);
    expect(groundSegs[0]!.b[0]).toBeCloseTo(STUD_GRID_FLOOR_HALF * S);
    for (const seg of groundSegs) {
      expect(seg.a[1]).toBeCloseTo(STUD_GRID_Y_EPSILON);
      expect(seg.b[1]).toBeCloseTo(STUD_GRID_Y_EPSILON);
    }
    const raisedMasked = studGridMaskedVolume(ops, studGridBrushFromPart('3024', 4, 6, 2, 0));
    expect(raisedMasked!.minPy).toBeLessThan(raisedMasked!.maxPy);
    expect(new Set(studGridSegments(raisedMasked!).map((seg) => seg.axis))).toEqual(
      new Set(['x', 'y', 'z'])
    );
    expect(studGridBrushFromPart('missing-part', 4, 0, 2, 0)).toMatchObject({
      sx: 4,
      fx: 1,
      fy: 1,
      fz: 1,
    });
    expect(studGridMaskedVolume(ops, null)).toBeNull();
    expect(studGridMaskedVolume(ops, studGridBrushFromPart('3024', 40, 0, 40, 0))).toEqual(
      studGridFloorVolume()
    );
    expect(studGridMaskedVolume(ops, studGridBrushFromPart('3024', 40, 30, 40, 0))).toBeNull();
  });

  it('reuses one floor sheet while the brush moves on the ground', () => {
    const floor = studGridFloorVolume();
    const here = studGridBrushFromPart('3024', 0, 0, 0, 0);
    const there = studGridBrushFromPart('3024', 12, 0, -8, 0);
    expect(studGridOverlayKey(floor, here)).toBe(studGridOverlayKey(floor, there));
    const verts = studGridLineVertices(floor, here);
    const lines = studGridSegments(floor);
    expect(lines.length).toBeLessThan(400);
    expect(verts.length).toBe(lines.length * 14);
    expect(verts[6]).toBeCloseTo(STUD_GRID_ALPHA_FAR);
  });

  it('fades vertex alpha from the brush out to the rim', () => {
    const brush = studGridBrushFromPart('3024', 4, 0, 2, 0);
    const volume = studGridBrushWindow(brush);
    const verts = studGridLineVertices(volume, brush);
    const sample = (x: number, y: number, z: number) => {
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < verts.length; i += 7) {
        const d = (verts[i] - x) ** 2 + (verts[i + 1] - y) ** 2 + (verts[i + 2] - z) ** 2;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      return {
        rgb: verts[best + 3] + verts[best + 4] + verts[best + 5],
        a: verts[best + 6],
      };
    };
    const [r, g, b] = STUD_GRID_LINE_RGB;
    const tone = r + g + b;
    const near = sample(brush.sx * S, STUD_GRID_Y_EPSILON, brush.sz * S);
    const far = sample(volume.minSx * S, STUD_GRID_Y_EPSILON, volume.minSz * S);
    expect(STUD_GRID_ALPHA_NEAR).toBeGreaterThan(0.4);
    expect(STUD_GRID_ALPHA_FAR).toBeLessThan(0.15);
    expect(near.rgb).toBeCloseTo(tone, 5);
    expect(far.rgb).toBeCloseTo(tone, 5);
    expect(near.a).toBeGreaterThan(far.a * 4);
    expect(near.a).toBeCloseTo(STUD_GRID_ALPHA_NEAR, 5);
    const view = readFileSync(join(root, 'src/racer/levels/brickLab/studGridView.ts'), 'utf8');
    const boot = readFileSync(join(root, 'src/racer/host/bootEngine.ts'), 'utf8');
    expect(view).toContain('enqueueLineOverlayDraw');
    expect(boot).toContain('enableHelperLineAlphaBlend');
    expect(HELPER_LINE_DEPTH.depthBias ?? 0).toBe(0);
    expect(HELPER_LINE_DEPTH.depthBiasSlopeScale ?? 0).toBe(0);
    expect(HELPER_LINE_BLEND.color.srcFactor).toBe('src-alpha');
    expect(HELPER_LINE_BLEND.color.dstFactor).toBe('one-minus-src-alpha');
  });

  it('snaps a hit to the footprint min corner', () => {
    const one = worldToStudMin(0.5 * S, 0.5 * S, 1, 1);
    expect(one).toEqual({ sx: 0, sz: 0 });
    const wide = worldToStudMin(2 * S, 1.5 * S, 2, 1);
    expect(wide).toEqual({ sx: 1, sz: 1 });
  });

  it('locks the ray to the manual layer', () => {
    const calls: number[] = [];
    const hit = resolveSnapPlanePy({
      ops: [],
      partId: '3024',
      rot: 0,
      autoStack: false,
      layerPy: 4,
      hitOnPlane: (py) => {
        calls.push(py);
        return { sx: 1, sz: 2 };
      },
    });
    expect(calls).toEqual([4]);
    expect(hit).toEqual({ py: 4, sx: 1, sz: 2 });
  });

  it('stacks on the brick the ray meets before the ground behind it', () => {
    const ops = [brick([0, 0, 0])];
    const hit = resolveSnapPlanePy({
      ops,
      partId: '3024',
      rot: 0,
      autoStack: true,
      layerPy: 0,
      ray: { origin: [-2, 0.2, 0.66], dir: [2, -0.05, 0] },
      hitOnPlane: () => ({ sx: 99, sz: 99 }),
    });
    expect(hit?.py).toBe(3);
    expect(hit!.sx).toBeGreaterThanOrEqual(0);
    expect(hit!.sx).toBeLessThan(2);
    expect(hit!.sz).toBeGreaterThanOrEqual(0);
    expect(hit!.sz).toBeLessThan(4);
  });

  it('stays at level 0 when the ray meets the ground', () => {
    const ops = [brick([0, 6, 0])];
    const hit = resolveSnapPlanePy({
      ops,
      partId: '3024',
      rot: 0,
      autoStack: true,
      layerPy: 0,
      ray: { origin: [0.16, 0.2, 0.16], dir: [0, -1, 0] },
      hitOnPlane: () => null,
    });
    expect(hit).toEqual({ py: 0, sx: 0, sz: 0 });
  });

  it('ignores a placed part that has no footprint', () => {
    const ops = [brick([0, 0, 0]), brick([4, 0, 0], 'not-a-part')];
    const hit = resolveSnapPlanePy({
      ops,
      partId: '3024',
      rot: 0,
      autoStack: true,
      layerPy: 0,
      ray: { origin: [-2, 0.2, 0.66], dir: [2, -0.05, 0] },
      hitOnPlane: () => ({ sx: 99, sz: 99 }),
    });
    expect(hit?.py).toBe(3);
    expect(hit!.sx).toBeGreaterThanOrEqual(0);
    expect(hit!.sx).toBeLessThan(2);
  });

  it('keeps the brush on the ground when the ground is closer than the bricks', () => {
    const ops = [brick([0, 0, 0])];
    const hit = resolveSnapPlanePy({
      ops,
      partId: '3024',
      rot: 0,
      autoStack: true,
      layerPy: 0,
      ray: { origin: [-1, 1, 0.5], dir: [0.2, -1, 0] },
      hitOnPlane: () => ({ sx: 99, sz: 99 }),
    });
    expect(hit?.py).toBe(0);
    expect(hit!.sx).toBeLessThan(0);
  });

  it('refines an auto hit onto the top of a tall stack', () => {
    const ops = [brick([4, 3, 4])];
    const hit = resolveSnapPlanePy({
      ops,
      partId: '3024',
      rot: 0,
      autoStack: true,
      layerPy: 0,
      hitOnPlane: (py) => {
        if (py === 0) return { sx: 5, sz: 4 };
        if (py === 6) return { sx: 4, sz: 4 };
        return { sx: 0, sz: 0 };
      },
    });
    expect(hit).toEqual({ py: 6, sx: 4, sz: 4 });
  });

  it('wires the editor ray and the build panel to the two-pass plane', () => {
    const ray = readFileSync(
      join(root, 'src/racer/levels/brickLab/editor/editorRay.ts'),
      'utf8'
    );
    const panel = readFileSync(
      join(root, 'src/renderer/brickLab/BrickLabBuildPanel.tsx'),
      'utf8'
    );
    const spec = readFileSync(
      join(root, 'src/racer/levels/brickLab/brickLabSpec.ts'),
      'utf8'
    );
    expect(ray).toContain('worldToStudMin');
    expect(panel).toContain('resolveSnapPlanePy');
    expect(panel).toContain('screenToStudRay');
    expect(panel).toContain('upsertStaging');
    const director = readFileSync(join(root, 'src/racer/scene/SceneDirector.ts'), 'utf8');
    const sync = director.slice(
      director.indexOf('async syncBrickLabManual'),
      director.indexOf('exportCatalogGlb')
    );
    expect(sync.indexOf('await spawnBrickLab')).toBeGreaterThan(0);
    expect(sync.indexOf('destroyEntity')).toBeGreaterThan(sync.indexOf('await spawnBrickLab'));
    expect(panel).toContain('studGridBrushFromPart');
    expect(panel).toContain('applyStudGrid(host.engine, state.ops, studGridOn, gridAimRef.current)');
    expect(panel).not.toContain('applyStudGridPose');
    expect(spec).not.toContain('bl_stud_plane');
    expect(panel).not.toContain('autoStack ? 0 : s.layerPy');
    expect(panel).not.toContain('autoStack ? Math.max(0, s.layerPy)');
    expect(panel).not.toContain('autoStack ? op.at[1]');
  });
});
