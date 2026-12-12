# Coordonnées brick-lab

## Unités

| Unité | Mètres | Notes |
| ----- | ------ | ----- |
| 1 stud (X/Z) | 0,33 m | Grille horizontale |
| 1 plate (Y) | 0,11 m | Hauteur fine |
| 1 brick | 3 plates | `footprint[1] === 3` typique |

Cible city-test fontaine : Ø ~3,0 m (~9 studs), H ~2,0 m (~18 plates).

## `at: [sx, py, sz]`

Coin **minimum** de l’empreinte AABB (pas le centre).

- `sx`, `sz` : studs entiers (peuvent être négatifs).
- `py` : plates depuis le sol (`0` = posé au sol).

`rotatedFootprint(part, rot)` : à 90°/270°, X et Z de l’empreinte sont échangés.

## `rot`

Yaw `0 | 90 | 180 | 270` (degrés). Sens à valider par `capture` si doute :

- Pentes (`3040`, `54200`, `85984`) : la direction « descente » suit typiquement +Z à rot 0 — vérifier face/côté.
- Macaroni `85080` / `48092` : quatre rotations pour les quatre coins d’un anneau.
- Mur `wall` macro : le long de X utilise rot 90 pour les 1×N.

## Miroir notice / caméra

L’isométrie du livret et la vue `orbit` ne regardent pas le même coin. Avant de figer `[sx, py, sz]`, caler **le côté du débord** (ou tout autre bout dissymétrique) sur le dessin. Un assemblage juste mais retourné est un **miroir Z** : retourner `sz` autour de la plaque, pas « recommencer au hasard ».

Un jumper 2×2 au coin occupe deux rangées. La pièce 1×N du même bord partage une seule de ces rangées et s’arrête contre lui ; elle ne passe pas dessous.

Une plaque ajoutée pour porter un débord se pose au **même `py`** que les plaques qu’elle prolonge, en contact sur le bord. Le débord, déjà à `py+1`, repose alors sur les deux. Une plaque glissée dessous oblige à tout remonter d’une plate, et le débord reste une plate trop haut.

## Grille visible

La grille de brick-lab est un treillis 3D (studs × plaques) autour des pièces déjà posées, avec une marge de 2 studs et 3 plaques. Seules les 3 cases autour de l’empreinte du pinceau sont dessinées. La couleur de sommet est rgba : plus opaque sur le pinceau, presque effacée au bord. Un assemblage vide montre une petite cage autour de l’origine, pas un tapis sur toute la dalle. Un cran horizontal = un stud entier, un cran vertical = une plaque. `at` reste entier (`sx`, `sz` entiers).

Les cylindres d’accroche d’une pièce d’au moins 2 studs dans les deux sens sont au demi-stud, au centre de chaque carré 2×2. Ils ne sont pas une seconde grille de snap.

Jumper (décalage 0,5), tenons latéraux et le graphe lu dans le mesh sont hors de ce modèle. Ne pas poser à `sx + 0,5`.

## Occupancy

Collision = AABB stud×plate pleine (pas le mesh creux). Conséquence : **quatre macaroni 4×4** sur un 8×8 **remplissent** toute la surface en occupancy — impossible d’y mettre de l’eau. Préférer `ring` (1 stud) + `disc` intérieur, ou rebord 1 stud (`85080` coins + `3010` bords).
