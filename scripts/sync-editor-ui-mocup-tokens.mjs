/**
 * Sync @naanouff/w3dts-editor-ui CSS into docs/mocup/css/vendor/.
 * Usage: node scripts/sync-editor-ui-mocup-tokens.mjs
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkgDir = join(root, 'node_modules', '@naanouff', 'w3dts-editor-ui', 'dist');
const outDir = join(root, 'docs', 'mocup', 'css', 'vendor');
const files = ['tokens.css', 'form-controls.css'];

mkdirSync(outDir, { recursive: true });
for (const name of files) {
  const src = join(pkgDir, name);
  if (!existsSync(src)) {
    console.error(`missing ${src}`);
    process.exit(1);
  }
  const dest = join(outDir, name);
  // Always LF so vendor ↔ package drift checks match on Windows + Linux CI.
  const text = readFileSync(src, 'utf8').replace(/\r\n/g, '\n');
  writeFileSync(dest, text, 'utf8');
  console.log(`synced ${name} (${Buffer.byteLength(text)} bytes)`);
}
