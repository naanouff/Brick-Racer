/**
 * @file manualSubsteps.test.ts
 * @description HV1 — ManualStep.substeps, validateManual, flattenManualOps, place_assembly.
 */

import { describe, expect, it } from 'vitest';
import {
  flattenManualOps,
  validateManual,
  type BrickManual,
  type ManualBrickOp,
} from '../src/racer/hub/brick/manual';
import { createEmptyEditorState } from '../src/racer/levels/brickLab/editor/editorState';
import {
  applyMcpCommand,
  bricksFromManualOffset,
} from '../src/racer/levels/brickLab/editor/mcpCommands';

const brick = (
  part: ManualBrickOp['part'],
  color: ManualBrickOp['color'],
  at: [number, number, number]
): ManualBrickOp => ({ op: 'brick', part, color, at });

function miniWithSubsteps(): BrickManual {
  return {
    id: 'landmark.sub-demo',
    version: 1,
    title: 'Sub demo',
    origin: [0, 0, 0],
    envelope: { size: [2.64, 0.66, 2.64] },
    steps: [
      {
        title: '1 — base',
        ops: [brick('3005', 'gray', [0, 0, 0])],
        substeps: [
          {
            title: '1.a — detail',
            ops: [brick('3005', 'red', [1, 0, 0])],
          },
        ],
      },
      {
        title: '2 — top',
        ops: [brick('3005', 'white', [0, 3, 0])],
      },
    ],
  };
}

describe('validateManual substeps (HV1)', () => {
  it('accepts a step with nested substeps (depth 2)', () => {
    const r = validateManual(miniWithSubsteps());
    expect(r.ok).toBe(true);
  });

  it('accepts a parent step with empty ops when substeps have ops', () => {
    const raw = {
      ...miniWithSubsteps(),
      steps: [
        {
          title: 'parent',
          ops: [],
          substeps: [{ title: 'child', ops: [brick('3005', 'gray', [0, 0, 0])] }],
        },
      ],
    };
    expect(validateManual(raw).ok).toBe(true);
  });

  it('rejects nested substeps beyond depth 2', () => {
    const raw = {
      ...miniWithSubsteps(),
      steps: [
        {
          title: '1',
          ops: [brick('3005', 'gray', [0, 0, 0])],
          substeps: [
            {
              title: '1.a',
              ops: [brick('3005', 'red', [1, 0, 0])],
              substeps: [{ title: '1.a.i', ops: [brick('3005', 'white', [2, 0, 0])] }],
            },
          ],
        },
      ],
    };
    const r = validateManual(raw);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues.some((i) => i.path.includes('substeps') && i.message.includes('depth'))).toBe(
        true
      );
    }
  });

  it('reports op issues under substeps paths', () => {
    const raw = {
      ...miniWithSubsteps(),
      steps: [
        {
          title: '1',
          ops: [brick('3005', 'gray', [0, 0, 0])],
          substeps: [{ title: '1.a', ops: [{ op: 'brick', part: '9x9', color: 'cyan', at: [0, 0, 0] }] }],
        },
      ],
    };
    const r = validateManual(raw);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues.some((i) => i.path.includes('substeps[0].ops[0]'))).toBe(true);
    }
  });
});

describe('flattenManualOps (HV1)', () => {
  it('walks step ops then substep ops in construction order', () => {
    const ops = flattenManualOps(miniWithSubsteps());
    expect(ops.map((o) => (o.op === 'brick' ? o.color : '?'))).toEqual(['gray', 'red', 'white']);
  });
});

describe('place_assembly with substeps (HV1)', () => {
  it('places bricks from nested substeps via flatten', () => {
    const bricks = bricksFromManualOffset(miniWithSubsteps(), [10, 0, 0]);
    expect(bricks).toEqual([
      { part: '3005', color: 'gray', at: [10, 0, 0] },
      { part: '3005', color: 'red', at: [11, 0, 0] },
      { part: '3005', color: 'white', at: [10, 3, 0] },
    ]);
  });

  it('merges substep assembly into the editor', async () => {
    const state = createEmptyEditorState('master', 'Master');
    const res = await applyMcpCommand(
      { type: 'place_assembly', stem: 'sub-demo', at: [5, 0, 2] },
      {
        levelId: 'brick-lab',
        state,
        readManual: async (stem) => {
          if (stem !== 'sub-demo') return { ok: false, error: 'missing' };
          return { ok: true, stem, manual: miniWithSubsteps() };
        },
      }
    );
    expect(res.ok).toBe(true);
    expect(res.placedCount).toBe(3);
    expect(state.ops).toHaveLength(3);
  });
});
