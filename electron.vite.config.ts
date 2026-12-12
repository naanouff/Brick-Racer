import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: {
          index: resolve('src/main/index.ts'),
          ldrawBakeWorker: resolve('src/main/ldrawBakeWorker.ts'),
        },
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        output: {
          format: 'cjs',
          entryFileNames: 'index.js',
        },
      },
    },
  },
  renderer: {
    root: resolve('src/renderer'),
    publicDir: resolve('public'),
    plugins: [react()],
    resolve: {
      // World stores components by class identity: one copy of each engine package or
      // components added by gproc/physics/scripts are invisible to the renderer.
      dedupe: [
        '@naanouff/w3dts-core',
        '@naanouff/w3dts-logger',
        '@naanouff/w3dts-physics',
        '@naanouff/w3dts-gproc',
        '@naanouff/w3dts-scripts',
        '@naanouff/w3dts-input',
        'gl-matrix',
      ],
    },
    server: {
      watch: {
        // ED4: IPC save writes manuals/*.manual.json; eager registry glob must not
        // HMR-remount brick-lab (that wiped the live editor to empty untitled).
        ignored: [
          '**/tmp/**',
          '**/hub/brick/manuals/**/*.manual.json',
          '**/hub/brick/prefabs/**/*.prefab.json',
        ],
      },
    },
  },
});
