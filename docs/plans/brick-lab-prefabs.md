# Plan : brick-lab — onglets Catalogue / Prefab

Sprint : [BRICK-PF](../sprints/BRICK-PF.md).  
Suite de [brick-lab-hierarchy.md](brick-lab-hierarchy.md) (HV) · [brick-lab-editor.md](brick-lab-editor.md) (ED) · [brick-lab-tools.md](brick-lab-tools.md) (LT).  
Schéma : [manualSchema.ts](../../src/racer/hub/brick/manual/manualSchema.ts).  
Shell : [AtelierShell.tsx](../../src/renderer/atelier/AtelierShell.tsx).  
Registry : [registry.ts](../../src/racer/hub/brick/manuals/registry.ts).

Branche : `feature/brick-lab-hierarchy` (suite de HV, même branche). PR cible : `develop`.

## Problème

Le volet droit de brick-lab n’expose que le **catalogue de pièces**. Pour réutiliser des constructions déjà faites (plante, maison, bâtiment, minifig, véhicule…), il faut un **catalogue de prefabs** : assemblages préfaits, posables au pinceau ou ouvrables pour édition, sans nouveau format de fichier.

## Décisions

| Choix | Décision |
| ----- | -------- |
| Source | Un prefab = un `BrickManual` normal avec métadonnée optionnelle `prefab: { category, tags? }` |
| Origine | Construit depuis un manuel existant **ou** en mode libre, puis enregistré comme prefab |
| Stockage | **Historique PF** : même dossier `manuals/*.manual.json` + méta `prefab`. **Suite** : store dédié [`prefabs/*.prefab.json`](brick-lab-prefab-store.md) · [BRICK-PS](../sprints/BRICK-PS.md) |
| Catégories | `plante` · `maison` · `batiment` · `minifigure` · `vehicule` · `decor` · `autre` |
| Actions UI | **Pinceau** (fantôme + clic = pose) et **Modifier** (charge le stem, remplace la scène) |
| Pose | Insère une **sous-étape** nommée `Prefab · <titre>` sous l’étape active ; un seul undo |
| Fantôme MVP | Boîte englobante (`assemblyBounds`) ; rotation assemblage hors MVP (rot 0) |
| Onglets | Tiroir droit : tablist **Catalogue** / **Prefab** ; `drawerTab` dans `br.brickLab.panels` |

```mermaid
flowchart LR
  ManualJson["manuals/*.manual.json avec prefab"] --> PrefabIndex["prefabIndex.listPrefabs"]
  FreeEditor["Editeur mode libre"] -->|"Enregistrer comme prefab"| ManualJson
  PrefabIndex --> PrefabTab["Onglet Prefab"]
  PrefabTab -->|Pinceau| PrefabBrush["Fantome + clic"]
  PrefabTab -->|Modifier| LoadStem["onLoadStem stem"]
  PrefabBrush --> Hierarchy["Sous-etape dans la hierarchie"]
```

## Incréments

Chaque ticket de code : `pnpm test` + `pnpm check`. Aucun commit sans demande. TDD : rouge → vert → refactor.

| Id | Contenu | Preuve |
| -- | ------- | ------ |
| **PF1** | `BrickManual.prefab` + validation + étiquetage manuels existants | Tests catégorie OK / rejetée |
| **PF2** | `prefabIndex` (`listPrefabs`, group/filter, `assemblyBounds`) | Tests index + bounds |
| **PF3** | `placeEditorPrefab` (sous-étape, undo, collisions) ; `place_assembly` réutilise | Tests pose + BOM hiérarchie |
| **PF4** | Maquette `atelier.html` onglets Catalogue / Prefab | Checklist visuelle |
| **PF5** | Shell : tablist + `drawerTab` + portail `prefabHost` | uiUxRegression |
| **PF6** | `BrickPrefabPanel` + fantôme bbox + branchement pinceau / modifier | UI + pose souris |
| **PF7** | Dialogue save « Prefab + catégorie » ; roundtrip IO / draft ; refresh index | Tests IO + save |

## Fichiers cibles

| Fichier | Rôle |
| ------- | ---- |
| [manualSchema.ts](../../src/racer/hub/brick/manual/manualSchema.ts) | `PREFAB_CATEGORIES`, `prefab?` sur `BrickManual` |
| `manuals/*.manual.json` | Étiquetage initial (cypress → plante, garage/mairie → batiment, fountain/pad/gate → decor…) |
| `manuals/prefabIndex.ts` (nouveau) | Index pur + bounds |
| [editorState.ts](../../src/racer/levels/brickLab/editor/editorState.ts) | `brushPrefabStem`, `prefab?`, `placeEditorPrefab` |
| [editorIo.ts](../../src/racer/levels/brickLab/editor/editorIo.ts) / [editorDraft.ts](../../src/racer/levels/brickLab/editor/editorDraft.ts) | Roundtrip `prefab` |
| [mcpCommands.ts](../../src/racer/levels/brickLab/editor/mcpCommands.ts) | `place_assembly` via `placeEditorPrefab` |
| [AtelierShell.tsx](../../src/renderer/atelier/AtelierShell.tsx) / [atelier.css](../../src/renderer/atelier/atelier.css) | Tablist tiroir |
| `BrickPrefabPanel.tsx` (nouveau) | UI onglet Prefab |
| [BrickLabBuildPanel.tsx](../../src/renderer/brickLab/BrickLabBuildPanel.tsx) / [main.tsx](../../src/renderer/main.tsx) | Portail `prefabHost`, ghost, save dialog |
| [docs/mocup/atelier.html](../mocup/atelier.html) | Canon visuel onglets |

## Suite : store dédié

Séparation `manuals/` (sets / landmarks) vs `prefabs/` (modules réutilisables) : [brick-lab-prefab-store.md](brick-lab-prefab-store.md) · [BRICK-PS](../sprints/BRICK-PS.md).  
Dossier prefabs configurable : [brick-lab-prefab-dir.md](brick-lab-prefab-dir.md) · [BRICK-PP](../sprints/BRICK-PP.md).

## Hors de ce plan

- Miniatures auto des prefabs (overlay / capture) — affichage titre + méta seulement au MVP.
- Rotation du prefab au pinceau.
- Prefabs hors manuels bricks (minifig LDraw/GPROC, véhicules host) : seulement des assemblages brique tagués `minifigure` / `vehicule`.
- DnD / édition d’étapes dans l’arbre (reste hors HV).
- Coque joueur [BRICK-UI1](../sprints/BRICK-UI1.md).
- Dossier `prefabs/` dédié → **PS**.
