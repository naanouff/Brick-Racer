import { describe, expect, it } from 'vitest';
import {
  assembleManual,
  bakeShell,
  buildFountainBrickPoses,
  fountainShellReport,
  isInvertedDishPart,
  landmarkLdrawIds,
  ManualAssembleError,
  manualToLandmark,
  packLdrawInstanceData,
  partSizeMeters,
  validateManual,
} from '../src/racer/hub/brick';
import { registerPartRuntime } from '../src/racer/hub/brick/catalog/loadCatalog';
import fountainManual from '../src/racer/hub/brick/prefabs/fountain.prefab.json';

describe('validateManual', () => {
  it('accepts the fountain manual', () => {
    const r = validateManual(fountainManual);
    expect(r.ok).toBe(true);
  });

  it('rejects unknown parts with a readable path', () => {
    const r = validateManual({
      ...fountainManual,
      steps: [{ title: 'x', ops: [{ op: 'brick', part: '9x9', color: 'cyan', at: [0, 0, 0] }] }],
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues.some((i) => i.message.includes('unknown part'))).toBe(true);
    }
  });
});

describe('assembleManual + bakeShell', () => {
  it('culls interior of a solid box', () => {
    const raw = {
      id: 'test.box',
      version: 1,
      origin: [0, 0, 0],
      envelope: { size: [5, 3, 5] },
      steps: [
        {
          title: 'solid',
          ops: [
            {
              op: 'box',
              part: '1x1',
              color: 'sand',
              min: [-3, 0, -3],
              max: [3, 12, 3],
            },
          ],
        },
      ],
    };
    const assembled = assembleManual(raw);
    expect(assembled.bricks.length).toBeGreaterThan(40);
    const shell = bakeShell(assembled.bricks, assembled.occupancy, true);
    expect(shell.report.kept).toBeLessThan(shell.report.total);
    expect(shell.report.culled).toBeGreaterThan(0);
  });

  it('lets a 1x1 sit in the cut corner of 27263', () => {
    registerPartRuntime({
      id: '27263',
      name: 'Tile 2 x 2 Corner',
      category: 'tile',
      footprint: [2, 1, 2],
      mesh: { status: 'box' },
    });
    const assembled = assembleManual({
      id: 'cut-corner',
      version: 1,
      origin: [0, 0, 0],
      envelope: { size: [8, 3, 16] },
      steps: [
        {
          title: 'notch',
          ops: [
            { op: 'brick', part: '3070', color: 'dark_blue', at: [2, 1, 11] },
            { op: 'brick', part: '27263', color: 'dark_blue', at: [2, 1, 10], rot: 270 },
          ],
        },
      ],
    });
    expect(assembled.bricks).toHaveLength(2);
  });

  it('throws on overlapping bricks', () => {
    expect(() =>
      assembleManual({
        id: 'overlap',
        version: 1,
        origin: [0, 0, 0],
        envelope: { size: [3, 2, 3] },
        steps: [
          {
            title: 'dup',
            ops: [
              { op: 'brick', part: '1x1', color: 'white', at: [0, 0, 0] },
              { op: 'brick', part: '1x1', color: 'cyan', at: [0, 0, 0] },
            ],
          },
        ],
      })
    ).toThrow(ManualAssembleError);
  });
});

describe('fountain manual pipeline', () => {
  it('builds gray/cyan poses inside the fountain envelope', () => {
    const poses = buildFountainBrickPoses(true);
    expect(poses.length).toBeGreaterThan(8);
    const gray = poses.filter((p) => p.colorId === 'gray').length;
    const cyan = poses.filter((p) => p.colorId === 'cyan').length;
    expect(gray).toBeGreaterThan(5);
    expect(cyan).toBeGreaterThan(2);
    const ey = fountainManual.envelope.size[1];
    // Brickify footprint 12×10 can place studs beyond declared AABB half-extents.
    const pad = 12 * 0.33;
    for (const p of poses) {
      const [, sy] = partSizeMeters(p.partId);
      expect(p.position[0]).toBeGreaterThan(20 - pad);
      expect(p.position[0]).toBeLessThan(20 + pad);
      expect(p.position[2]).toBeGreaterThan(20 - pad);
      expect(p.position[2]).toBeLessThan(20 + pad);
      expect(p.position[1] - sy / 2).toBeGreaterThanOrEqual(-0.05);
      expect(p.position[1] + sy / 2).toBeLessThanOrEqual(ey + 0.5);
    }
  });

  it('reports shell stats', () => {
    const full = fountainShellReport(false);
    const shell = fountainShellReport(true);
    expect(shell.kept).toBeLessThanOrEqual(full.kept);
    expect(shell.total).toBe(full.total);
  });

  it('manualToLandmark yields landmark.fountain id', () => {
    const { spec, batches } = manualToLandmark(fountainManual, { shell: true });
    expect(spec.id).toBe('landmark.fountain');
    expect(spec.poses.length).toBeGreaterThan(10);
    expect(batches).toBeGreaterThan(1);
  });

  it('exposes LDraw design ids for Brick Lab spawn', () => {
    const { spec } = manualToLandmark(fountainManual, { shell: true });
    const ids = landmarkLdrawIds(spec);
    expect(ids).toContain('6141');
    expect(ids).toContain('3960');
    expect(ids).toContain('3062');
    expect(ids).toContain('4740');
    expect(isInvertedDishPart('3960')).toBe(true);
    expect(isInvertedDishPart('3005')).toBe(false);
    const packed = packLdrawInstanceData(spec.poses.slice(0, 2));
    expect(packed.length).toBe(2 * 36);
  });
});
