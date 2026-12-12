# Todos — construction 31105 (brick-lab)

Relevés pendant la construction page par page du livret `docs/notices/6311145.pdf` (set **31105** Townhouse Toy Store). On répare plus tard, on ne bloque pas la construction.

| Id | Type | Constat |
| -- | ---- | ------- |
| T1 | outil manquant | Pas de pose de minifig (tête, torse, jambes, cheveux). Page 5 du livret ignorée. |
| T2 | outil | `capture` / `capture_set` cadrent toute la fenêtre : le modèle est petit au milieu du viewport, comparaison à la notice pénible. Il manque un cadrage serré sur la bbox. |
| T3 | catalogue | Design id récent `23893` (2×2 jumper) absent du master-index. Le livret moderne l’utilise ; l’alias posable est `87580`. |
| T4 | mesh | `2357` est au catalogue (vignette). Le mesh éditeur est encore marqué manquant : la pose risque d’être une boîte 2×2 pleine, collision comprise. |
| T5 | outil | Lecture de notice encore manuelle. Le geste mesurable (trous, rapport de longueur, flanc, couleur) est le jeu témoin de [BRICK-NE](../sprints/BRICK-NE.md) ([brick-lab-notice-reader.md](brick-lab-notice-reader.md)). La prédécoupe des pages est [brick-lab-notice-layout.md](brick-lab-notice-layout.md). La pose n’ouvre qu’après le Go. |
| T6 | mesh | Le catalogue marque `27263` et `33909` en boîte. La vue les dessine (coin coupé, 2 tenons). La collision ignorait le trou : une tuile dans l’encoche était refusée. L’encoche de `27263` n’occupe plus de case. |
| T7 | mesh + pose | `22885` (brique 1×2×1⅔, 4 tenons sur un flanc) est une boîte : pas de tenons de flanc au rendu ni à la collision. `place_bricks` n’empile que sur la grille horizontale (`rot` = lacet 0/90/180/270, pas de face verticale). Les étapes 19 et 20 du livret, collées sur ces tenons, ne sont pas posables. Suite : [brick-lab-side-studs.md](brick-lab-side-studs.md) · [BRICK-SS](../sprints/BRICK-SS.md). |
| T8 | catalogue | Tuiles décorées absentes ou non reliées : borne d’arcade (autocollant du set, pas un design id posable) ; `21906` tuile 1×2 bleu vif « NO. 149 » (qty 2) absente du master-index. |
| T9 | pose + mesh | Étape 22 : cadre `57894` (fenêtre 1×4×6) et vitre `57895`. Le cadre est une boîte pleine : la vitre, même une plate au-dessus, est en collision. `z = 1` devant le mur est pris par `2357` et par le débord des `33909`. La pose de remplacement a été rejetée. |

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

## Bloqué — pages 16 et 17 (étapes 19 et 20)

Session `31105-step-1`, après l’étape 18. Rien de ces deux pages n’est posé.

Les deux `22885` (tan, `[8,8,0]` et `[10,8,0]`, rot 90) tournent quatre tenons vers l’intérieur. Le livret y accroche des pièces de face. Le labo ne sait pas le faire : la pose n’empile que sur la grille horizontale, et le maillage de `22885` est une boîte sans tenons de flanc (T7).

- Étape 19, sur ces tenons : une tuile décorée (borne d’arcade, autocollant du set, pas un design id) et, juste au-dessus, la plaque `48336` gris clair 1×2 avec barre. `48336` est au master-index ; l’autocollant ne l’est pas (T8).
- Étape 20 : deux tuiles 1×2 bleu vif `21906` (« NO. 149 », qty 2 du set), une de chaque côté de l’écran. `21906` est absent du master-index (T8).

La construction s’arrête après l’étape 18. Les étapes 19 et 20 ne sont pas posées (T7, T8).

## Rejeté — pages 18 et 19 (étapes 21 et 22)

Posé puis retiré. La session est revenue à l’étape 18. Les deux poses étaient stables (aucune flottante) et fausses : le premier tenon libre a été pris pour le tenon du dessin.

Étape 21. Le livret pose six `3005` tan sur le tenon du coin de la plaque, au ras des deux bords, contre la 1×2 brune. Ce coin est couvert par le jumper `87580` `[10,1,14]`, qui n’a qu’un tenon central. La colonne a été mise sur ce tenon, à `[10.5, 2, 14.5]` : un demi-stud en retrait, et une plate trop haut.

Étape 22. Deux cadres `57894` sont dans le mur, sous le dernier rang de briques. Le troisième est au même coin que la colonne, sur la plaque, large de 4. Le mur est déjà plein, et `z = 1` est pris (`2357`, débords `33909`). Les cadres ont été décalés à `z = 2`, avec deux `py` différents, et le troisième sur la rangée brune. La vitre `57895` partage la boîte du cadre (T9).
