# Sprint BRICK-PF — Onglets Catalogue / Prefab

Découpage de [docs/plans/brick-lab-prefabs.md](../plans/brick-lab-prefabs.md).  
Réfs : [brick-lab-hierarchy.md](../plans/brick-lab-hierarchy.md) · [BRICK-HV](BRICK-HV.md) · [brick-lab-editor.md](../plans/brick-lab-editor.md) · [BRICK-ED](BRICK-ED.md) · [BRICK-LT](BRICK-LT.md) · [dev-atelier.md](../plans/dev-atelier.md).

Objectif : dans le volet droit brick-lab, ajouter des **onglets Catalogue / Prefab**. Un prefab est un manuel `.manual.json` avec métadonnée `prefab` (catégorie, tags). Depuis l’onglet : **Pinceau** (pose comme sous-étape) ou **Modifier** (charge le stem). On peut aussi enregistrer une construction libre comme prefab.

Ordre : **PF1 → PF2 → PF3 → PF4 → PF5 → PF6 → PF7**. Chaque ticket de code : `pnpm test` + `pnpm check`. Aucun commit sans demande. TDD (rouge → vert → refactor).

Branche : `feature/brick-lab-hierarchy` (suite de HV). PR cible : `develop`.

Prérequis : HV1–HV6 (sous-étapes, hiérarchie, volets repliables) ; ED4–ED6 ; MCP `place_assembly` / `get_assembly` (LT) ; IPC manuels.

---

## BRICK-PF1 — Métadonnée `prefab` + validation ✅

Fichiers : [`manualSchema.ts`](../../src/racer/hub/brick/manual/manualSchema.ts), manuels étiquetés sous [`manuals/`](../../src/racer/hub/brick/manuals/), `tests/manualPrefabMeta.test.ts`.

Fait quand :

- `PREFAB_CATEGORIES = ['plante','maison','batiment','minifigure','vehicule','decor','autre']`.
- `BrickManualPrefabMeta = { category; tags?: string[] }` ; `BrickManual.prefab?`.
- `validateBrickManual` : catégorie inconnue → erreur ; tags non-string → erreur ; absence de `prefab` → OK.
- Étiquetage initial d’au moins un manuel par catégorie utile (ex. cypress → `plante`, garage/mairie → `batiment`, fountain/pad/gate → `decor`).
- Tests : accept / reject ; manuels étiquetés valides.

## BRICK-PF2 — Index prefabs ✅

Fichiers : `src/racer/hub/brick/manuals/prefabIndex.ts` (nouveau), barrels manuals / brick, `tests/prefabIndex.test.ts`.

Fait quand :

- `PrefabEntry = { stem; title; category; tags; brickCount; size: [w,h,d] }`.
- `listPrefabs()` depuis le registry eager ; `groupPrefabsByCategory` ; `filterPrefabs({ category, query })`.
- `assemblyBounds(manual)` via `flattenManualOps` (studs AABB).
- Refresh session : après save / à l’ouverture de l’onglet, relecture via `listBrickManuals` + `readBrickManual` (pas d’attente HMR).
- Tests : list / group / filter / bounds.

## BRICK-PF3 — Pose prefab = sous-étape ✅

Fichiers : [`editorState.ts`](../../src/racer/levels/brickLab/editor/editorState.ts), [`mcpCommands.ts`](../../src/racer/levels/brickLab/editor/mcpCommands.ts), `tests/brickLabPrefabPlace.test.ts`.

Fait quand :

- `EditorState.brushPrefabStem: string | null` ; outil reste `brush` ; choix d’une pièce catalogue → `brushPrefabStem = null`.
- `placeEditorPrefab(state, manual, at, title)` : crée une sous-étape `Prefab · <titre>` sous l’étape active ; assigne ce `stepId` à toutes les briques ; un seul `pushUndo` ; collision → aucune écriture + conflits.
- `place_assembly` MCP réutilise `placeEditorPrefab` (sous-étape aussi côté agent).
- `buildBomHierarchy` montre la sous-étape.
- Tests : pose OK ; collision no-op ; undo unique ; nœud hiérarchie.

## BRICK-PF4 — Maquette `atelier.html` ✅

Fichiers : [`docs/mocup/atelier.html`](../mocup/atelier.html), éventuellement [`docs/mocup/README.md`](../mocup/README.md).

Fait quand :

- Tiroir brick-lab : `role="tablist"` Catalogue / Prefab ; panneau Prefab avec chips catégories + cartes factices (Pinceau / Modifier).
- Tokens [ui-ux.md](../design/ui-ux.md) §2. Repli tiroir inchangé.
- Checklist visuelle : bascule d’onglets ; repli affiche le libellé de l’onglet actif.

## BRICK-PF5 — Shell React : tablist + portail ✅

Fichiers : [`AtelierShell.tsx`](../../src/renderer/atelier/AtelierShell.tsx), [`atelier.css`](../../src/renderer/atelier/atelier.css), [`main.tsx`](../../src/renderer/main.tsx), [`BrickLabBuildPanel.tsx`](../../src/renderer/brickLab/BrickLabBuildPanel.tsx), [`tests/uiUxRegression.test.ts`](../../tests/uiUxRegression.test.ts).

Fait quand :

- En-tête tiroir brick-lab : tablist Catalogue / Prefab + bouton repli existant.
- `drawerTab` persisté dans `br.brickLab.panels` avec `treeCollapsed` / `drawerCollapsed`.
- Bande repliée : titre = onglet actif ; clic rouvre.
- `prefabHost` (4e host brick-lab) ; `markBrickHosts` attend 4 ; portail depuis `BrickLabBuildPanel`.
- Conteneurs Catalogue + Prefab montés ; panneau inactif `hidden` (état scroll catalogue conservé).
- Invariants uiUx : tablist, `prefabHost`, persistance `drawerTab`.

## BRICK-PF6 — `BrickPrefabPanel` + fantôme ✅

Fichiers : `src/renderer/brickLab/BrickPrefabPanel.tsx` (nouveau), [`BrickLabBuildPanel.tsx`](../../src/renderer/brickLab/BrickLabBuildPanel.tsx), CSS atelier / brick, uiUx.

Fait quand :

- Chips « Tous » + 7 catégories (compteurs) + recherche.
- Cartes : titre, catégorie, nb briques, taille studs ; actions **Pinceau** / **Modifier**.
- État vide par catégorie documenté.
- Pinceau : `brushPrefabStem` + fantôme bbox (`assemblyBounds` / `previewCatalogPart`) ; rouge si collision ; clic → `placeEditorPrefab`.
- Modifier : `onLoadStem(stem)` avec confirmation si scène non vide.
- Toolbar : « pinceau prefab \<titre\> » ; rot assemblage hors MVP (message).

## BRICK-PF7 — Enregistrer comme prefab ✅

Fichiers : [`BrickLabBuildPanel.tsx`](../../src/renderer/brickLab/BrickLabBuildPanel.tsx) (dialogue save), [`editorIo.ts`](../../src/racer/levels/brickLab/editor/editorIo.ts), [`editorDraft.ts`](../../src/racer/levels/brickLab/editor/editorDraft.ts), [`editorState.ts`](../../src/racer/levels/brickLab/editor/editorState.ts), tests IO / draft.

Fait quand :

- `EditorState.prefab?` ; roundtrip `editorStateToManual` / `manualToEditorState` ; draft v2 conserve le champ.
- Dialogue Enregistrer : case « Prefab » + select catégorie (préremplis si déjà prefab).
- Après save réussi : refresh de l’index Prefab (relecture disque).
- Tests : roundtrip `prefab` ; validation écriture.

---

## Hors de ce sprint

- Miniatures auto / captures prefab.
- Rotation assemblage au pinceau.
- Prefabs non-brick (minifig LDraw runtime, véhicules host).
- DnD / rename d’étapes (hors HV).
- Coque joueur [BRICK-UI1](BRICK-UI1.md).
- Store `prefabs/*.prefab.json` séparé des manuels → [BRICK-PS](BRICK-PS.md).
- Dossier prefabs configurable → [BRICK-PP](BRICK-PP.md).

---

## Relation

| Livrable | Rôle |
| -------- | ---- |
| **ED** | Pose + IO éditeur (base) |
| **LT** | MCP `place_assembly` |
| **HV** | Sous-étapes + hiérarchie + volets |
| **PF** | Catalogue d’assemblages préfaits + onglets tiroir |
| **PS** | Store `prefabs/` dédié |
| **PP** | Chemin du store configurable |
| **PS** | Store `prefabs/` dédié (suite) |
