# Sprint BRICK-PS — Store prefab (répertoire JSON)

**Statut : implémenté** (2026-12-12) — à reviewer / merger.  
Découpage de [docs/plans/brick-lab-prefab-store.md](../plans/brick-lab-prefab-store.md).  
Réfs : [brick-lab-prefabs.md](../plans/brick-lab-prefabs.md) · [BRICK-PF](BRICK-PF.md) · [brick-lab-kit-ergonomics.md](../plans/brick-lab-kit-ergonomics.md) · [BRICK-KE](BRICK-KE.md).

Objectif : séparer les **prefabs réutilisables** des **assemblages set / landmarks**. Prefabs → `prefabs/*.prefab.json` ; manuels → `manuals/*.manual.json` sans méta `prefab`. L’onglet Prefab ne liste plus le Townhouse 31105 ni les kits en cours.

Ordre : **PS1 → PS2 → PS3 → PS4 → PS5 → PS6**. Chaque ticket de code : `pnpm test` + `pnpm check`. Aucun commit sans demande. TDD (rouge → vert → refactor).

Branche : `feature/brick-lab-kit-ergonomics` (branche active, suite KE). PR cible : `develop`.

Prérequis : PF (onglet Prefab, méta, pose) ; KE (checkpoint / manuels set) ; IPC manuels existant.

---

## BRICK-PS1 — IPC prefab store ✅

Fichiers : [`brickPrefabWrite.ts`](../../src/main/brickPrefabWrite.ts), [`src/main/index.ts`](../../src/main/index.ts), [`src/preload/index.ts`](../../src/preload/index.ts), types preload, `tests/brickPrefabIo.test.ts`.

Fait quand :

- [x] Dossier cible : `src/racer/hub/brick/prefabs/` ; fichiers `*.prefab.json` ; stem `[a-z0-9-]+`.
- [x] `listBrickPrefabFiles` / `readBrickPrefabFile` / `writeBrickPrefabFile` (méta `prefab` obligatoire à l’écriture).
- [x] IPC + `window.brickRacer.listBrickPrefabs` / `readBrickPrefab` / `writeBrickPrefab`.
- [x] Tests : write+read roundtrip ; rejet stem / méta manquante.

## BRICK-PS2 — Registry + validation store ✅

Fichiers : [`prefabs/registry.ts`](../../src/racer/hub/brick/prefabs/registry.ts), [`manuals/registry.ts`](../../src/racer/hub/brick/manuals/registry.ts) (fallback stems), `electron.vite.config.ts`.

Fait quand :

- [x] Eager load `prefabs/*.prefab.json` ; `getBrickManual` résout aussi les stems prefab (shell / landmarks).
- [x] Write store refuse sans `prefab` ; manuels set sans méta.
- [x] Watch Vite ignore aussi `*.prefab.json`.

## BRICK-PS3 — Index + refresh UI ✅

Fichiers : [`prefabIndex.ts`](../../src/racer/hub/brick/manuals/prefabIndex.ts), [`BrickLabBuildPanel.tsx`](../../src/renderer/brickLab/BrickLabBuildPanel.tsx), tests index.

Fait quand :

- [x] `listPrefabs()` indexe **uniquement** le store prefab.
- [x] Refresh session via `listBrickPrefabs` / `readBrickPrefab`.
- [x] Tests : Townhouse absent de la liste prefab.

## BRICK-PS4 — Save bifurqué ✅

Fichiers : [`BrickLabBuildPanel.tsx`](../../src/renderer/brickLab/BrickLabBuildPanel.tsx).

Fait quand :

- [x] Case Prefab → `writeBrickPrefab` → `*.prefab.json`.
- [x] Structure / Checkpoint → `writeBrickManual` sans méta prefab.
- [x] Load / pinceau : `readBrickPrefab` puis fallback manuel.

## BRICK-PS5 — Migration contenu ✅

Fait quand :

- [x] Landmarks (`fountain`, `garage`, …) restent dans `manuals/` **sans** méta `prefab`.
- [x] Store `prefabs/` vide au départ (prefabs **créés par l’utilisateur** uniquement).
- [x] `31105-toy-store.manual.json` : sans méta `prefab`.
- [x] Bouton **Nouveau prefab** dans l’onglet Prefab.
- [x] Tests liste / registry.

## BRICK-PS6 — Docs + uiUx ✅

Fait quand :

- [x] Plan / sprint / index / renvois PF·KE.
- [x] uiUxRegression contrat IPC / chemins.
- [x] `pnpm test` + `pnpm check` verts sur la zone.

---

## Hors de ce sprint

- Miniatures auto.
- Sous-dossiers catégorie sur disque.
- Nouveau schéma d’assemblage.
- Dockview UIM.
- Dossier prefabs configurable → [BRICK-PP](BRICK-PP.md).

---

## Relation

| Livrable | Rôle |
| -------- | ---- |
| **PF** | Onglets + pose (stockage historique dans manuals) |
| **KE** | Kits / assemblages dans manuals + checkpoint |
| **PS** | Store `prefabs/` dédié |
| **PP** | Chemin du store configurable |
