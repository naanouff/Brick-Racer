# Sprint BRICK-KE — Ergonomie kit brick-lab

**Statut : implémenté** (2026-12-12) — à reviewer / merger.  
Découpage de [docs/plans/brick-lab-kit-ergonomics.md](../plans/brick-lab-kit-ergonomics.md).  
Réfs : [brick-lab-hierarchy.md](../plans/brick-lab-hierarchy.md) · [BRICK-HV](BRICK-HV.md) · [brick-lab-prefabs.md](../plans/brick-lab-prefabs.md) · [BRICK-PF](BRICK-PF.md) · [brick-lab-editor.md](../plans/brick-lab-editor.md) · [BRICK-ED](BRICK-ED.md).

Objectif : boucle de construction **à la main** proche d’un vrai set LEGO — pièces **référencées par étape** du manuel, puis **checkpoint** qui sauvegarde le ou les **assemblages** du set (construction non continue).

Ordre : **KE1 → KE2 → KE3 → KE5 → KE6 → KE4 → KE7 → KE8**. Chaque ticket de code : `pnpm test` + `pnpm check`. Aucun commit sans demande. TDD (rouge → vert → refactor).

Branche : `feature/brick-lab-kit-ergonomics` depuis `develop`. PR cible : `develop`.

Prérequis : HV (hiérarchie + `stepId`) ; PF (prefabs / manuels multi-stem) ; save manuel (`writeBrickManual`). Soft : notice `docs/notices/6311145.pdf` + manuel `31105-*` pour playtest.

---

## BRICK-KE1 — `ManualStep.partsList` + IO ✅

Fichiers : [`manualSchema.ts`](../../src/racer/hub/brick/manual/manualSchema.ts), [`editorIo.ts`](../../src/racer/levels/brickLab/editor/editorIo.ts), [`editorDraft.ts`](../../src/racer/levels/brickLab/editor/editorDraft.ts), tests schema / editor Io.

Fait quand :

- [x] `ManualStep` accepte `partsList?: ManualPartsListEntry[]` (même forme que le `partsList` global du manuel).
- [x] `validateManual` valide récursivement les entrées (part / color / qty) ; absence = OK.
- [x] `manualToEditorState` / `editorStateToManual` / draft v3 roundtrip conservent `partsList` par étape (et sous-étape si présent).
- [x] Manuels sans `partsList` d’étape restent inchangés.
- [x] Tests : roundtrip avec BOM référencée ; rejet qty invalide.

## BRICK-KE2 — Étape active + nouvelle étape (domaine) ✅

Fichiers : [`editorState.ts`](../../src/racer/levels/brickLab/editor/editorState.ts), tests editor.

Fait quand :

- [x] `EditorState.activeStepId` ; `EditorStepNode.partsList?`.
- [x] Pose / `ensureActiveStepId` écrivent dans l’**étape active** (plus seulement « dernière top-level »).
- [x] Helpers : `setActiveStepId`, `addEditorStep` (nouvelle étape top-level, devient active).
- [x] Prefab place reste sous l’étape active (comportement PF inchangé conceptuellement).
- [x] Tests : pose → `stepId` = active ; nouvelle étape isole les poses suivantes.

## BRICK-KE3 — Posé vs référencé ✅

Fichiers : [`stepPartsList.ts`](../../src/racer/levels/brickLab/editor/stepPartsList.ts), tests purs.

Fait quand :

- [x] Agrégat placé par étape (`part` × `color` → qty) à partir des `ops` au `stepId`.
- [x] `remainingForStep(step, ops)` = qty référencée − qty placée (floor 0).
- [x] Tests : restant, zéro, surplus.

## BRICK-KE4 — `setSession` multi-assemblages ✅

Fichiers : [`setSession.ts`](../../src/racer/levels/brickLab/editor/setSession.ts), tests purs.

Fait quand :

- [x] Modèle : `setId`, assemblages `{ stem, title, dirty, state? }`.
- [x] Naming stems `<setId>-<slug>` ; `addAssemblyToSet` / `switchAssembly` / `markAssemblyDirty` / `listDirtyStems`.
- [x] `checkpointSet(session, writeFn)` → écrit tous les dirty, clear dirty, retourne stems sauvés.
- [x] Pas d’IO disque dans le module pur (injection `writeFn`).
- [x] Tests : multi-stem, switch conserve dirty, checkpoint vide la file dirty.

## BRICK-KE5 — UI hiérarchie : active + BOM référencée ✅

Fichiers : [`BrickHierarchyPanel.tsx`](../../src/renderer/brickLab/BrickHierarchyPanel.tsx), [`BrickLabBuildPanel.tsx`](../../src/renderer/brickLab/BrickLabBuildPanel.tsx), uiUx / tests dédiés.

Fait quand :

- [x] Clic nœud étape → `setActiveStepId` + badge « active ».
- [x] Affichage chips BOM **référencée** + indicateur restant (KE3).
- [x] Action **Nouvelle étape** branchée sur le domaine KE2.
- [x] Invariants source / uiUx.

## BRICK-KE6 — Plateau étape ↔ catalogue ✅

Fichiers : hiérarchie / panneau plateau, [`CatalogBrowserPanel.tsx`](../../src/renderer/catalog/CatalogBrowserPanel.tsx), BuildPanel.

Fait quand :

- [x] Ajouter part×couleur à `partsList` de l’étape active depuis le catalogue (`+ Étape`).
- [x] Clic ligne plateau → brush (`partId` / `colorId`).
- [x] Mode filtre / badge « pièces de l’étape » sur le catalogue.
- [x] Tests contrat UI / source.

## BRICK-KE7 — UI set + Checkpoint ✅

Fichiers : [`BrickLabMenuBar.tsx`](../../src/renderer/brickLab/BrickLabMenuBar.tsx), [`BrickLabBuildPanel.tsx`](../../src/renderer/brickLab/BrickLabBuildPanel.tsx), shell.

Fait quand :

- [x] Liste / switch des assemblages du set ; **Nouvel assemblage** (stem sous `setId`) sans écraser les dirty en mémoire.
- [x] **Checkpoint / Fin d’étape** : sauvegarde tous les dirty du set + feedback (stems écrits).
- [x] Menu Fichier : Checkpoint set **en plus** de Sauvegarder (courant seul).
- [x] uiUxRegression.

## BRICK-KE8 — MCP ✅

Fichiers : [`mcpCommands.ts`](../../src/racer/levels/brickLab/editor/mcpCommands.ts), tests MCP.

Fait quand :

- [x] `get_assembly` expose `partsList` sur les nœuds `steps` (rétrocompatible).
- [x] Checkpoint multi-stem via UI set session + `save` MCP existant par stem.
- [x] Tests `mcpCommands` / kit ergonomics.

---

## Hors de ce sprint

- Import auto PDF / OCR notice → [BRICK-NE](BRICK-NE.md) / [brick-lab-notice-reader.md](../plans/brick-lab-notice-reader.md).
- Inventaire kit global consommé → hors KE ; promote set = [BRICK-CF](BRICK-CF.md).
- Rename / DnD riche des étapes.
- Fusion 3D auto de deux assemblages.
- Dockview UIM ([BRICK-UIM3](BRICK-UIM3.md) / lot 2 editor-ui).

---

## Relation

| Livrable | Rôle |
| -------- | ---- |
| **HV** | Volets + arbre / BOM placée |
| **PF** | Prefabs = assemblages réutilisables (onglets) |
| **PS** | Store `prefabs/` séparé des manuels set |
| **PP** | Chemin du store prefab configurable |
| **KE** | BOM référencée par étape + checkpoint multi-assemblages |
| **CF** | Promote BOM set → catalogue (orthogonal) |
