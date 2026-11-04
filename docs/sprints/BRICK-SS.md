# Sprint BRICK-SS — Pose sur un mur à tenons

Découpage de [docs/plans/brick-lab-side-studs.md](../plans/brick-lab-side-studs.md).
Réfs : [brick-lab-stud-grid.md](../plans/brick-lab-stud-grid.md) · [BRICK-GS](BRICK-GS.md) · [brick-lab-31105-todos.md](../plans/brick-lab-31105-todos.md).

Objectif : une plaque ou une tuile s’accroche aux tenons de flanc d’une brique `sideStuds`. Témoin : les deux `22885` du livret 31105, face 4×2 vers l’intérieur.

Ordre : **SS1 → SS2 → SS3 → SS4**. Chaque ticket : `pnpm test` (fichier touché, suite si zone partagée) + `pnpm check` en fin de sprint. TDD (rouge → vert → refactor). Aucun commit sans demande.

Branche : `feature/brick-lab-side-studs` depuis `develop`. PR cible : `develop`.

Prérequis : GS4 (`clutchFit`) et CG (`geometry.sideStuds`). Le mesh de `22885` peut rester une boîte.

---

## BRICK-SS1 — Le nom lève `sideStuds`

Fichiers : [`partGeometry.ts`](../../src/racer/hub/brick/catalog/partGeometry.ts), [`tests/partGeometry.test.ts`](../../tests/partGeometry.test.ts).

Fait quand :

- `geometryFromName('Brick Special 1 x 2 x 1 2/3 with 4 Studs on 1 Side')` a `sideStuds: true`. Le filtre actuel rate le `1` entre `on` et `Side`.
- `Brick 1 x 1 with Stud on Side` reste vert.
- Les autres cas de `geometryFromName` ne gagnent pas le drapeau.

## BRICK-SS2 — Table des tenons de `22885`

Fichiers : module pur à côté de [`studClutch.ts`](../../src/racer/hub/brick/manual/studClutch.ts) (ou dans ce fichier), `tests/studClutch.test.ts`.

Fait quand :

- À rot 0, `22885` expose quatre tenons sur la face large, qui sortent sur X. Deux colonnes, deux rangs. Le pas vertical est une brique (3 plates). Les deux rangs, sur une brique haute de 5 plates, sont des nombres figés par le test.
- Rot 90, 180 et 270 font tourner cette face. Rot 90 du livret (`[8,8,0]` et `[10,8,0]`) aligne les tenons sur Z.
- Une brique sans `sideStuds` n’ajoute aucun tenon de flanc.
- Pas de lecture du mesh.

## BRICK-SS3 — `face` sur la pose

Fichiers : [`manualSchema.ts`](../../src/racer/hub/brick/manual/manualSchema.ts) (`ManualBrickOp.face?`), [`studClutch.ts`](../../src/racer/hub/brick/manual/studClutch.ts), [`partFootprint.ts`](../../src/racer/hub/brick/manual/partFootprint.ts), [`mcpCommands.ts`](../../src/racer/levels/brickLab/editor/mcpCommands.ts) (`place_bricks`, `isFloating`), [`brickCatalog.ts`](../../src/racer/hub/brick/brickCatalog.ts) (`BrickPose`), le chemin qui pose le quaternion d’instance. [`quatYawPitch`](../../src/racer/levels/shared/staticBox.ts) existe.

`face` vaut `+x`, `-x`, `+z` ou `-z`. Absent = dessus.

Fait quand :

- Un récepteur du dos (centre de case, ou cylindre) rencontre au moins un tenon de flanc → `viable`. Décalé d’un stud → `open`.
- L’invité occupe les cases devant la face, sur un stud d’épaisseur. 1 stud de tuile compte 3 plates de haut. Il ne partage aucune case avec le corps du mur.
- `isFloating` est faux quand l’accrochage de flanc est viable.
- Le maillage de l’invité est tourné dos contre le mur. Le dessus (`face` absent) garde le lacet seul.
- Les tests d’accroche par le dessus restent verts.
- [`coordinates.md`](../../.cursor/skills/brick-builder/reference/coordinates.md) dit que `face` accroche un flanc, et que l’épaisseur sortante reste un stud entier.

## BRICK-SS4 — Témoin 31105

Fichier : `tests/studClutch.test.ts` (ou un test dédié s’il grossit).

Fait quand :

- Deux `22885` à `[8,8,0]` et `[10,8,0]`, rot 90.
- Une tuile 2×2 au centre de la face 4×2 est `viable`, non flottante, sans collision.
- Deux tuiles 1×2 sur les colonnes extérieures de cette face, même verdict.
- Aucun appel brick-lab, aucune écriture de la session `31105-step-1`.

---

## Hors de ce sprint

- Étape 21 (colonne sur le coin de plaque). Étape 22 (fenêtres dans le mur plein, vitre `57895`).
- Autocollant arcade, tuile `21906`, plaque `48336` posée dans la session.
- Tenons dessinés sur la boîte de `22885`. Barres, pins, charnières.
- Graphe LDraw.

## Critères

| Boucle | Succès |
| ------ | ------ |
| Nom `22885` | `sideStuds` vrai |
| Rot 0 et rot 90 | Quatre tenons, la face suit le lacet |
| Tuile sur le flanc | `viable` |
| Tuile décalée | `open` |
| Deux `22885` du livret | Tuile 2×2 centrale et deux tuiles 1×2, sans flottant ni collision |
| Dessus | Les tests GS d’accroche restent verts |
