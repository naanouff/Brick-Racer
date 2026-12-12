# Plan : brick-lab — ergonomie kit (étapes + checkpoint multi-assemblages)

Sprint : [BRICK-KE](../sprints/BRICK-KE.md).  
Suite de [brick-lab-hierarchy.md](brick-lab-hierarchy.md) (HV) · [brick-lab-prefabs.md](brick-lab-prefabs.md) (PF) · [brick-lab-editor.md](brick-lab-editor.md) (ED).  
Schéma : [manualSchema.ts](../../src/racer/hub/brick/manual/manualSchema.ts).  
Shell : [AtelierShell.tsx](../../src/renderer/atelier/AtelierShell.tsx) · [BrickHierarchyPanel.tsx](../../src/renderer/brickLab/BrickHierarchyPanel.tsx).

Branche prévue : `feature/brick-lab-kit-ergonomics` depuis `develop`. PR cible : `develop`.

## Problème

Transformer un PDF notice en assemblage 3D automatique est **hors scope**. On construit **à la main** dans brick-lab, mais la boucle n’imite pas un vrai set LEGO :

1. **Début d’étape** — chercher les pièces **référencées** sur la page notice.
2. **Fin d’étape** — sauvegarder l’état du **ou des** assemblages du set (certains sets ne sont pas une construction continue : plusieurs sous-assemblages en parallèle, puis jointure).

Aujourd’hui : pose + save d’un manuel unique + hiérarchie BOM **placée** (HV). Pas de BOM planifiée par étape, pas d’étape active choisie, pas de session multi-assemblages.

## Décisions

| Choix | Décision |
| ----- | -------- |
| « Backlog » | = **`partsList` de l’étape** (pièces référencées sur la page notice), distinct des ops déjà posées |
| Stock kit global | Hors scope (pas de BOM set − consommé) |
| Fin d’étape | **Checkpoint** : écrire sur disque **tous les assemblages chargés du set** (pas de création auto d’étape) |
| Multi-assemblages | Plusieurs `*.manual.json` sous un même **setId** (ex. `31105`), session set avec switch / nouvel assemblage |
| Création d’étapes | UI minimale : **nouvelle étape** + **sélection d’étape active** (pour y attacher la BOM et y poser) |
| Format fichier | Champ optionnel sur `ManualStep` seulement ; assemblages = manuels normaux (compat prefab PF) |

```mermaid
flowchart TB
  notice["Notice PDF externe"] --> stepBom["Etape.partsList referentiee"]
  stepBom --> catalog["Catalogue filtre / brush"]
  catalog --> place["Pose dans etape active"]
  place --> assemblyA["Assemblage A .manual.json"]
  place --> assemblyB["Assemblage B .manual.json"]
  checkpoint["Fin etape / Checkpoint"] --> assemblyA
  checkpoint --> assemblyB
```

## Modèle de données

**Étape — pièces référencées** dans [`manualSchema.ts`](../../src/racer/hub/brick/manual/manualSchema.ts) :

```ts
// ManualStep enrichi
{
  title: string;
  partsList?: ManualPartsListEntry[]; // planifié / notice
  ops: ManualOp[];
  substeps?: ManualStep[];
}
```

- Roundtrip IO : [`editorIo.ts`](../../src/racer/levels/brickLab/editor/editorIo.ts) / draft [`editorDraft.ts`](../../src/racer/levels/brickLab/editor/editorDraft.ts).
- `EditorStepNode` gagne `partsList` ; **`activeStepId`** dans `EditorState` (remplace « toujours la dernière étape » de `ensureActiveStepId`).

**Set session** (module pur, ex. `setSession.ts`) :

- `setId`, liste d’assemblages `{ stem, title, dirty, state? }`
- Naming stems : `<setId>-<slug>` (ex. `31105-toy-store`, `31105-awning`)
- Checkpoint = `save` de chaque assemblage dirty du set (réutilise `writeBrickManual` / flux actuel)

## UX cible (Atelier brick-lab)

1. **Hiérarchie** — clic étape → **étape active** (badge) ; chips BOM **référencée** + indicateur posé / restant ; action **Nouvelle étape**.
2. **Plateau / pièces de l’étape** — ajouter depuis le catalogue, ajuster qty, clic → brush.
3. **Catalogue** — mode « pièces de l’étape » : filtre ou badge sur les ids de `partsList` active.
4. **Assemblages du set** — liste des stems ; switch sans perdre les dirty en mémoire ; **Nouvel assemblage** ; **Checkpoint / Fin d’étape**.
5. **Menu Fichier** — Checkpoint set en plus de Sauvegarder (manuel courant seul).

## Incréments

Chaque ticket de code : `pnpm test` + `pnpm check`. Aucun commit sans demande. TDD : rouge → vert → refactor.

| Id | Contenu | Preuve |
| -- | ------- | ------ |
| **KE1** | `ManualStep.partsList` + validation + IO / draft roundtrip | tests schema + editor Io |
| **KE2** | `activeStepId` + pose dans l’étape active + nouvelle étape (domaine) | tests `editorState` |
| **KE3** | Helpers posé vs référencé (qty restante part×couleur sur l’étape) | tests purs |
| **KE4** | `setSession` : multi-stems, dirty, checkpoint all | tests purs |
| **KE5** | UI hiérarchie : active step, BOM référencée, nouvelle étape | uiUx / smoke source |
| **KE6** | Plateau étape ↔ catalogue (add / brush / filtre) | test contrat UI |
| **KE7** | UI set : switch / nouvel assemblage / Checkpoint | uiUxRegression |
| **KE8** | MCP : `get_assembly` expose `partsList` ; cmd checkpoint set | `mcpCommands` tests |

Ordre : **KE1 → KE2 → KE3** (contrat données) puis **KE5 → KE6** (boucle début d’étape) puis **KE4 + KE7** (checkpoint multi-assemblages) ; **KE8** en dernier.

## Fichiers cibles

| Fichier | Rôle |
| ------- | ---- |
| [manualSchema.ts](../../src/racer/hub/brick/manual/manualSchema.ts) | `partsList?` sur `ManualStep` |
| [editorState.ts](../../src/racer/levels/brickLab/editor/editorState.ts) | `activeStepId`, `partsList` sur nœuds, nouvelle étape |
| [editorIo.ts](../../src/racer/levels/brickLab/editor/editorIo.ts) / [editorDraft.ts](../../src/racer/levels/brickLab/editor/editorDraft.ts) | Roundtrip |
| `stepPartsList.ts` / `setSession.ts` (nouveaux) | Restant étape ; session multi-assemblages |
| [BrickHierarchyPanel.tsx](../../src/renderer/brickLab/BrickHierarchyPanel.tsx) | Étape active + BOM référencée |
| [CatalogBrowserPanel.tsx](../../src/renderer/catalog/CatalogBrowserPanel.tsx) | Filtre / add plateau |
| [BrickLabBuildPanel.tsx](../../src/renderer/brickLab/BrickLabBuildPanel.tsx) / [BrickLabMenuBar.tsx](../../src/renderer/brickLab/BrickLabMenuBar.tsx) | Set session + Checkpoint |
| [mcpCommands.ts](../../src/racer/levels/brickLab/editor/mcpCommands.ts) | Exposition MCP |
| [docs/mocup/atelier.html](../mocup/atelier.html) | Canon visuel si layout change |
| `tests/brickLabKit*.test.ts` | Contrats KE |

## Hors de ce plan

- Import auto des pièces depuis le PDF / OCR notice ([brick-lab-notice-reader.md](brick-lab-notice-reader.md)).
- Inventaire kit global Rebrickable consommé ([catalog-full-coverage.md](catalog-full-coverage.md) reste promote, pas stock de pose).
- Rename / DnD riche des étapes (restait hors HV).
- Fusion 3D automatique de deux assemblages (jointure = pose manuelle / prefab).
- Rewrite Dockview UIM ([ui-editor-ui.md](ui-editor-ui.md)).

## Relation

| Livrable | Rôle |
| -------- | ---- |
| **HV** | Volets + arbre étapes / BOM placée |
| **PF** | Prefabs = assemblages réutilisables (onglets) |
| **PS** | Store `prefabs/*.prefab.json` séparé des manuels set |
| **KE** | BOM référencée par étape + checkpoint multi-assemblages set |
| **CF** | Promote BOM set → catalogue (orthogonal) |
| **NE / BA** | Lecture notice / agent — hors boucle manuelle KE |
