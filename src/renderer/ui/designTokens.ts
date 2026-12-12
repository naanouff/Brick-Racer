/**
 * @file designTokens.ts
 * @description Canon machine UI — editor-ui thème `w3dts` (docs/plans/ui-editor-ui.md, UIM3).
 */

/** Tokens couleur critiques (valeurs thème `w3dts` / defaults editor-ui). */
export const W3DTS_COLOR_TOKENS = {
  'theme-accent-color': '#EE7B18',
  'theme-accent-color-hover': '#FFAC2A',
  'theme-accent-secondary': '#2B527B',
  'color-background-page': '#121820',
  'color-text-primary': '#F5F5F7',
  'color-text-secondary': '#A1A1A6',
  'color-surface-elevated': 'rgba(28, 40, 56, 0.94)',
} as const;

export type W3dtsColorToken = keyof typeof W3DTS_COLOR_TOKENS;

/** Layout mocup (`docs/mocup/css/layout.css`). */
export const UI_LAYOUT_TOKENS = {
  'hud-margin': '48px',
  radius: '6px',
  border: '1px',
  scrim: 'rgb(18 24 32 / 55%)',
  'scrim-heavy': 'rgb(18 24 32 / 72%)',
} as const;

export const UI_FONT_TOKENS = {
  ui: 'Inter',
  mono: 'JetBrains Mono',
} as const;

/** Écrans joueur (`data-screen`) — UIM1 structure / ui-ux §3. */
export const MOCUP_PLAYER_SCREENS = [
  'title',
  'loading',
  'hub',
  'garage',
  'shop',
  'countdown',
  'race-hud',
  'pause',
  'results',
  'settings',
] as const;

/** Microcopy pool v1 (sous-chaînes stables). */
export const MOCUP_MICROCOPY_SNIPPETS = [
  'Tu n’es personne. Encore.',
  'Chargement de ta médiocrité',
  'On jugera ton build',
  'Pas de glory',
  'Même la médiocrité a droit à un break',
] as const;

/** Palettes / motifs refusés dans CSS auteur (pas le vendor editor-ui). */
export const UI_ANTIPATTERN_HEX = [
  '#7c3aed',
  '#8b5cf6',
  '#a78bfa',
  '#6366f1',
  '#4f46e5',
  '#7e22ce',
] as const;
