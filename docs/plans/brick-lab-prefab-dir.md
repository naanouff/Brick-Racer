# Plan : brick-lab — dossier prefabs configurable

Sprint : [BRICK-PP](../sprints/BRICK-PP.md).  
Suite de [brick-lab-prefab-store.md](brick-lab-prefab-store.md) (PS) · [brick-lab-prefabs.md](brick-lab-prefabs.md) (PF).  
Write store : [brickPrefabWrite.ts](../../src/main/brickPrefabWrite.ts).  
Prefs fenêtre (modèle) : [windowBounds.ts](../../src/main/windowBounds.ts).

Branche : `feature/brick-lab-kit-ergonomics` (suite PS / KE sur la branche active). PR cible : `develop`.

## Problème

Le store prefab PS écrit toujours sous le chemin **hardcodé** repo `src/racer/hub/brick/prefabs/`. Un auteur qui veut un dossier utilisateur (bibliothèque hors repo, partage, backup) ne peut pas le changer sans modifier le code.

## Décisions

| Choix | Décision |
| ----- | -------- |
| Périmètre | **Prefabs seulement** — `manuals/` reste fixe (repo) |
| Persistence | JSON Electron `userData/brick-lab-prefs.json` (même famille que `window-bounds.json`) — **pas** sessionStorage / labPrefs HUD |
| Défaut | Chemin repo actuel résolu en absolu ; `prefabDir: null` = défaut |
| UI | Petit panneau **Paramètres** dans le brick-lab : chemin (readonly) + **Parcourir** + **Réinitialiser** |
| Parcourir | `dialog.showOpenDialog({ properties: ['openDirectory'] })` côté main |
| Catalogue | Après changement de dossier → `refreshPrefabs()` (IPC list/read déjà fusionné) |
| Migration | **Pas** de copie auto des fichiers entre dossiers |

```mermaid
flowchart LR
  ui[Panneau Parametres brick-lab] -->|get set browse| preload[preload brickRacer]
  preload --> main[IPC main]
  main --> prefsJson["userData/brick-lab-prefs.json"]
  main --> prefabIO[brickPrefabWrite prefabsDir]
  prefabIO --> disk["dossier/*.prefab.json"]
  ui -->|onChange| refresh[refreshPrefabs]
```

## Incréments

Chaque ticket de code : `pnpm test` + `pnpm check`. Aucun commit sans demande. TDD : rouge → vert → refactor.

| Id | Contenu | Preuve |
| -- | ------- | ------ |
| **PP1** | Module `brickLabPrefs` : load/save, `defaultPrefabDir`, `resolvePrefabDir` | tests purs |
| **PP2** | `prefabsDir()` dynamique + IPC get / set / browse + preload / types | tests contrat IPC |
| **PP3** | UI Paramètres brick-lab (chemin + Parcourir + reset) + refresh catalogue | uiUx + playtest |
| **PP4** | Docs (ce plan / sprint / index) + uiUxRegression | docs + tests |

Ordre : **PP1 → PP2 → PP3 → PP4**.

## Fichiers cibles

| Fichier | Rôle |
| ------- | ---- |
| `src/main/brickLabPrefs.ts` (nouveau) | Persistence + résolution chemin |
| [brickPrefabWrite.ts](../../src/main/brickPrefabWrite.ts) | `prefabsDir()` lit l’override |
| [src/main/index.ts](../../src/main/index.ts) | Boot prefs + handlers IPC + dialog |
| [src/preload/index.ts](../../src/preload/index.ts) + `brickRacer.d.ts` | `getBrickLabPrefs` / `setBrickPrefabDir` / `browseBrickPrefabDir` |
| [BrickLabBuildPanel.tsx](../../src/renderer/brickLab/BrickLabBuildPanel.tsx) | Chip Paramètres + dialog |
| CSS atelier existant | Pas de nouvelle palette |

## Hors de ce plan

- Dossier manuels configurable.
- Écran `settings` produit ([BRICK-UI1](../sprints/BRICK-UI1.md)).
- Copie / sync entre ancien et nouveau dossier.
- Sous-dossiers catégorie sur disque.
- Refonte Dockview UIM.

## Relation

| Livrable | Rôle |
| -------- | ---- |
| **PS** | Store `prefabs/*.prefab.json` + IPC list/read/write |
| **PP** | Chemin du store configurable (prefs + UI brick-lab) |
| **PF** | Onglet Prefab / pose |
| **KE** | Assemblages set dans `manuals/` (hors PP) |
