# Todos — construction 31105 (brick-lab)

Relevés pendant la construction page par page du livret `docs/notices/6311145.pdf` (set **31105** Townhouse Toy Store). On répare plus tard, on ne bloque pas la construction.

| Id | Type | Constat |
| -- | ---- | ------- |
| T1 | outil manquant | Pas de pose de minifig (tête, torse, jambes, cheveux). Page 5 du livret ignorée. |
| T2 | outil | `capture` / `capture_set` cadrent toute la fenêtre : le modèle est petit au milieu du viewport, comparaison à la notice pénible. Il manque un cadrage serré sur la bbox. |
| T3 | catalogue | Design id récent `23893` (2×2 jumper) absent du master-index. Le livret moderne l’utilise ; l’alias posable est `87580`. |
| T4 | mesh | `2357` est au catalogue (vignette). Le mesh éditeur est encore marqué manquant : la pose risque d’être une boîte 2×2 pleine, collision comprise. |
| T5 | outil | Lecture de notice encore manuelle. Le geste mesurable (trous, rapport de longueur, flanc, couleur) peut devenir un script ; la liste reste validée à la main. Voir le skill, « Piste — lecture d’une page ». |
| T6 | mesh | Le catalogue marque `27263` et `33909` en boîte. La vue les dessine (coin coupé, 2 tenons). La collision ignorait le trou : une tuile dans l’encoche était refusée. L’encoche de `27263` n’occupe plus de case. |

## Compris — page 6

Sauvegarde : `src/racer/hub/brick/manuals/31105-toy-store.manual.json`.

- Une barre grise sans tenon est une **tuile**, pas une plaque. Ici `6636` (tuile 1×6), pas `3460` ni `4162`.
- La longueur se lit au débord. Le jumper 2×2 prend 2 tenons du bord ; la barre qui le touche et dépasse de 2 tenons de l’autre côté est une 1×6.
- Ce jumper occupe le coin sur **2 rangées**. La tuile est à côté de lui, sur la même rangée du fond. La rangée brune est devant, avec une rangée de tenons libres entre les deux.
- L’isométrie du livret et la caméra orbite sont souvent en **miroir Z**. On cale le côté du débord sur le dessin avant de figer les coordonnées.

## Compris — pages 7 et 8

Sauvegarde : même fichier, après la page 8.

- Un carré à un tenon central creux, de la taille d’un jumper déjà posé, est `87580`, pas une plaque 1×1. La page 8 a corrigé cette lecture.
- La longueur d’une barre se mesure contre une pièce connue du même dessin (1×6 à 182 px, barre à 128 px → 1×4). Le compte de tenons d’une légende d’image ne suffit pas.
- 40 trous = plaque 4×10, 128 trous = plaque 8×16 (`92438`, à promouvoir, hors seed).
- La plaque qui rattrape un débord est au même niveau que le sol déjà posé. La 4×10 est à côté de la 4×6 ; la 8×16 est devant, et la tuile 1×4 enjambe le joint.
