import { describe, expect, it } from 'vitest';

describe('hid gamepad input', () => {
  it('exports writeGamepadHardware from published input', async () => {
    const input = await import('@naanouff/w3dts-input');
    expect(typeof input.writeGamepadHardware).toBe('function');
    expect(typeof input.GAMEPAD_SLOT_COUNT).toBe('number');
    expect(input.GAMEPAD_SLOT_COUNT).toBeGreaterThanOrEqual(4);
  });
});
