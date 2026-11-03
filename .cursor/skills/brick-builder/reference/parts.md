# Catalogue BC1 — repères agent

Couleurs ids : `white` · `black` · `yellow` · `red` · `green` · `lime` · `sand` · `gray` · `dark_gray` · `terracotta` · `cyan` · `clear`.

Toujours confirmer avec `find_parts` / `list_parts` / `list_colors` (source de vérité).

## Choisir par la forme

`find_parts` avant de retenir un id. Plafond 40.

| Besoin | Filtre |
| ------ | ------ |
| Face plate (tuile) | `stud: "none"` |
| Tenons pleins | `stud: "solid"` |
| Tenons évidés | `stud: "hollow"` |
| Cylindres d’accroche évidés | `tube: "hollow"` |
| Cylindres d’accroche pleins | `tube: "solid"` |

Le **tenon** est le plot du dessus. Le **cylindre** est le tube du dessous. Une plaque 2×6 classique est `stud: "solid"` et `tube: "hollow"` — `span: [2, 6]` (ordre libre) et `height: "plate"`.

`footprint` est l’AABB de collision. Il ne décrit pas la silhouette (macaroni, pente).

## Familles utiles

| Rôle | Parts typiques |
| ---- | -------------- |
| Structure | `3005`–`3001`, `3010`, `3009` |
| Plaques | `3024`, `3023`, `3020`, `3031`, `3032`, `3958`, `3036` |
| Rond / bassin | `41539` (8×8), `60474` (4×4 trou), `4032` (2×2), `6141`/`4073` (1×1) |
| Cylindre | `3062` (1×1), `3941` (2×2) |
| Macaroni | `85080` (2×2), `48092` (4×4) — AABB pleine |
| Coupes / bols | `3960` (4×4), `4740` (2×2) |
| Jet | `4589` cône |
| Eau / studs | `6141` cyan ; cascades `54200` / `85984` / `3040` clear |
| Tuiles | `3070` (1×1), `3069` (1×2), `63864` (1×3), `2431` (1×4), `6636` (1×6), `4162` (1×8), `98138` (rond 1×1 fleurs) |
| Jumpers | `15573` (1×2), `87580` (2×2). Le livret peut dire `23893` pour le 2×2 : absent du master-index, poser `87580`. |
| Courbes | `50950`, `15068`, `6091` |

## Substitutions courantes

| Manquant / réel LEGO | BC1 |
| -------------------- | --- |
| Feuille / plant | `6141` green (+ `98138` fleur) |
| Eau translucide | `cyan` (pas de dark-blue trans) |
| Tan | `sand` |
| Light / dark bluish gray | `light_bluish_grey` / `dark_bluish_grey` (pas `gray` / `dark_gray`) |
| Reddish brown | `reddish_brown` (`brown` est Earth Orange) |
| Trans clear slopes | `clear` |

Annoncer toute substitution dans le résumé agent.

## Lire une notice (ne pas reposer trop tôt)

Le dessin ne donne pas l’id. Le confirmer avec l’utilisateur avant `place_bricks`.

- **Dessus lisse** (aucun tenon) = tuile. Une plaque de même empreinte (`3460` 1×8) est une autre pièce.
- **Longueur d’une barre.** Compter les tenons qu’elle couvre sur la plaque, plus le débord de chaque bout. Ex. bord de 6, jumper 2×2 qui en prend 2, barre qui touche le jumper et dépasse de 2 de l’autre côté → 4 + 2 = **1×6** (`6636`), pas 1×8.
- **Jumper 2×2** (`87580`) sur un coin = 2×2 tenons, deux rangées. La barre du même bord est **à côté** de lui, pas dessous. Une rangée 1×N de 6 tenons ne tient pas sur la deuxième rangée du jumper (il en occupe 2) : elle passe devant, et une rangée de tenons reste visible entre les deux.
- **Un tenon au milieu d’un carré.** Plaque 1×1 (`3024`) : le tenon couvre presque tout le dessus, hauteur 1 plate. Jumper 2×2 (`87580`) : un tenon central creux, le corps fait 2×2 — le comparer à un jumper déjà dans le dessin (même boîte). Brique 1×1 (`3005`) : un tenon, mais le flanc fait 3 plates.
- **Carré 2×2 avec seulement 2 tenons pleins** = `33909` (tuile 2×2, tenons sur un bord), pas la plaque 2×2 `3022` (4 tenons), ni une brique 1×2 `3004`. Deux `33909` côte à côte montrent 4 tenons sur un bord et un joint au milieu ; sur un mur d’un tenon, l’autre moitié déborde. Le set 31105 en a 5 en `reddish_brown`.
- **Brique, pas plaque.** Le flanc d’une brique est trois fois celui d’une plaque. Coin en L, 3 tenons, hauteur brique = `2357` (pas une plaque 2×2).
- **1×2 à tenons creux et trous dans le flanc** = brique Technic, pas `3004`. Deux trous sur la hauteur = `32000`. Un seul trou = `3700`. Les deux pastilles sous une brique pleine sont des tubes, pas des trous de flanc.
- **1×2 haute avec 4 trous sur un seul flanc** = `22885` (1×2×1⅔, 5 plates, 4 tenons sur un côté). Pas deux `32000` empilées. Le set 31105 en a 2 en `tan`.
- **Carré 2×2 lisse avec un coin coupé** = tuile `27263` (coin coupé à facette), pas la pente coin `7826`. Le set 31105 en a 2 en bleu foncé. `14719` est l’autre tuile coin, sans la facette.
- **Deux jumpers 2×2 sur la même rangée.** L’écart entre leurs tenons centraux, en tenons, est entier. 6 tenons d’entraxe → ils occupent `[z, z+1]` et `[z+6, z+7]`, le trou fait 4 tenons = tuile 1×4.
- **1×2 à bouts arrondis et tenons creux** = `35480` (deux tenons ouverts), pas la plaque `3023` (deux tenons pleins, bouts droits). Même hauteur qu’une plaque.

## Mesurer le dessin (ne pas croire la légende)

Une description d’image se trompe sur le nombre de tenons, le clair/foncé et le « devant ». Mesurer les pixels du dessin extrait (images embarquées du PDF, pas la page entière).

- **Plaque à tenons.** Flood des trous presque noirs, fusion des doublons à moins d’un demi-pas. Le compte tombe sur un produit : 40 = 4×10 (`3030`), 128 = 8×16 (`92438`).
- **Barre lisse.** Longueur de l’axe principal ÷ une pièce déjà identifiée du même dessin. Une 1×6 à 182 px et une barre à 128 px → 128/182×6 ≈ 4, donc tuile 1×4 (`2431`).
- **Couleur.** Échantillonner le gris de la pièce neuve et celui d’une pièce dont la couleur est déjà connue, sur le même dessin. Le même niveau = la même couleur. `light_bluish_grey` et `dark_bluish_grey`, pas `gray`.
- **Plaque qui rattrape un débord.** Elle est **à côté**, au même `py` que les plaques déjà posées. Empilée dessous, le débord (posé sur les anciennes) reste une plate au-dessus et flotte.

## Grille de tenons

Avant de poser, compter les tenons du résultat et écrire la grille. Une rangée se lit comme une suite de pièces, pas comme un trou à remplir.

Exemple page 9, après le coin 2×2, le long du fond : blanche 2×3, grise 2×1, blanche 2×3, grise 1×1. Sur la grille, `z` croît dans ce sens et `x` part vers l’avant :

```
z:  coin coin  B B  g g  B B  g
x+0  L    L    . .  . .  . .  .
x+1  L    L    W W  . .  W W  .
x+2  .    .    W W  . .  W W  .
```

`B` = brique blanche 2×3 (2 le long de la rangée, 3 vers l’avant), `g` = grise 1 de large, `W` = le reste de la blanche. La 1×1 est en bout, pas entre les blanches.

Après le placement, réécrire la grille de brick-lab (coords des ops) et la poser à côté de la grille de la notice. Un décalage d’une case se voit tout de suite : corriger avant de passer à la page suivante.

## Piste — lecture d’une page

Le geste utile est mécanique ; la validation de la liste reste à l’utilisateur.

1. Extraire les images de la page (callouts séparés du résultat).
2. Pour chaque callout : nombre de trous, rapport longueur/largeur, hauteur du flanc (1 plate ou 3), couleur comparée au résultat.
3. Proposer un id du catalogue (familles ci-dessus) et le rôle lu sur le résultat.
4. S’arrêter. `place_bricks` seulement après l’accord.

Ce qui reste humain : le côté du débord (miroir Z), l’ordre des pièces le long d’une rangée quand le dessin est ambigu, et tout carré à un tenon dont la boîte n’a pas été comparée à un jumper déjà posé.
