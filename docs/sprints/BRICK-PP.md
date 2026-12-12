# Sprint BRICK-PP — Préférences dossier prefabs

**Statut : implémenté** (2026-12-12) — à reviewer / merger.  
Découpage de [docs/plans/brick-lab-prefab-dir.md](../plans/brick-lab-prefab-dir.md).  
Réfs : [brick-lab-prefab-store.md](../plans/brick-lab-prefab-store.md) · [BRICK-PS](BRICK-PS.md) · [brick-lab-prefabs.md](../plans/brick-lab-prefabs.md) · [BRICK-PF](BRICK-PF.md).

Objectif : permettre de **choisir le dossier de stockage** des prefabs (`*.prefab.json`) depuis un panneau **Paramètres** dans le brick-lab (chemin + Parcourir + réinit), avec persistence `userData`. Les manuels restent sur le chemin repo fixe.

Ordre : **PP1 → PP2 → PP3 → PP4**. Chaque ticket de code : `pnpm test` + `pnpm check`. Aucun commit sans demande. TDD (rouge → vert → refactor).

Branche : `feature/brick-lab-kit-ergonomics` depuis `develop` (suite PS / KE). PR cible : `develop`.

Prérequis : PS (IPC prefab store + refresh UI) ; panneau Construire brick-lab.

---

## BRICK-PP1 — Persistence prefs (domaine) ✅

Fichiers : [`src/main/brickLabPrefs.ts`](../../src/main/brickLabPrefs.ts), `tests/brickLabPrefs.test.ts`.

Fait quand :

- [x] `defaultPrefabDir()` = résolution absolue actuelle du store repo (`…/hub/brick/prefabs`).
- [x] `loadBrickLabPrefs` / `saveBrickLabPrefs` sur un fichier JSON `{ prefabDir: string | null }`.
- [x] `resolvePrefabDir(prefs)` : override absolu valide sinon défaut ; `null` / absent = défaut.
- [x] Tests purs : défaut, override, chemin invalide → défaut, reset.

## BRICK-PP2 — `prefabsDir` dynamique + IPC ✅

Fichiers : [`brickPrefabWrite.ts`](../../src/main/brickPrefabWrite.ts), [`src/main/index.ts`](../../src/main/index.ts), [`src/preload/index.ts`](../../src/preload/index.ts), types preload, tests contrat IPC.

Fait quand :

- [x] Boot : charge `userData/brick-lab-prefs.json` et applique l’override à l’IO prefab.
- [x] `list` / `read` / `write` prefab utilisent le dir résolu (mkdir à l’écriture si besoin).
- [x] IPC : `brick-lab-prefs-get` → `{ prefabDir, defaultPrefabDir, isCustom }`.
- [x] IPC : `brick-lab-prefs-set-prefab-dir` (absolu ou `null` = reset) + save.
- [x] IPC : `brick-lab-prefs-browse-prefab-dir` → `showOpenDialog` dossier, puis set.
- [x] Preload : `getBrickLabPrefs` / `setBrickPrefabDir` / `browseBrickPrefabDir`.
- [x] Tests : contrat canaux / signatures ; IO respecte un dir injecté (temp).

## BRICK-PP3 — UI Paramètres brick-lab ✅

Fichiers : [`BrickLabBuildPanel.tsx`](../../src/renderer/brickLab/BrickLabBuildPanel.tsx), CSS atelier existant, uiUx.

Fait quand :

- [x] Chip / bouton **Paramètres** dans la toolbar brick-lab.
- [x] Dialog : label « Dossier prefabs », chemin readonly, **Parcourir**, **Réinitialiser**.
- [x] Après set / browse / reset → `refreshPrefabs()` pour recharger le catalogue.
- [x] Styles : `br-atelier-*` / dialog existant — pas de nouvelle palette.
- [x] Invariants uiUx (labels / aria / présence chip).

## BRICK-PP4 — Docs + clôture ✅

Fait quand :

- [x] Plan / sprint / index / renvois PS·PF à jour.
- [x] `pnpm test` + `pnpm check` verts sur la zone.
- [ ] Playtest : défaut repo → Parcourir dossier custom → Nouveau prefab y apparaît ; Réinitialiser revient au défaut.

---

## Hors de ce sprint

- Dossier `manuals/` configurable.
- Écran paramètres produit joueur → [BRICK-UI1](BRICK-UI1.md).
- Copie / sync automatique entre dossiers.
- Sous-dossiers catégorie sur disque.
- Dockview UIM → [BRICK-UIM3](BRICK-UIM3.md).

---

## Relation

| Livrable | Rôle |
| -------- | ---- |
| **PS** | Store `prefabs/` + IPC list/read/write |
| **PP** | Chemin du store configurable (prefs + UI) |
| **PF** | Onglet Prefab / pose |
| **KE** | Kits / assemblages dans `manuals/` (hors PP) |
