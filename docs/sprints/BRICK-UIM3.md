# Sprint BRICK-UIM3 — Maquettes HTML thème `w3dts` (editor-ui)

**Statut : implémenté** (2026-12-12) — à reviewer / merger.  
Découpage de [docs/plans/ui-editor-ui.md](../plans/ui-editor-ui.md).

Livrable : retheme de [`docs/mocup/`](../mocup/) sur `@naanouff/w3dts-editor-ui@0.0.3`, thème **`w3dts` pur**.

Pas de React Dockview / Tailwind dans ce sprint. `pnpm test -- tests/uiUxRegression.test.ts` ; `pnpm check`.

**Branche :** `feature/ui-mocup-w3dts`. **PR cible :** `develop`.

Ordre : UIM3a → UIM3b → UIM3c → UIM3d.

---

## UIM3a — Vendor tokens + sync ✅

- [x] Vendor `docs/mocup/css/vendor/{tokens,form-controls}.css`
- [x] `pnpm mocup:sync-tokens` (`scripts/sync-editor-ui-mocup-tokens.mjs`)
- [x] Test drift vendor ↔ package
- [x] `layout.css` (`--ui-*`) ; HTML charge vendor + layout

## UIM3b — Restyle écrans joueur ✅

- [x] `data-theme="w3dts"` ; plus Fredoka / Nunito
- [x] `base.css` / `screens.css` sur tokens editor-ui ; aucun `--br-*` sous `docs/mocup/`
- [x] Parcours / microcopy inchangés

## UIM3c — Restyle atelier maquette ✅

- [x] `atelier.html` thème `w3dts` ; rail/drawer sombres via tokens
- [x] Lien index conservé ; aucun `--br-*`

## UIM3d — Canon docs + runtime miroir + tests ✅

- [x] [ui-ux.md](../design/ui-ux.md) §2 tokens editor-ui
- [x] [`designTokens.ts`](../../src/renderer/ui/designTokens.ts) `W3DTS_COLOR_TOKENS`
- [x] `levelAccent` → `--theme-*` / `--color-type-*`
- [x] `atelier.css` :root w3dts + alias `--br-*` legacy React
- [x] Anti-purple sur CSS auteur seulement
- [x] Regression verte

---

## Hors de ce sprint

- React `AtelierShell` → `EditorDock` (lot 2).
- Coque joueur React ([BRICK-UI1](BRICK-UI1.md)).
