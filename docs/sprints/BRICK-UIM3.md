# Sprint BRICK-UIM3 — Maquettes HTML thème `w3dts` (editor-ui)

Découpage de [docs/plans/ui-editor-ui.md](../plans/ui-editor-ui.md). Livrable : retheme de [`docs/mocup/`](../mocup/) sur `@naanouff/w3dts-editor-ui` thème **`w3dts` pur**.

Objectif : nouveau **canon visuel** (tokens, chrome sombre, accent orange) **avant** la migration React atelier (Dockview) et [BRICK-UI1](BRICK-UI1.md). Pas de React, pas de `dockview`, pas de Tailwind dans ce sprint.

Prérequis : editor-ui piné `0.0.3` (déjà en deps). UIM1 / UIM2 restent l’historique de structure ; UIM3 remplace leur look.

Branche prévue : suite de la branche UI / atelier en cours, ou `feature/ui-mocup-w3dts`. PR cible : `develop`.

---

## UIM3a — Vendor tokens + sync

Fait quand :

- Copie synchro de `node_modules/@naanouff/w3dts-editor-ui/dist/tokens.css` (et `form-controls.css` si besoin) sous `docs/mocup/css/vendor/`.
- Script `scripts/sync-editor-ui-mocup-tokens.mjs` (ou équivalent) documenté.
- Test : drift vendor ↔ package piné échoue si désynchro.
- Constantes layout locales non-marque (`--ui-hud-margin`, etc.) hors fichier vendor.

## UIM3b — Restyle écrans joueur

Fait quand :

- `index.html` : `data-theme="w3dts"` ; plus de Fredoka / Nunito.
- `base.css` / `screens.css` : surfaces `--color-surface-*`, texte `--color-text-*`, CTA `--theme-accent-color` ; aucun `--br-*`.
- Parcours / `data-screen` / microcopy inchangés.

## UIM3c — Restyle atelier maquette

Fait quand :

- `atelier.html` même thème ; rail / drawer / footer sombres.
- Lien depuis l’index conservé.
- Zones de panneaux peuvent *imiter* un dock (visuel) sans lib dockview.

## UIM3d — Canon docs + runtime miroir + tests

Fait quand :

- [ui-ux.md](../design/ui-ux.md) §2 réécrit (tokens editor-ui).
- [`designTokens.ts`](../../src/renderer/ui/designTokens.ts) aligné ; accents `levelAccent` migrés.
- [`uiUxRegression.test.ts`](../../tests/uiUxRegression.test.ts) vert ; anti-purple sur CSS auteur seulement.
- [mocup/README.md](../mocup/README.md) pointe UIM3 + plan ui-editor-ui.
- Note dans [BRICK-UI1.md](BRICK-UI1.md) : canon = UIM3 / thème `w3dts`.

---

## Hors de ce sprint

- React `AtelierShell` → `EditorDock` (lot 2 du plan).
- Coque joueur React (UI1).
- Commit / PR sans demande explicite.
