/**
 * Product boundary: published @naanouff/w3dts-* (engine + editor UI), métier in this repo.
 * Pins match w3dts-studio overrides for the packages Brick Racer actually consumes.
 */

import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Exact pins — aligned with w3dts-studio; gproc preview carries MeshMaps bake fixes. */
export const W3DTS_PRODUCT_PINS = {
  '@naanouff/w3dts-animation': '0.0.15',
  '@naanouff/w3dts-audio': '0.0.20',
  '@naanouff/w3dts-core': '0.0.38',
  '@naanouff/w3dts-editor-ui': '0.0.3',
  '@naanouff/w3dts-gproc': '0.2.9-preview.sha238616b',
  '@naanouff/w3dts-input': '0.0.22',
  '@naanouff/w3dts-loader-hdr': '0.0.19',
  '@naanouff/w3dts-logger': '0.0.23',
  '@naanouff/w3dts-physics': '0.0.29',
  '@naanouff/w3dts-scripts': '0.0.20',
} as const;

describe('w3dts product boundary', () => {
  it('pins engine, design system, and editor-ui like w3dts-studio', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
      pnpm: { overrides: Record<string, string> };
    };
    const workspace = readFileSync('pnpm-workspace.yaml', 'utf8');
    for (const [name, version] of Object.entries(W3DTS_PRODUCT_PINS)) {
      expect(pkg.dependencies[name], name).toBe(version);
      expect(pkg.pnpm.overrides[name], name).toBe(version);
      expect(workspace, name).toContain(`'${name}': ${version}`);
    }
    // core 0.0.38 binds 23 fragment textures; Electron < 37 (Chromium 134) capped D3D12 at 16.
    const electronMajor = Number(
      (pkg.devDependencies.electron ?? '').replace(/^[^\d]*/, '').split('.')[0]
    );
    expect(electronMajor).toBeGreaterThanOrEqual(37);
  });

  it('keeps métier in this repo and resolves engine packages from npm', () => {
    expect(existsSync('src/racer/host/bootEngine.ts')).toBe(true);
    expect(existsSync('src/renderer/ui/designTokens.ts')).toBe(true);
    expect(existsSync('w3dtsMonoAliases.ts')).toBe(false);
    expect(existsSync('src/racer/types/w3dts-mono.d.ts')).toBe(false);
    const vite = readFileSync('electron.vite.config.ts', 'utf8');
    const vitest = readFileSync('vitest.config.ts', 'utf8');
    expect(vite).not.toContain('w3dtsMonoAliases');
    expect(vitest).not.toContain('w3dtsMonoAliases');
    expect(vite).not.toContain('packages/core/src');
    expect(vite).not.toContain('packages/gproc');
    expect(vite).not.toContain('packages/physics');
    expect(vite).not.toContain('packages/input');
    expect(vite).not.toContain('packages/scripts');
  });

  it('resolves published scripts, physics, and editor-ui', async () => {
    const scripts = await import('@naanouff/w3dts-scripts');
    expect(typeof scripts.createScriptsSystem).toBe('function');
    const physics = await import('@naanouff/w3dts-physics');
    expect(typeof physics.applyKartPhysicsCollisionTuning).toBe('function');
    const theme = await import('@naanouff/w3dts-editor-ui/theme');
    expect(theme.THEME_OPTIONS).toContain('w3dts');
  });
});
