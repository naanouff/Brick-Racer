import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GProcExecutor, bootstrapGProcRuntime, type GProcGraph } from '@naanouff/w3dts-gproc';
import { sandboxKartSpec } from '../src/racer/levels/sandboxKart/sandboxKartSpec';

const publicDir = resolve(__dirname, '../public');

function readPublic(url: string): string {
  return readFileSync(resolve(publicDir, url.replace(/^\//, '')), 'utf8');
}

describe('sandbox kart assets', () => {
  it('every geometry graph executes with the published gproc', () => {
    bootstrapGProcRuntime();
    for (const ref of sandboxKartSpec.geometryGraphs) {
      const graph = JSON.parse(readPublic(ref.url)) as GProcGraph;
      const result = GProcExecutor.executeDetailed(graph, {});
      expect(result.errors, ref.id).toEqual([]);
      expect(result.ok, ref.id).toBe(true);
    }
  });

  it('shader templates stay on the published core binding set (no hybrid AOV)', () => {
    // These templates match the pinned core. Monorepo HEAD templates reference hybridShadowAov
    // and fail every material pipeline.
    const pbr = readPublic('/shaders/graph_templates/pbr_master_node.wgsl');
    expect(pbr).not.toContain('hybridShadowAov');
  });

  it('brdf LUT fragment shader outputs vec4f for core 0.0.38 rgba16float target', () => {
    const brdf = readPublic('/shaders/ibl/brdf.frag.wgsl');
    expect(brdf).toMatch(/->\s*@location\(0\)\s*vec4<f32>/);
  });
});
