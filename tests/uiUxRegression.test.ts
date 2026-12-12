/**
 * @file uiUxRegression.test.ts
 * @description Garde-fous UI/UX : thème editor-ui w3dts (UIM3), maquettes, Atelier React.
 * Canon : docs/plans/ui-editor-ui.md · docs/mocup/ · src/renderer/ui/designTokens.ts
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  MOCUP_MICROCOPY_SNIPPETS,
  MOCUP_PLAYER_SCREENS,
  UI_ANTIPATTERN_HEX,
  UI_FONT_TOKENS,
  UI_LAYOUT_TOKENS,
  W3DTS_COLOR_TOKENS,
} from '../src/renderer/ui/designTokens';
import {
  LEVEL_IDS,
  levelAccent,
  levelGroup,
} from '../src/racer/levels/registry';

const ROOT = process.cwd();
const MOCUP = join(ROOT, 'docs', 'mocup');
const VENDOR_TOKENS = join(MOCUP, 'css', 'vendor', 'tokens.css');
const LAYOUT_CSS = join(MOCUP, 'css', 'layout.css');
const PKG_TOKENS = join(
  ROOT,
  'node_modules',
  '@naanouff',
  'w3dts-editor-ui',
  'dist',
  'tokens.css'
);
const ATELIER_CSS = join(ROOT, 'src', 'renderer', 'atelier', 'atelier.css');
const INDEX_HTML = join(MOCUP, 'index.html');
const ATELIER_HTML = join(MOCUP, 'atelier.html');
const UI_UX_MD = join(ROOT, 'docs', 'design', 'ui-ux.md');

function read(path: string): string {
  return readFileSync(path, 'utf8');
}

/** Parse `--name: value;` declarations (first wins). */
function parseCssCustomProps(css: string): Map<string, string> {
  const out = new Map<string, string>();
  const re = /--([a-z0-9-]+)\s*:\s*([^;]+);/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css))) {
    const name = m[1]!.toLowerCase();
    if (!out.has(name)) out.set(name, m[2]!.trim());
  }
  return out;
}

function normalizeHex(value: string): string | null {
  const v = value.trim().toLowerCase();
  const short = /^#([0-9a-f]{3})$/i.exec(v);
  if (short) {
    const [r, g, b] = short[1]!;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  const full = /^#([0-9a-f]{6})$/i.exec(v);
  return full ? `#${full[1]}` : null;
}

function normalizeSpaceRgb(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase();
}

function extractSection(html: string, screen: string): string {
  const re = new RegExp(
    `<section[^>]*data-screen="${screen}"[^>]*>([\\s\\S]*?)</section>`,
    'i'
  );
  const m = re.exec(html);
  expect(m, `section data-screen="${screen}"`).toBeTruthy();
  return m![1]!;
}

function authorMocupCss(): string[] {
  return [
    LAYOUT_CSS,
    join(MOCUP, 'css', 'base.css'),
    join(MOCUP, 'css', 'screens.css'),
    INDEX_HTML,
    ATELIER_HTML,
  ];
}

describe('UI/UX editor-ui tokens (UIM3)', () => {
  it('vendors editor-ui tokens in sync with the pinned package', () => {
    expect(existsSync(VENDOR_TOKENS)).toBe(true);
    expect(existsSync(PKG_TOKENS)).toBe(true);
    const normalize = (s: string) => s.replace(/\r\n/g, '\n');
    expect(normalize(read(VENDOR_TOKENS))).toBe(normalize(read(PKG_TOKENS)));
    const formVendor = join(MOCUP, 'css', 'vendor', 'form-controls.css');
    const formPkg = join(
      ROOT,
      'node_modules',
      '@naanouff',
      'w3dts-editor-ui',
      'dist',
      'form-controls.css'
    );
    expect(existsSync(formVendor)).toBe(true);
    expect(normalize(read(formVendor))).toBe(normalize(read(formPkg)));
  });

  it('ui-ux.md §2 lists w3dts accent + page tokens', () => {
    const md = read(UI_UX_MD);
    expect(md).toMatch(/data-theme=["']w3dts["']/);
    expect(md).toContain('--theme-accent-color');
    expect(md.toLowerCase()).toContain('#ee7b18');
    expect(md).toContain('--color-background-page');
    expect(md).not.toMatch(/--br-plaza-pastel/);
  });

  it('layout.css matches UI_LAYOUT_TOKENS', () => {
    const props = parseCssCustomProps(read(LAYOUT_CSS));
    for (const [key, expected] of Object.entries(UI_LAYOUT_TOKENS)) {
      const got = props.get(`ui-${key}`);
      expect(got, `--ui-${key}`).toBeTruthy();
      if (key.startsWith('scrim')) {
        expect(normalizeSpaceRgb(got!)).toBe(normalizeSpaceRgb(expected));
      } else {
        expect(got!.toLowerCase()).toBe(expected.toLowerCase());
      }
    }
  });

  it('mocup + atelier scrollbars use editor-ui scrollbar tokens', () => {
    const layout = read(LAYOUT_CSS);
    expect(layout).toMatch(/scrollbar-color:\s*var\(--color-scrollbar-thumb\)\s+var\(--color-scrollbar-track\)/);
    expect(layout).toMatch(/::-webkit-scrollbar-thumb/);
    expect(layout).toMatch(/var\(--color-scrollbar-thumb-hover\)/);
    const atelier = read(ATELIER_CSS);
    expect(atelier).toMatch(/--color-scrollbar-thumb\s*:/);
    expect(atelier).toMatch(/scrollbar-color:\s*var\(--color-scrollbar-thumb\)\s+var\(--color-scrollbar-track\)/);
    const catalog = read(join(ROOT, 'src', 'renderer', 'app.css'));
    expect(catalog).toMatch(
      /\.br-catalog__list\s*\{[^}]*scrollbar-color:\s*var\(--color-scrollbar-thumb/
    );
  });

  it('vendor + designTokens share critical w3dts hex values', () => {
    const vendor = parseCssCustomProps(read(VENDOR_TOKENS));
    const w3dtsBlock = read(VENDOR_TOKENS).split("[data-theme='w3dts']")[1] ?? '';
    const themed = parseCssCustomProps(w3dtsBlock);
    expect(normalizeHex(themed.get('theme-accent-color')!)).toBe(
      W3DTS_COLOR_TOKENS['theme-accent-color'].toLowerCase()
    );
    expect(normalizeHex(themed.get('color-background-page')!)).toBe(
      W3DTS_COLOR_TOKENS['color-background-page'].toLowerCase()
    );
    expect(normalizeHex(themed.get('color-text-primary')!)).toBe(
      W3DTS_COLOR_TOKENS['color-text-primary'].toLowerCase()
    );
    expect(vendor.get('font-family-ui') ?? '').toContain(UI_FONT_TOKENS.ui);
  });

  it('mocup author CSS/HTML has no --br-* leftovers', () => {
    for (const file of authorMocupCss()) {
      const text = read(file);
      expect(text, file).not.toMatch(/--br-[a-z0-9-]+/);
    }
    expect(existsSync(join(MOCUP, 'css', 'tokens.css'))).toBe(false);
  });
});

describe('UI/UX mocup player screens (UIM1 structure)', () => {
  it('ships index + redirect screens + assets', () => {
    expect(existsSync(INDEX_HTML)).toBe(true);
    expect(existsSync(join(MOCUP, 'css', 'base.css'))).toBe(true);
    expect(existsSync(join(MOCUP, 'css', 'screens.css'))).toBe(true);
    expect(existsSync(join(MOCUP, 'js', 'nav.js'))).toBe(true);
    expect(existsSync(join(MOCUP, 'assets', 'logo.svg'))).toBe(true);
    for (const screen of MOCUP_PLAYER_SCREENS) {
      const redirect = join(MOCUP, 'screens', `${screen}.html`);
      expect(existsSync(redirect), redirect).toBe(true);
      expect(read(redirect)).toContain(`#${screen}`);
    }
  });

  it('index.html uses data-theme=w3dts and vendor tokens', () => {
    const html = read(INDEX_HTML);
    expect(html).toMatch(/data-theme="w3dts"/);
    expect(html).toContain('css/vendor/tokens.css');
    expect(html).toContain('css/layout.css');
    expect(html).not.toMatch(/Fredoka|Nunito/);
    for (const screen of MOCUP_PLAYER_SCREENS) {
      expect(html).toMatch(new RegExp(`data-screen="${screen}"`, 'i'));
    }
  });

  it('player screens avoid white hover / #fff control surfaces', () => {
    const screens = read(join(MOCUP, 'css', 'screens.css'));
    const hover = screens.match(/\.index-grid a:hover\s*\{([^}]*)\}/);
    expect(hover, 'index-grid hover').toBeTruthy();
    expect(hover![1]).not.toMatch(/background:\s*#fff\b/i);
    expect(hover![1]).toMatch(
      /background:\s*var\(--color-surface-(?:active|hover)\)/
    );
    expect(screens).not.toMatch(/\.slot-tabs button\s*\{[^}]*background:\s*#fff\b/i);
    expect(screens).not.toMatch(/\.stat-bar\s*\{[^}]*background:\s*#fff\b/i);
    const hubChip = screens.match(/\.hub-chip\s*\{([^}]*)\}/);
    expect(hubChip, 'hub-chip').toBeTruthy();
    expect(hubChip![1]).toMatch(/background:\s*var\(--color-surface-elevated\)/);
    expect(hubChip![1]).toMatch(/color:\s*var\(--color-text-primary\)/);
    expect(hubChip![1]).not.toMatch(/255\s*246\s*236/);
    expect(hubChip![1]).not.toMatch(/background:\s*#fff\b/i);
    const base = read(join(MOCUP, 'css', 'base.css'));
    const btnHover = base.match(/\.btn:hover\s*\{([^}]*)\}/);
    expect(btnHover, 'btn:hover').toBeTruthy();
    expect(btnHover![1]).not.toMatch(/background:\s*#fff\b/i);
  });

  it('keeps microcopy pool + critical CTAs', () => {
    const html = read(INDEX_HTML);
    for (const snippet of MOCUP_MICROCOPY_SNIPPETS) {
      expect(html, snippet).toContain(snippet);
    }
    const title = extractSection(html, 'title');
    expect(title).toMatch(/Jouer/i);
    expect(title).toMatch(/Param[eè]tres/i);
    expect(title).toMatch(/pas affilié/i);

    const garage = extractSection(html, 'garage');
    expect(garage).toMatch(/Équiper|Equiper/i);
    expect(garage).toMatch(/Sortir/i);
    expect(garage).toMatch(/btn--oil/);

    const shop = extractSection(html, 'shop');
    expect(shop).toMatch(/Équiper|Acheter|Equiper/i);
    expect(shop).toMatch(/btn--magenta|plaque--magenta/);

    const pause = extractSection(html, 'pause');
    expect(pause).toMatch(/Reprendre/i);
    expect(pause).toMatch(/Recommencer/i);
    expect(pause).toMatch(/Quitter/i);

    const results = extractSection(html, 'results');
    expect(results).toMatch(/RETOUR HUB|Retour hub/i);
  });

  it('race HUD has position/tour/timer/item and forbids speed + minimap', () => {
    const hud = extractSection(read(INDEX_HTML), 'race-hud');
    expect(hud).toMatch(/P\d\/\d/i);
    expect(hud).toMatch(/Tour\s+\d\/\d/i);
    expect(hud).toMatch(/\d{2}:\d{2}/);
    expect(hud).toMatch(/ITEM/i);
    expect(hud).not.toMatch(/minimap/i);
    expect(hud).not.toMatch(/\bkm\/h\b/i);
    expect(hud).not.toMatch(/\bvitesse\b/i);
    expect(hud).not.toMatch(/\bRPM\b/);
  });

  it('nav.js lists the same screens and Esc map for overlays', () => {
    const nav = read(join(MOCUP, 'js', 'nav.js'));
    for (const screen of MOCUP_PLAYER_SCREENS) {
      expect(nav).toContain(`"${screen}"`);
    }
    expect(nav).toMatch(/garage:\s*"hub"/);
    expect(nav).toMatch(/shop:\s*"hub"/);
    expect(nav).toMatch(/"race-hud":\s*"pause"/);
    expect(nav).toMatch(/pause:\s*"race-hud"/);
  });
});

describe('UI/UX atelier (UIM2 + React port)', () => {
  it('ships atelier.html linked from index with vendor tokens', () => {
    expect(existsSync(ATELIER_HTML)).toBe(true);
    const atelier = read(ATELIER_HTML);
    expect(atelier).toMatch(/data-theme="w3dts"/);
    expect(atelier).toContain('css/vendor/tokens.css');
    expect(atelier).toContain('css/layout.css');
    expect(atelier).toMatch(/pas affilié/i);
    expect(atelier).not.toMatch(/Fredoka|Nunito|--br-/);
    const index = read(INDEX_HTML);
    expect(index).toMatch(/atelier\.html/);
  });

  it('atelier mock + registry expose the six slices with theme accents', () => {
    expect([...LEVEL_IDS]).toEqual([
      'race-test',
      'city-test',
      'sandbox-kart',
      'brick-lab',
      'catalog-lab',
      'minifig-lab',
    ]);
    expect(levelGroup('race-test')).toBe('pistes');
    expect(levelGroup('brick-lab')).toBe('labs');
    expect(levelAccent('race-test')).toBe('var(--theme-accent-color)');
    expect(levelAccent('city-test')).toBe('var(--color-type-entity)');
    expect(levelAccent('sandbox-kart')).toBe('var(--theme-accent-secondary)');
    expect(levelAccent('brick-lab')).toBe('var(--theme-accent-color)');
    expect(levelAccent('catalog-lab')).toBe('var(--theme-accent-color)');
    expect(levelAccent('minifig-lab')).toBe('var(--color-type-texture)');

    const html = read(ATELIER_HTML);
    for (const id of LEVEL_IDS) {
      expect(html).toContain(id);
    }
  });

  it('AtelierShell stays the React port of the atelier shell', () => {
    const shell = join(ROOT, 'src', 'renderer', 'atelier', 'AtelierShell.tsx');
    expect(existsSync(shell)).toBe(true);
    const src = read(shell);
    expect(src).toContain("import './atelier.css'");
    expect(src).toContain('LEVEL_IDS');
    expect(src).toMatch(/br-atelier/);
  });

  it('atelier.css defines w3dts accents used by levelAccent', () => {
    const css = read(ATELIER_CSS);
    expect(css).toMatch(/--theme-accent-color\s*:\s*#ee7b18/i);
    expect(css).toMatch(/--color-type-entity\s*:/);
    expect(css).toMatch(/--color-type-texture\s*:/);
  });

  it('telemetry / drawer cards avoid light text on #fff', () => {
    const css = read(ATELIER_CSS);
    const telemetry = css.match(/\.br-atelier-telemetry\s*\{([^}]*)\}/);
    expect(telemetry, 'telemetry rule').toBeTruthy();
    expect(telemetry![1]).toMatch(/background:\s*var\(--color-surface-elevated\)/);
    expect(telemetry![1]).toMatch(/color:\s*var\(--color-text-primary\)/);
    expect(telemetry![1]).not.toMatch(/background:\s*#fff\b/i);
    const mock = read(ATELIER_HTML);
    expect(mock).toMatch(/\.telemetry\s*\{[^}]*background:\s*var\(--color-surface-elevated\)/);
  });

  it('scene cards use elevated surface + primary text (not #fff)', () => {
    const css = read(ATELIER_CSS);
    const card = css.match(/\.br-atelier-card\s*\{([^}]*)\}/);
    expect(card, 'card rule').toBeTruthy();
    expect(card![1]).toMatch(/background:\s*var\(--color-surface-elevated\)/);
    expect(card![1]).toMatch(/color:\s*var\(--color-text-primary\)/);
    expect(card![1]).not.toMatch(/background:\s*#fff\b/i);
    const title = css.match(/\.br-atelier-card__title\s*\{([^}]*)\}/);
    expect(title![1]).toMatch(/color:\s*var\(--color-text-primary\)/);
    const mock = read(ATELIER_HTML);
    expect(mock).toMatch(/\.scene-card\s*\{[^}]*background:\s*var\(--color-surface-elevated\)/);
  });

  it('mocup atelier catalog fields use dark surfaces (not #fff)', () => {
    const mock = read(ATELIER_HTML);
    const field = mock.match(/\.field-input\s*\{([^}]*)\}/);
    expect(field, 'field-input').toBeTruthy();
    expect(field![1]).toMatch(/background:\s*var\(--color-surface-input\)/);
    expect(field![1]).toMatch(/color:\s*var\(--color-text-primary\)/);
    expect(field![1]).not.toMatch(/background:\s*#fff\b/i);
    const list = mock.match(/\.cat-list\s*\{([^}]*)\}/);
    expect(list, 'cat-list').toBeTruthy();
    expect(list![1]).toMatch(/background:\s*var\(--color-surface-input\)/);
    expect(list![1]).not.toMatch(/background:\s*#fff\b/i);
    const meta = mock.match(/\.meta\s*\{([^}]*)\}/);
    expect(meta, 'meta').toBeTruthy();
    expect(meta![1]).toMatch(/background:\s*var\(--color-surface-input\)/);
    expect(meta![1]).not.toMatch(/background:\s*#fff\b/i);
    expect(mock).toMatch(/\.field\s*\{[^}]*color:\s*var\(--color-text-secondary\)/);
    expect(mock).not.toMatch(/\.cat-row\.is-active\s*\{[^}]*background:\s*#fff8d6/i);
  });

  it('collapsed rail marks the active scene with a contrasting ring', () => {
    const css = read(ATELIER_CSS);
    expect(css).toMatch(
      /\.br-atelier\.is-rail-collapsed \.br-atelier-card\.is-active \.br-atelier-card__accent[\s\S]*?border-color:\s*var\(--color-text-primary\)/
    );
    expect(css).toMatch(
      /\.br-atelier\.is-rail-collapsed \.br-atelier-card\.is-active \.br-atelier-card__accent[\s\S]*?0 0 0 2px var\(--theme-accent-color\)/
    );
    const mock = read(ATELIER_HTML);
    expect(mock).toMatch(
      /\.atelier\.is-rail-collapsed \.scene-card\.is-active \.scene-card__accent[\s\S]*?border-color:\s*var\(--color-text-primary\)/
    );
  });

  it('brick-lab toolbar is dark and icon-first', () => {
    const css = read(ATELIER_CSS);
    const bar = css.match(/\.br-brick-toolbar\s*\{([^}]*)\}/);
    expect(bar, 'toolbar rule').toBeTruthy();
    expect(bar![1]).toMatch(/background:\s*var\(--color-surface-elevated\)/);
    expect(bar![1]).not.toMatch(/255\s*246\s*236/);
    expect(css).toMatch(/\.br-atelier-chip--icon\s*\{/);
    const panel = read(
      join(ROOT, 'src', 'renderer', 'brickLab', 'BrickLabBuildPanel.tsx')
    );
    expect(panel).toMatch(/br-atelier-chip--icon/);
    expect(panel).toMatch(/aria-label="Sélection \/ déplacement \(V\)"/);
    expect(panel).not.toMatch(/>\s*<MousePointer2[^/]*\/>\s*Sélection\s*</);
  });

  it('catalog inputs / embedded panel stay on dark surfaces', () => {
    const css = read(ATELIER_CSS);
    expect(css).toMatch(/:root\s*\{[^}]*--color-surface-input:\s*#161e28/i);
    expect(css).toMatch(/background-color:\s*var\(--color-surface-input/);
    expect(css).not.toMatch(
      /\.br-atelier-input,\s*\.br-atelier-select\s*\{[^}]*background:\s*#fff\b/i
    );
    expect(css).not.toMatch(/\.br-build__dialog-item\s*\{[^}]*background:\s*#fff\b/i);
    expect(css).toMatch(
      /\.br-atelier-label\s*\{[^}]*color:\s*var\(--color-text-secondary/
    );
    expect(css).toMatch(
      /\.br-atelier-select option[\s\S]*?background-color:\s*var\(--color-surface-elevated/
    );
    const embedded = css.match(
      /\.br-atelier \.br-catalog--embedded\s*\{([^}]*)\}/
    );
    expect(embedded, 'embedded catalog').toBeTruthy();
    expect(embedded![1]).not.toMatch(/--br-paper:\s*#fff6ec/i);
    expect(embedded![1]).not.toMatch(/--br-ink:\s*#1a1520/i);
    expect(css).toMatch(
      /\.br-atelier-meta\s*\{[^}]*background:\s*var\(--color-surface-input/
    );
    const app = read(join(ROOT, 'src', 'renderer', 'app.css'));
    expect(app).toMatch(
      /\.br-catalog__list\s*\{[^}]*background:\s*var\(--color-surface-input\)/
    );
  });

  it('brick-lab does not lock the rail to collapsed width (expanded state works)', () => {
    const css = read(ATELIER_CSS);
    const brickLabOnly = [
      ...css.matchAll(/(?:^|\n)\.br-atelier\.is-brick-lab\s*\{([^}]*)\}/g),
    ].map((m) => m[1]);
    expect(brickLabOnly.some((b) => /--menubar-h/.test(b!))).toBe(true);
    for (const block of brickLabOnly) {
      expect(block).not.toMatch(/--rail-w\s*:\s*56px/);
    }
    expect(css).toMatch(
      /\.br-atelier\.is-rail-collapsed\s*\{[^}]*--rail-w\s*:\s*56px/
    );
  });

  it('brick-lab hierarchy + collapsible panels (HV5/HV6)', () => {
    const css = read(ATELIER_CSS);
    const shell = read(join(ROOT, 'src', 'renderer', 'atelier', 'AtelierShell.tsx'));
    const hierarchy = read(
      join(ROOT, 'src', 'renderer', 'brickLab', 'BrickHierarchyPanel.tsx')
    );
    const mock = read(ATELIER_HTML);

    expect(css).toMatch(/\.br-atelier-tree\b/);
    expect(css).toMatch(/is-tree-collapsed/);
    expect(css).toMatch(/is-drawer-collapsed/);
    expect(css).toMatch(
      /\.br-atelier\.is-tree-collapsed \.br-atelier-tree,\s*\.br-atelier\.is-drawer-collapsed \.br-atelier-drawer\s*\{[^}]*padding:\s*0/
    );
    const collapsedHead = css.match(
      /\.br-atelier\.is-tree-collapsed \.br-atelier-tree__head[\s\S]*?\{([^}]*)\}/
    );
    expect(collapsedHead, 'collapsed head rule').toBeTruthy();
    expect(collapsedHead![1]).not.toMatch(/transform/);
    const menuZ = css.match(/\.br-atelier-menubar\s*\{[^}]*z-index:\s*(\d+)/);
    const stripZ = css.match(
      /\.br-atelier\.is-tree-collapsed \.br-atelier-tree,\s*\.br-atelier\.is-drawer-collapsed \.br-atelier-drawer\s*\{[^}]*z-index:\s*(\d+)/
    );
    expect(menuZ, 'menubar z-index').toBeTruthy();
    expect(stripZ, 'collapsed strip z-index').toBeTruthy();
    expect(Number(menuZ![1])).toBeGreaterThan(Number(stripZ![1]));
    expect(css).toMatch(
      /\.br-atelier\.is-brick-lab\s*\{[^}]*grid-template-columns:\s*var\(--rail-w\)\s+var\(--tree-w\)/
    );
    expect(shell).toContain('br-atelier-tree');
    expect(shell).toContain("e.key === '['");
    expect(shell).toContain("e.key === ']'");
    expect(shell).toContain('br.brickLab.panels');
    expect(hierarchy).toContain('role="tree"');
    expect(hierarchy).toContain('treeitem');
    expect(mock).toContain('id="hierarchy-tree"');
    expect(mock).toContain('is-brick-lab');
    expect(mock).toMatch(/e\.key === "\["/);
  });

  it('brick-lab kit ergonomics (KE5–KE7)', () => {
    const hierarchy = read(
      join(ROOT, 'src', 'renderer', 'brickLab', 'BrickHierarchyPanel.tsx')
    );
    const menu = read(join(ROOT, 'src', 'renderer', 'brickLab', 'BrickLabMenuBar.tsx'));
    const catalog = read(join(ROOT, 'src', 'renderer', 'catalog', 'CatalogBrowserPanel.tsx'));
    const build = read(join(ROOT, 'src', 'renderer', 'brickLab', 'BrickLabBuildPanel.tsx'));
    const css = read(ATELIER_CSS);

    expect(hierarchy).toContain('Nouvelle étape');
    expect(hierarchy).toContain('is-active-step');
    expect(hierarchy).toContain('Pièces référencées');
    expect(hierarchy).toContain('Nouvel assemblage');
    expect(menu).toContain('Checkpoint set');
    expect(catalog).toContain('onAddToStep');
    expect(catalog).toContain('Pièces étape');
    expect(build).toContain('checkpointSet');
    expect(build).toContain('onCheckpointSet');
    expect(css).toMatch(/\.br-atelier-tree__item\.is-active-step/);
    expect(css).toMatch(/\.br-atelier-bom\.is-planned/);
  });

  it('brick-lab prefab store (PS)', () => {
    const build = read(join(ROOT, 'src', 'renderer', 'brickLab', 'BrickLabBuildPanel.tsx'));
    const panel = read(join(ROOT, 'src', 'renderer', 'brickLab', 'BrickPrefabPanel.tsx'));
    const preload = read(join(ROOT, 'src', 'preload', 'index.ts'));
    const write = read(join(ROOT, 'src', 'main', 'brickPrefabWrite.ts'));
    expect(write).toContain('prefabs');
    expect(write).toContain('.prefab.json');
    expect(preload).toContain('writeBrickPrefab');
    expect(preload).toContain('listBrickPrefabs');
    expect(preload).toContain('readBrickPrefab');
    expect(build).toContain('writeBrickPrefab');
    expect(build).toContain('listBrickPrefabs');
    expect(build).toContain('.prefab.json');
    expect(build).toContain('onNewPrefab');
    expect(panel).toContain('Nouveau prefab');
    expect(panel).toContain('onNewPrefab');
  });

  it('brick-lab prefab dir prefs (PP)', () => {
    const prefs = read(join(ROOT, 'src', 'main', 'brickLabPrefs.ts'));
    const main = read(join(ROOT, 'src', 'main', 'index.ts'));
    const preload = read(join(ROOT, 'src', 'preload', 'index.ts'));
    const build = read(join(ROOT, 'src', 'renderer', 'brickLab', 'BrickLabBuildPanel.tsx'));
    expect(prefs).toContain('defaultPrefabDir');
    expect(prefs).toContain('resolvePrefabDir');
    expect(main).toContain('brick-lab-prefs-get');
    expect(main).toContain('brick-lab-prefs-browse-prefab-dir');
    expect(preload).toContain('browseBrickPrefabDir');
    expect(build).toContain('aria-label="Paramètres"');
    expect(build).toContain('Dossier prefabs');
    expect(build).toContain('Parcourir');
    expect(build).toContain('Réinitialiser');
    expect(build).toContain('browseBrickPrefabDir');
  });

  it('brick-lab prefab tabs (PF4/PF5/PF6)', () => {
    const shell = read(join(ROOT, 'src', 'renderer', 'atelier', 'AtelierShell.tsx'));
    const main = read(join(ROOT, 'src', 'renderer', 'main.tsx'));
    const prefab = read(join(ROOT, 'src', 'renderer', 'brickLab', 'BrickPrefabPanel.tsx'));
    const build = read(join(ROOT, 'src', 'renderer', 'brickLab', 'BrickLabBuildPanel.tsx'));
    const mock = read(ATELIER_HTML);
    const css = read(ATELIER_CSS);

    expect(shell).toContain('role="tablist"');
    expect(shell).toContain('role="tab"');
    expect(shell).toContain('drawerTab');
    expect(shell).toContain("drawerTab === 'prefab'");
    expect(shell).toContain('brickPrefabHost');
    expect(main).toContain('brickPrefabHostRef');
    expect(main).toContain('br-brick-prefab-host');
    expect(main).toContain('prefabHost={brickPrefabHostRef}');
    expect(prefab).toContain('Pinceau');
    expect(prefab).toContain('Modifier');
    expect(prefab).toContain('PREFAB_CATEGORIES');
    expect(prefab).toContain('br-catalog__list');
    expect(prefab).toContain('br-catalog__grid');
    expect(prefab).toContain('br-catalog__row-thumb');
    expect(prefab).toContain("useState<ViewMode>('list')");
    expect(prefab).toContain('brickManualOverlayUrl');
    expect(build).toContain('placeEditorPrefab');
    expect(build).toContain('saveAsPrefab');
    expect(css).toMatch(/\.br-atelier-drawer-tab\b/);
    expect(css).toMatch(/\.br-atelier-prefab\b/);
    expect(css).toMatch(/\.br-atelier-drawer__pane\s*\{[^}]*min-height:\s*0/);
    expect(css).toMatch(/\.br-atelier-drawer__pane\[hidden\]\s*\{[^}]*display:\s*none/);
    expect(shell).toContain('br-atelier-drawer__pane');
    expect(mock).toContain('role="tablist"');
    expect(mock).toContain('data-drawer-tab="prefab"');
    expect(mock).toContain('id="panel-prefab"');
  });

  it('brick-lab stud grid toggle (GS3)', () => {
    const build = read(join(ROOT, 'src', 'renderer', 'brickLab', 'BrickLabBuildPanel.tsx'));
    const prefs = read(join(ROOT, 'src', 'racer', 'hub', 'brick', 'manuals', 'labPrefs.ts'));
    const clutch = read(join(ROOT, 'src', 'racer', 'hub', 'brick', 'manual', 'studClutch.ts'));
    expect(build).toContain('aria-label="Grille de studs"');
    expect(build).toContain('aria-pressed={studGridOn}');
    expect(build).toContain('writeBrickLabStudGrid');
    expect(build).toContain('LOOSE_GHOST_STATUS');
    expect(clutch).toContain('posé sans tenon');
    expect(prefs).toContain('brick-racer.brickLab.studGrid');
    expect(prefs).toContain("if (raw === '0') return false");
  });
});

describe('UI/UX anti-patterns', () => {
  const authorCssRoots = [
    LAYOUT_CSS,
    join(MOCUP, 'css', 'base.css'),
    join(MOCUP, 'css', 'screens.css'),
    ATELIER_CSS,
    ATELIER_HTML,
  ];

  it('rejects purple / indigo SaaS palette in author CSS (not vendor)', () => {
    for (const file of authorCssRoots) {
      const text = read(file).toLowerCase();
      for (const hex of UI_ANTIPATTERN_HEX) {
        expect(text.includes(hex), `${file} contains ${hex}`).toBe(false);
      }
    }
  });

  it('rejects glassmorphism violet / heavy glow language in player CSS', () => {
    const playerCss = [
      read(join(MOCUP, 'css', 'base.css')),
      read(join(MOCUP, 'css', 'screens.css')),
    ].join('\n');
    expect(playerCss).not.toMatch(/backdrop-filter\s*:\s*blur\([^)]{4,}\)/i);
    expect(playerCss).not.toMatch(
      /box-shadow\s*:[^;]*0\s+0\s+\d{2,}px[^;]*#(?:7c3aed|8b5cf6|a78bfa)/i
    );
  });

  it('does not hardcode antipattern hex in renderer TSX', () => {
    const rendererDir = join(ROOT, 'src', 'renderer');
    const files = readdirSync(rendererDir, { recursive: true })
      .map(String)
      .filter((f) => f.endsWith('.tsx') || f.endsWith('.css'));
    for (const rel of files) {
      const text = read(join(rendererDir, rel)).toLowerCase();
      for (const hex of UI_ANTIPATTERN_HEX) {
        expect(text.includes(hex), `${rel} contains ${hex}`).toBe(false);
      }
    }
  });
});
