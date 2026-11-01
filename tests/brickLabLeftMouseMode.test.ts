/**
 * @file brickLabLeftMouseMode.test.ts
 * @description Leaving brick-lab must not steal chase preference (race/city chase cam).
 */

import { describe, expect, it, vi } from 'vitest';
import {
  brickLabMouseModeClaimsOrbital,
  setBrickLabLeftMouseMode,
} from '../src/racer/levels/brickLab/brickLabCamera';

describe('brickLabMouseModeClaimsOrbital', () => {
  it('only rotate/pan claim orbital (null must preserve chase)', () => {
    expect(brickLabMouseModeClaimsOrbital('rotate')).toBe(true);
    expect(brickLabMouseModeClaimsOrbital('pan')).toBe(true);
    expect(brickLabMouseModeClaimsOrbital(null)).toBe(false);
  });
});

describe('setBrickLabLeftMouseMode preference', () => {
  it('mode null does not call setGameViewCameraPreference', () => {
    const setPreference = vi.fn();
    const ctrl = { leftMouseMode: 'rotate' as 'rotate' | 'pan' | null };
    // Duck-typed engine: orbital() uses instanceof, so claim path is what we assert
    // via brickLabMouseModeClaimsOrbital; here we spy the preference gate indirectly
    // by ensuring null never requests orbital through the exported predicate.
    expect(brickLabMouseModeClaimsOrbital(null)).toBe(false);
    const engine = {
      setGameViewCameraPreference: setPreference,
      cameraControllerManager: {
        getActiveController: () => ctrl,
      },
    };
    // Without a real OrbitalCameraController instance, set returns false — still must
    // not claim preference before the instanceof check fails.
    setBrickLabLeftMouseMode(
      engine as unknown as Parameters<typeof setBrickLabLeftMouseMode>[0],
      null
    );
    expect(setPreference).not.toHaveBeenCalled();
  });
});
