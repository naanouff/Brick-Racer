/**
 * @file brickLabEmptyDefault.test.ts
 * @description Brick-lab boots empty — no default fountain landmark in the viewport.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { manualToLandmark } from '../src/racer/hub/brick/manual/manualToLandmark';
import { flattenManualOps, validateManual } from '../src/racer/hub/brick/manual/manualSchema';
import { emptyBrickLabManual } from '../src/racer/levels/brickLab/editor/editorIo';

const ROOT = join(__dirname, '..');

function read(rel: string): string {
  return readFileSync(join(ROOT, rel), 'utf8');
}

describe('brick-lab empty default', () => {
  it('emptyBrickLabManual has no brick ops and assembles empty', () => {
    const manual = emptyBrickLabManual();
    expect(manual.id).toBe('landmark.untitled');
    expect(flattenManualOps(manual)).toHaveLength(0);
    expect(validateManual(manual).ok).toBe(true);
    const built = manualToLandmark(manual, { shell: false, allowEmpty: true });
    expect(built.spec.poses).toHaveLength(0);
    expect(built.report.total).toBe(0);
  });

  it('SceneDirector loads brick-lab with empty manual, not prefs fountain', () => {
    const scene = read('src/racer/scene/SceneDirector.ts');
    expect(scene).toContain('emptyBrickLabManual');
    expect(scene).toContain('manual: emptyBrickLabManual()');
    expect(scene).not.toContain('readBrickLabManualId()');
    expect(scene).not.toContain('readBrickLabShell()');
  });

  it('spawnBrickLab fallback is untitled empty, not fountain', () => {
    const spawn = read('src/racer/levels/brickLab/spawnBrickLab.ts');
    expect(spawn).toContain('emptyBrickLabManual');
    expect(spawn).not.toMatch(/manualId\s*=\s*[^;]*'fountain'/);
  });

  it('BuildPanel always syncs editor state on host mount', () => {
    const build = read('src/renderer/brickLab/BrickLabBuildPanel.tsx');
    expect(build).toContain('syncScene(stateRef.current)');
    expect(build).not.toContain('if (!host || !draftRestoredRef.current) return');
  });

  it('labPrefs default manual is not fountain', () => {
    const prefs = read('src/racer/hub/brick/manuals/labPrefs.ts');
    // Prefs still used by HUD reload; empty boot must not depend on this default.
    expect(prefs).not.toMatch(/return\s+'fountain'/);
    expect(prefs).toMatch(/return\s+null/);
    expect(prefs).toContain('clearBrickLabManualId');
  });

  it('SceneDirector clears saved landmark on empty brick-lab boot', () => {
    const scene = read('src/racer/scene/SceneDirector.ts');
    expect(scene).toContain('clearBrickLabManualId()');
  });
});
