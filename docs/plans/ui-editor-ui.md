# Plan UI — migration `@naanouff/w3dts-editor-ui`

Décision produit (2026-12-12) : **toute l’UI** s’aligne sur le design system editor-ui, thème **`w3dts` pur** (surfaces sombres, accent orange `#ee7b18`, tokens `--theme-*` / `--color-*`). Abandon du canon Fredoka / Nunito / `--br-*` / plaques pastel.

Ordre : **maquette HTML d’abord** → React atelier (Dockview) → coque joueur (overlays).

Réfs : package [`@naanouff/w3dts-editor-ui@0.0.3`](../../package.json) · [ui-ux.md](../design/ui-ux.md) · [mocup/](../mocup/) · sprint [BRICK-UIM3](../sprints/BRICK-UIM3.md) · coque joueur [BRICK-UI1](../sprints/BRICK-UI1.md).

## Dockview

| Surface | `EditorDock` + `dockview` ? |
| ------- | --------------------------- |
| Atelier + brick-lab + catalog (panneaux outils) | **Oui** — remplace le rail/drawer `AtelierShell` |
| Écrans joueur (title, hub, HUD, pause, …) | **Non** — overlays canvas (`UiShell`) |
| Lot maquette UIM3 | **Non** — HTML statique ; `atelier.html` peut imiter des zones de panneaux sans la lib |

Conséquences React atelier : peer `dockview`, Tailwind (scan des sources editor-ui), `import '@naanouff/w3dts-editor-ui/styles.css'`, registres de panneaux métier in-repo (build / hierarchy / prefab / catalog).

## Lot 1 — Maquette (BRICK-UIM3)

**Branche active :** `feature/ui-mocup-w3dts` · sprint [BRICK-UIM3](../sprints/BRICK-UIM3.md) **ouvert**.

```mermaid
flowchart LR
  editorUi["editor-ui tokens.css"] --> mocupTokens["docs/mocup/css"]
  mocupTokens --> player["index.html screens"]
  mocupTokens --> atelier["atelier.html"]
  mocupTokens --> designTokens["designTokens.ts + ui-ux.md"]
  designTokens --> regression["uiUxRegression.test.ts"]
```

1. Vendor sync de `tokens.css` (+ `form-controls.css` si besoin) depuis le package piné vers `docs/mocup/css/vendor/` ; script `scripts/sync-editor-ui-mocup-tokens.mjs` ; test de drift.
2. `html[data-theme="w3dts"]` sur `index.html` et `atelier.html` ; drop Google Fonts Fredoka/Nunito.
3. Restyle `base.css` / `screens.css` / `atelier.html` : surfaces elevated, CTA accent, plus de `var(--br-*)`.
4. Réécrire §2 de [ui-ux.md](../design/ui-ux.md) ; accents biome garage/shop = contenu, pas de couleurs marque dédiées.
5. Aligner [`src/renderer/ui/designTokens.ts`](../../src/renderer/ui/designTokens.ts) ; microcopy / `MOCUP_PLAYER_SCREENS` conservés.
6. Réécrire [`tests/uiUxRegression.test.ts`](../../tests/uiUxRegression.test.ts) : parity tokens editor-ui ; anti-purple sur CSS **auteur** seulement (exclure vendor) ; `levelAccent` → tokens `--theme-*` / `--color-type-*`.

**Done lot 1 :** mocup + atelier look `w3dts`, parcours inchangé ; `pnpm test -- tests/uiUxRegression.test.ts` vert ; aucun `--br-*` dans mocup / couleurs `designTokens` ; pas de React / Tailwind / dockview dans ce lot.

## Lot 2 — React atelier / Dockview (après validation visuelle)

- Tailwind + `styles.css` editor-ui.
- `EditorDock` remplace `AtelierShell` pour la gestion des panels.
- Primitives (`AppMenuBar`, `ThemedSelect`, `Panel`, …) ; retrait progressif de `atelier.css` `--br-*`.

## Lot 3 — Coque joueur (BRICK-UI1 amendé)

- Overlays calqués sur la **nouvelle** maquette UIM3.
- **Sans** dockview.
- Tokens runtime = editor-ui `w3dts`, plus `--br-*`.

## Hors scope immédiat

- Binding live host course / économie / inventaire (inchangé vs UI1).
- Fork ou extension amont des sémantiques material magenta d’editor-ui (exclure du scan anti-purple Brick).
