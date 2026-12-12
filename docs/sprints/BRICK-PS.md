# Sprint BRICK-PS — Store prefab (répertoire JSON)

Découpage de [docs/plans/brick-lab-prefab-store.md](../plans/brick-lab-prefab-store.md).  
Réfs : [brick-lab-prefabs.md](../plans/brick-lab-prefabs.md) · [BRICK-PF](BRICK-PF.md) · [brick-lab-kit-ergonomics.md](../plans/brick-lab-kit-ergonomics.md) · [BRICK-KE](BRICK-KE.md).

Objectif : séparer les **prefabs réutilisables** des **assemblages set / landmarks**. Prefabs → `prefabs/*.prefab.json` ; manuels → `manuals/*.manual.json` sans méta `prefab`. L’onglet Prefab ne liste plus le Townhouse 31105 ni les kits en cours.

Ordre : **PS1 → PS2 → PS3 → PS4 → PS5 → PS6**. Chaque ticket de code : `pnpm test` + `pnpm check`. Aucun commit sans demande. TDD (rouge → vert → refactor).

Branche : `feature/brick-lab-kit-ergonomics` (branche active, suite KE). PR cible : `develop`.

Prérequis : PF (onglet Prefab, méta, pose) ; KE (checkpoint / manuels set) ; IPC manuels existant.

---

## BRICK-PS1 — IPC prefab store

Fichiers : `src/main/brickPrefabWrite.ts` (nouveau), [`src/main/index.ts`](../../src/main/index.ts), [`src/preload/index.ts`](../../src/preload/index.ts), types preload, tests contrat.

Fait quand :

- Dossier cible : `src/racer/hub/brick/prefabs/` ; fichiers `*.prefab.json` ; stem `[a-z0-9-]+`.
- `listBrickPrefabFiles` / `readBrickPrefabFile` / `writeBrickPrefabFile` (miroir de [`brickManualWrite.ts`](../../src/main/brickManualWrite.ts)).
- IPC + `window.brickRacer.listBrickPrefabs` / `readBrickPrefab` / `writeBrickPrefab`.
- Tests : list vide / write+read roundtrip ; rejet stem invalide.

## BRICK-PS2 — Registry + validation store

Fichiers : registry / glob Vite (config electron.vite si besoin), [`manualSchema.ts`](../../src/racer/hub/brick/manual/manualSchema.ts) si helper « store exige prefab », tests.

Fait quand :

- Eager load (ou équivalent) des `prefabs/*.prefab.json` pour runtime / labels.
- Un fichier du store **doit** avoir `prefab.category` valide (sinon rejet à la lecture / validation store).
- Manuels dans `manuals/` : `prefab` optionnel mais **désencouragé** (PS5 retire les tags restants).
- Tests registry / validation.

## BRICK-PS3 — Index + refresh UI

Fichiers : [`prefabIndex.ts`](../../src/racer/hub/brick/manuals/prefabIndex.ts), [`BrickLabBuildPanel.tsx`](../../src/renderer/brickLab/BrickLabBuildPanel.tsx), tests index.

Fait quand :

- `listPrefabs()` / refresh session ne scannent **plus** `listBrickManuals` pour l’onglet Prefab ; source = store prefab (registry + IPC).
- `listPrefabsFromManuals` reste utilitaire pur ou devient `listPrefabsFromStore`.
- Après save prefab / ouverture onglet : relecture via IPC prefab.
- Tests : index sans entrée issue de `manuals/` seuls.

## BRICK-PS4 — Save bifurqué

Fichiers : [`BrickLabBuildPanel.tsx`](../../src/renderer/brickLab/BrickLabBuildPanel.tsx) (dialogue save), éventuellement menubar.

Fait quand :

- Case « Prefab + catégorie » → `writeBrickPrefab` + méta `prefab` ; **pas** d’écriture dans `manuals/`.
- Sauvegarder la structure (sans prefab) / Checkpoint KE → `writeBrickManual` **sans** méta `prefab`.
- Modifier depuis l’onglet Prefab charge via `readBrickPrefab`.
- Tests contrat source / IO.

## BRICK-PS5 — Migration contenu

Fichiers : déplacer / renommer sous `prefabs/` ; strip sur manuals.

Fait quand :

- Déplacés en `*.prefab.json` (catégorie conservée) : `10359-cypress`, `fountain`, `pad`, `gate`, `garage`, `vinyle`, `mairie`, `tower`.
- `31105-toy-store.manual.json` : **retrait** du bloc `prefab` ; reste dans `manuals/`.
- Anciens `*.manual.json` des modules migrés retirés de `manuals/` (ou plus tagués — pas de doublon stem).
- Onglet Prefab : Townhouse absent ; modules présents.
- Test liste / smoke.

## BRICK-PS6 — Docs + uiUx

Fichiers : ce sprint / plan déjà consignés ; [brick-lab-prefabs.md](../plans/brick-lab-prefabs.md) amendé ; [`tests/uiUxRegression.test.ts`](../../tests/uiUxRegression.test.ts).

Fait quand :

- Plan PF pointe vers PS pour le stockage.
- uiUx / contrat : IPC prefab, chemins `prefabs/`, copy save.
- `pnpm test` + `pnpm check` verts sur la zone.

---

## Hors de ce sprint

- Miniatures auto.
- Sous-dossiers catégorie sur disque.
- Nouveau schéma d’assemblage.
- Dockview UIM.

---

## Relation

| Livrable | Rôle |
| -------- | ---- |
| **PF** | Onglets + pose (stockage historique dans manuals) |
| **KE** | Kits / assemblages dans manuals + checkpoint |
| **PS** | Store `prefabs/` dédié |
