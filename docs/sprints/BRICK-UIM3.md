# Sprint BRICK-UIM3 — Maquettes HTML thème `w3dts` (editor-ui)

**Statut : ouvert** (2026-12-12).  
Découpage de [docs/plans/ui-editor-ui.md](../plans/ui-editor-ui.md).

Livrable : retheme de [`docs/mocup/`](../mocup/) sur `@naanouff/w3dts-editor-ui@0.0.3`, thème **`w3dts` pur**. Nouveau **canon visuel** avant React atelier (Dockview) et [BRICK-UI1](BRICK-UI1.md).

Pas de React, pas de `dockview`, pas de Tailwind dans ce sprint. TDD : chaque ticket a un test rouge → vert. `pnpm test` (fichier touché) ; `pnpm check` en fin de sprint. Aucun commit sans demande.

**Branche :** [`feature/ui-mocup-w3dts`](../../) depuis `develop` (`0cdf12a`). **PR cible :** `develop`.

Prérequis : editor-ui piné `0.0.3` (deps). UIM1 / UIM2 = structure historique ; UIM3 remplace le look (`--br-*` → `--theme-*` / `--color-*`).

Ordre : **UIM3a → UIM3b → UIM3c → UIM3d**.

---

## Inventaire (état de départ)

| Zone | Chemins |
| ---- | ------- |
| Tokens mocup | [`docs/mocup/css/tokens.css`](../mocup/css/tokens.css) (`--br-*`) |
| CSS joueur | [`docs/mocup/css/base.css`](../mocup/css/base.css), [`screens.css`](../mocup/css/screens.css) |
| HTML joueur | [`docs/mocup/index.html`](../mocup/index.html) + `screens/*.html` |
| Atelier maquette | [`docs/mocup/atelier.html`](../mocup/atelier.html) |
| Canon TS | [`src/renderer/ui/designTokens.ts`](../../src/renderer/ui/designTokens.ts) |
| Accents slices | [`src/racer/levels/registry.ts`](../../src/racer/levels/registry.ts) (`levelAccent` → `var(--br-*)`) |
| Garde-fous | [`tests/uiUxRegression.test.ts`](../../tests/uiUxRegression.test.ts) |
| Package source | `node_modules/@naanouff/w3dts-editor-ui/dist/tokens.css` (+ `form-controls.css`) |

---

## UIM3a — Vendor tokens + sync

Fichiers : `docs/mocup/css/vendor/tokens.css`, `docs/mocup/css/vendor/form-controls.css` (si lié), `docs/mocup/css/layout.css` (constantes `--ui-*` hors vendor), `scripts/sync-editor-ui-mocup-tokens.mjs`, `package.json` (`mocup:sync-tokens`), test sync dans `tests/uiUxRegression.test.ts` (ou `tests/mocupEditorUiTokens.test.ts`).

Fait quand :

- [ ] Copie byte-identique (ou normalisée LF) de `tokens.css` package → `docs/mocup/css/vendor/`.
- [ ] Script `pnpm mocup:sync-tokens` documenté dans [`docs/mocup/README.md`](../mocup/README.md).
- [ ] Test drift : vendor ↔ package piné échoue si désynchro.
- [ ] `--ui-hud-margin`, `--ui-radius`, `--ui-border` (ex.) dans `layout.css`, **pas** dans le vendor.
- [ ] `index.html` / `atelier.html` chargent vendor + layout (même si le look `--br-*` reste jusqu’à UIM3b).

## UIM3b — Restyle écrans joueur

Fichiers : `index.html`, `base.css`, `screens.css`, éventuellement retrait de l’ancien `tokens.css` `--br-*`.

Fait quand :

- [ ] `html[data-theme="w3dts"]` ; plus de Google Fonts Fredoka / Nunito.
- [ ] Surfaces `--color-surface-*`, texte `--color-text-*`, CTA `--theme-accent-color` ; **aucun** `--br-*` sous `docs/mocup/`.
- [ ] Parcours / `data-screen` / microcopy inchangés (`MOCUP_PLAYER_SCREENS`, snippets).
- [ ] Ouvrir `docs/mocup/index.html` : look sombre `w3dts`, navigation OK.

## UIM3c — Restyle atelier maquette

Fichiers : [`docs/mocup/atelier.html`](../mocup/atelier.html).

Fait quand :

- [ ] Même thème `w3dts` ; rail / drawer / footer sombres.
- [ ] Lien depuis l’index conservé.
- [ ] Zones de panneaux peuvent *imiter* un dock (visuel) **sans** lib dockview.
- [ ] Aucun `--br-*` dans `atelier.html`.

## UIM3d — Canon docs + runtime miroir + tests

Fichiers : [`ui-ux.md`](../design/ui-ux.md) §2, [`designTokens.ts`](../../src/renderer/ui/designTokens.ts), [`registry.ts`](../../src/racer/levels/registry.ts), [`atelier.css`](../../src/renderer/atelier/atelier.css) (parity tokens runtime si encore `--br-*`), [`uiUxRegression.test.ts`](../../tests/uiUxRegression.test.ts), [`BRICK-UI1.md`](BRICK-UI1.md), [`mocup/README.md`](../mocup/README.md).

Fait quand :

- [ ] ui-ux §2 = tokens editor-ui ; accents biome = contenu, pas couleurs marque dédiées.
- [ ] `designTokens.ts` sans `BR_COLOR_TOKENS` pastels ; miroir des tokens critiques `--theme-*` / `--color-*`.
- [ ] `levelAccent` → `var(--theme-accent-color)` et/ou `--color-type-*` documentés (mapping unique).
- [ ] Anti-purple : CSS **auteur** seulement (exclure `docs/mocup/css/vendor/`).
- [ ] `pnpm test -- tests/uiUxRegression.test.ts` (et test sync) vert ; `pnpm check` OK.
- [ ] UI1 note : canon = UIM3 / `w3dts` (déjà amorcé ; vérifier cohérence).

---

## Hors de ce sprint

- React `AtelierShell` → `EditorDock` (lot 2 [ui-editor-ui.md](../plans/ui-editor-ui.md)).
- Coque joueur React ([BRICK-UI1](BRICK-UI1.md)).
- Sync runtime `atelier.css` complet / Tailwind (lots suivants).

## Critères de fin de sprint

- Maquettes joueur + atelier : look `w3dts`, parcours inchangé.
- Aucun `--br-*` dans `docs/mocup/` ni couleurs pastel dans `designTokens.ts`.
- Garde-fous verts ; vendor synchro avec editor-ui `0.0.3`.
