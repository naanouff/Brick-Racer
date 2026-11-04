# Plan : pose sur un mur à tenons

Sprint : [BRICK-SS](../sprints/BRICK-SS.md).
Accroche du dessus : [brick-lab-stud-grid.md](brick-lab-stud-grid.md) · [BRICK-GS](../sprints/BRICK-GS.md).
Relevé 31105 : [brick-lab-31105-todos.md](brick-lab-31105-todos.md) (T7).

Branche prévue : `feature/brick-lab-side-studs` depuis `develop`. PR cible : `develop`.

## Verdict

Une plaque ou une tuile peut s’accrocher au flanc d’une brique qui a des tenons de côté, sans lire le mesh. Le témoin est `22885` (`Brick Special 1 x 2 x 1 2/3 with 4 Studs on 1 Side`, empreinte `[1, 5, 2]`), les deux briques du livret 31105 aux étapes 19 et 20.

## Constat

[`studClutch.ts`](../../src/racer/hub/brick/manual/studClutch.ts) ne compte que les tenons du dessus (`topStudCenters`). `rot` est un lacet. [`coordinates.md`](../../.cursor/skills/brick-builder/reference/coordinates.md) laisse les tenons latéraux hors modèle.

Le nom `… with 4 Studs on 1 Side` ne lève pas `sideStuds`. Le filtre de [`partGeometry.ts`](../../src/racer/hub/brick/catalog/partGeometry.ts) ne voit que `studs on side` et `studs on one side`. `Brick 1 x 1 with Stud on Side` est déjà couvert.

Les deux `22885` tan de la session (`[8,8,0]` et `[10,8,0]`, rot 90) tournent quatre tenons vers l’intérieur. Côte à côte, la face fait 4 studs de large et 2 rangs. Le livret y pose une tuile au centre et, au-dessus, une plaque `48336`, puis deux tuiles 1×2 sur les colonnes extérieures. La pose de remplacement (un stud à côté du mur, hauteurs différentes) a été rejetée.

`isFloating` s’appuie sur `stackHeightUnder`. Une pièce collée au flanc n’a rien sous son empreinte : elle serait classée flottante.

## Décision

| Choix | Décision |
| ----- | -------- |
| Détection | `sideStuds` dès que le nom dit des tenons sur un flanc, y compris `Studs on 1 Side` |
| Grille | Table déclarée dans le module d’accroche. Pas de lecture LDraw. Pas vertical = une brique (3 plates) |
| Face | `face` optionnel sur l’op et sur `place_bricks` : `+x`, `-x`, `+z`, `-z`. Absent = dessus, rien ne change |
| `22885` | Quatre tenons sur la face large. À rot 0 ils sortent sur X. Le lacet 90/180/270 fait tourner la face. Les deux rangs (brique haute de 5 plates) sont figés par le test |
| Accroche | Un récepteur du dos (centre de case, ou cylindre) rencontre au moins un tenon de flanc. Sinon `open` |
| Occupation | L’invité sort d’un stud (la grille XZ est en studs entiers ; une plate fait 0,4 stud). Sa hauteur suit son encombrement : 1 stud de tuile = 3 plates. Il ne mord pas le corps du mur |
| Flottant | Un accrochage de flanc viable est un support |
| Maillage | L’invité tourne sur la face (`quatYawPitch` existe). Le corps de `22885` reste une boîte |

## Hors de ce plan

- Colonne de l’étape 21 (tenon de coin, pas un flanc).
- Fenêtres dans le mur plein de l’étape 22, vitre dans le cadre (T9).
- Autocollant arcade et tuile `21906` (T8).
- Reprise de la session `31105-step-1`.
- Tenons dessinés sur le mesh de `22885`. Barres, pins Technic, charnières.
- Graphe de connexions lu dans le mesh.

## Critères

| Critère | Succès |
| ------- | ------ |
| Nom | `geometryFromName` lève `sideStuds` sur le nom réel de `22885` |
| Centres | Quatre points à rot 0 et à rot 90 ; la face suit le lacet |
| Accroche | Tuile 1×2 sur ces tenons : `viable`. La même, décalée d’un stud : `open` |
| Témoin | Les deux `22885` du livret acceptent une tuile 2×2 au centre et deux tuiles 1×2 sur les côtés. Aucune flottante, aucune collision avec le mur |
| Dessus | Les tests d’accroche par le dessus restent verts |
