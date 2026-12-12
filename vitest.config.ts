import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    dedupe: [
      '@naanouff/w3dts-core',
      '@naanouff/w3dts-logger',
      '@naanouff/w3dts-input',
      '@naanouff/w3dts-physics',
      '@naanouff/w3dts-gproc',
      '@naanouff/w3dts-scripts',
      'gl-matrix',
    ],
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
