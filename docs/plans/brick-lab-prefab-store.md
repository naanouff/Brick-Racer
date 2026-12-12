# Plan : brick-lab — store prefab (répertoire JSON dédié)

Sprint : [BRICK-PS](../sprints/BRICK-PS.md).  
Suite de [brick-lab-prefabs.md](brick-lab-prefabs.md) (PF) · [brick-lab-kit-ergonomics.md](brick-lab-kit-ergonomics.md) (KE).  
Schéma : [manualSchema.ts](../../src/racer/hub/brick/manual/manualSchema.ts).  
Write manuels : [brickManualWrite.ts](../../src/main/brickManualWrite.ts).  
Index : [prefabIndex.ts](../../src/racer/hub/brick/manuals/prefabIndex.ts).

Branche : `feature/brick-lab-kit-ergonomics` (suite KE sur la branche active). PR cible : `develop`.

## Problème

Un prefab PF = un `BrickManual` dans [`manuals/*.manual.json`](../../src/racer/hub/brick/manuals/) avec `prefab: { category }`. L’onglet Prefab scanne donc aussi les **assemblages de set** (ex. `31105-toy-store`, 444 pièces) — pollution du catalogue Prefab.

## Décisions

| Choix | Décision |
| ----- | -------- |
| Dossier | [`src/racer/hub/brick/prefabs/`](../../src/racer/hub/brick/prefabs/) |
| Fichiers | `*.prefab.json` (même schéma `BrickManual`, **`prefab` obligatoire**) |
| Manuels set / landmarks | restent dans `manuals/*.manual.json` **sans** méta `prefab` |
| Format | Pas de nouveau schéma — réutilise validation + `steps` / ops |
| Index UI | Ne lit **que** le store prefab (plus de filtre opportuniste sur `manuals/`) |
| Save « Prefab » | écrit dans `prefabs/` ; Save structure / Checkpoint KE → `manuals/` |

```mermaid
flowchart LR
  edit["Brick-lab editeur"] -->|"Sauvegarder / Checkpoint"| manuals["manuals/*.manual.json"]
  edit -->|"Enregistrer comme prefab"| prefabs["prefabs/*.prefab.json"]
  prefabs --> index["prefabIndex / listBrickPrefabs"]
  index --> tab["Onglet Prefab"]
  tab -->|Pinceau| place["placeEditorPrefab"]
  tab -->|Modifier| loadPrefab["charge stem prefab"]
```

## Migration contenu

**Vers `prefabs/`** (garder catégorie) : `10359-cypress`, `fountain`, `pad`, `gate`, `garage`, `vinyle`, `mairie`, `tower`.

**Rester dans `manuals/`, retirer `prefab`** : `31105-toy-store` (assemblage kit KE).

Stems inchangés pour ne pas casser `place_assembly` / favoris locaux.

## Incréments

Chaque ticket de code : `pnpm test` + `pnpm check`. Aucun commit sans demande. TDD : rouge → vert → refactor.

| Id | Contenu | Preuve |
| -- | ------- | ------ |
| **PS1** | IPC `listBrickPrefabs` / `readBrickPrefab` / `writeBrickPrefab` (dossier `prefabs/`, stem `[a-z0-9-]+`) | tests main / contrat preload |
| **PS2** | Registry / glob Vite `prefabs/*.prefab.json` + `validateManual` exige `prefab` si fichier store | tests schema / registry |
| **PS3** | `prefabIndex` indexe le store ; BuildPanel refresh via IPC prefab | tests index |
| **PS4** | Dialogue save : case Prefab → write prefab store ; structure seule → manuals sans méta | tests IO + UI contrat |
| **PS5** | Migration fichiers + strip `prefab` sur 31105 ; onglet Prefab sans Townhouse | checklist + test liste |
| **PS6** | Docs (ce plan / sprint) + uiUxRegression (chemins / IPC / copy) | docs + tests |

Ordre : **PS1 → PS2 → PS3** (fondation) puis **PS4 → PS5** (save + migration) ; **PS6** en clôture.

## Fichiers cibles

| Fichier | Rôle |
| ------- | ---- |
| `src/racer/hub/brick/prefabs/*.prefab.json` | Store dédié |
| `src/main/brickPrefabWrite.ts` (nouveau) | Miroir de `brickManualWrite` pour `prefabs/` |
| [src/main/index.ts](../../src/main/index.ts) / [preload](../../src/preload/index.ts) | IPC list/read/write prefab |
| [prefabIndex.ts](../../src/racer/hub/brick/manuals/prefabIndex.ts) | Index depuis le store |
| [BrickLabBuildPanel.tsx](../../src/renderer/brickLab/BrickLabBuildPanel.tsx) | Save / refresh / load prefab |
| [BrickPrefabPanel.tsx](../../src/renderer/brickLab/BrickPrefabPanel.tsx) | Onglet (inchangé conceptuellement) |
| MCP `place_assembly` | Résout d’abord prefab store, puis manuals (compat) |

## Hors de ce plan

- Miniatures auto (reste hors PF).
- Sous-dossiers par catégorie sur disque (filtre UI suffit).
- Changer le schéma `BrickManual` / catégories.
- Refonte Dockview UIM.
- Dossier prefabs configurable (prefs + Parcourir) → [brick-lab-prefab-dir.md](brick-lab-prefab-dir.md) · [BRICK-PP](../sprints/BRICK-PP.md).

## Relation

| Livrable | Rôle |
| -------- | ---- |
| **PF** | Onglets + pose prefab (méta dans manuals — historique) |
| **KE** | Assemblages set dans `manuals/` + checkpoint |
| **PS** | Store `prefabs/` séparé ; Prefab UI sans pollution kit |
| **PP** | Chemin du store configurable |
