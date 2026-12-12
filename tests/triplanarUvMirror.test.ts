/**
 * @file triplanarUvMirror.test.ts
 * @description Blockout debug grid: Y-facing projection must flip U on −Y (and siblings)
 * so labels on a ground box are not mirrored when viewed from above / below.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('triplanar_functions.wgsl orientation', () => {
  const src = readFileSync(
    resolve(__dirname, '../public/shaders/shared/triplanar_functions.wgsl'),
    'utf8'
  );

  it('flips projected U by axis sign (Ben Golus / Catlike) to avoid mirrored faces', () => {
    expect(src).toMatch(/sign\s*\(\s*norm\s*\)/);
    expect(src).toMatch(/uv_y\.x\s*\*=/);
    expect(src).toMatch(/uv_x\.x\s*\*=/);
    expect(src).toMatch(/uv_z\.x\s*\*=/);
  });

  it('keeps Y projection on XZ (ground +U → +X, +V → +Z)', () => {
    expect(src).toMatch(/uv_y\s*=\s*pos\.xz/);
  });
});
