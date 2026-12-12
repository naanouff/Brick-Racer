# Plan : grille de studs et accroche tenon / cylindre

Sprint : [BRICK-GS](../sprints/BRICK-GS.md).  
Éditeur : [brick-lab-editor.md](brick-lab-editor.md) · [BRICK-ED](../sprints/BRICK-ED.md).  
Sélection par nom (`stud` / `tube`) : [brick-catalog-geometry.md](brick-catalog-geometry.md) · [BRICK-CG](../sprints/BRICK-CG.md).  
Unités : [`brickUnits.ts`](../../src/racer/hub/brick/brickUnits.ts) (`S = 0,33 m`, `P = S / 3`).

Branche prévue : `feature/brick-lab-stud-grid` depuis `develop`. PR cible : `develop`.

## Verdict

Une grille de studs visible est faisable, et le snap entier existe déjà. Un indicateur d’accroche (la pièce du dessus serre-t-elle au moins un tenon du dessous) est faisable par des règles sur cette grille. Un graphe de connexions lu dans les meshes LDraw reste hors de portée : le catalogue ne connaît pas la position des cylindres, et un cylindre n’est pas aligné sur un tenon.

## Constat

Le clic snap déjà. [`screenToStudHit`](../../src/racer/levels/brickLab/editor/editorRay.ts) coupe le rayon par un plan horizontal (`layerPy × P`) puis arrondit au stud. [`stackHeightUnder`](../../src/racer/levels/brickLab/editor/editorState.ts) remonte ensuite le fantôme sur le dessus de l’AABB sous l’empreinte.

La collision est une boîte pleine stud × plaque × stud ([`partFootprint.ts`](../../src/racer/hub/brick/manual/partFootprint.ts)), avec le coin manquant de `27263` comme seule exception. « Flottant » veut dire « rien sous l’empreinte ».

Le sol est une dalle asphalte 24×24 m ([`brickLabSpec.ts`](../../src/racer/levels/brickLab/brickLabSpec.ts)). Aucune grille n’est dessinée. Le moteur n’a pas de rendu de lignes ; le précédent le plus proche est une texture canvas posée sur un plan ([`minifigUvGridDebug.ts`](../../src/racer/minifig/minifigUvGridDebug.ts)).

En empilement auto, le plan du rayon reste à `y = 0` ([`BrickLabBuildPanel.tsx`](../../src/renderer/brickLab/BrickLabBuildPanel.tsx)). Le XZ est calculé au sol, puis la hauteur est relevée. Une grille dessinée sur le dessus des pièces divergerait du snap en perspective.

CG ajoute `stud` / `tube` sur le **nom**, pour filtrer le catalogue. Ce champ ne donne pas de positions et ne change pas l’occupation.

## Physique retenue

Sur la grille entière, deux accroches coexistent.

- **Parois.** Les murs intérieurs du dessous serrent l’extérieur des tenons. C’est l’accrochage d’une pièce de largeur 1. Une plaque 1×1 a des tenons dessus et pas de cylindre.
- **Cylindres.** Dès que la pièce fait au moins 2 studs dans les deux sens, les cylindres creux sont au demi-stud, au centre de chaque carré 2×2. Les tenons du dessous les serrent par l’extérieur.

La grille de snap est donc la grille des **centres de tenons** (studs entiers). Les cylindres sont une deuxième trame, décalée d’un demi-stud, déduite de l’empreinte. Ils n’ont pas leur propre snap.

Le prédicat d’accroche de ce plan compte les **tenons du dessous couverts par l’empreinte**, pas un appariement cylindre par cylindre. Largeur 1 et largeur 2 tombent dans le même test : au moins une case du dessous porte un tenon dont le haut est exactement à `py`.

```mermaid
flowchart TD
  ray[Rayon souris]
  plane[Plan de la couche visée]
  snap[Snap stud entier]
  lift[Hauteur AABB]
  clutch[Compte de tenons sous l empreinte]
  ray --> plane --> snap --> lift --> clutch
  clutch --> held[Au moins un tenon]
  clutch --> loose[Empile sans tenon]
```

## Décision

| Choix | Décision |
| ----- | -------- |
| Grille | Treillis 3D (stud × plaque) autour des pièces déjà posées, marge 2 studs / 3 plaques. Assemblage vide : petite cage. Toggle Vue, défaut visible |
| Plan du rayon | Couche verrouillée : `layerPy`. Auto : une passe au sol, puis une passe sur le dessus AABB du premier hit |
| Accroche | `clutchFit` : au sol, libre sur la grille. Au-dessus, au moins un tenon sous l’empreinte. Fantôme vert si viable, rouge sinon |
| Pose | Refusée si l’emboîtage est ouvert (`py > 0` et compte 0). Le sol et les pièces hors modèle (pente, rond) ne sont pas refusés pour l’accroche. `analyze` inchangé |
| Drapeau tenon | `category` `brick` ou `plate` → tenons. `tile` → aucun. Autres catégories → hors modèle (compte ignoré, fantôme inchangé). Si `geometry.stud` existe (CG), il prime : `none` retire les tenons |
| `at` | Entiers. Pas de cran 0,5 |

## Hors de ce modèle

- **Jumper** (tenon au centre, décalage 0,5 stud). `Math.round` et les clés de cases sont entiers.
- **Tenons latéraux** (SNOT) : [brick-lab-side-studs.md](brick-lab-side-studs.md) · [BRICK-SS](../sprints/BRICK-SS.md).
- **Tenon creux + barre**, pins Technic, charnières, clips.
- **Pentes, ronds, macaroni, arches** : l’AABB ne dit pas où sont les tenons. Un macaroni 4×4 occupe tout le carré.
- **Connexions lues dans le LDraw** (`stud.dat`, tubes, base LDCad). Le rendu actuel est un mesh.

Ces poses restent possibles. L’UI le dit : le modèle couvre plaques, briques et tuiles alignées sur la grille entière.

## Découpe

1. Module pur : bornes de grille, passage monde → coin stud, plan de snap à deux passes. Test sans WebGPU.
2. Brancher le rayon de l’éditeur sur ce plan, pour que la grille et le fantôme disent la même case.
3. Treillis de lignes dans brick-lab, calé sur les pièces déjà posées, + toggle (préférence session, à côté de l’overlay dans [`labPrefs.ts`](../../src/racer/hub/brick/manuals/labPrefs.ts)).
4. `clutchCount` + teinte du fantôme + une ligne de statut. Note courte dans [`coordinates.md`](../../.cursor/skills/brick-builder/reference/coordinates.md) : la grille est les centres de tenons, les cylindres sont au demi-stud, le snap reste entier.

## Critères de succès

| Critère | Succès |
| ------- | ------ |
| Grille | Treillis au pas d’un stud et d’une plaque, autour des pièces ; toggle la masque |
| Perspective | Sur une pile haute, le second hit tombe sur la case du plan du dessus |
| 2×4 sur 2×4 | `clutchCount` > 0 |
| Tuile dessous | compte 0, fantôme distinct, la pose passe |
| 1×1 sur un tenon | compte 1 |
| Décalage hors empreinte | compte 0 |
| Pente / rond | fantôme habituel, pas de faux « sans tenon » |
| Manuels | `at` entier, occupation AABB inchangée |

## Historique

| Date | Note |
| ---- | ---- |
| 2026-11-02 | Faisabilité : grille visible + compte de tenons sur l’empreinte. Graphe mesh et demi-stud reportés |
| 2026-11-02 | La grille visible est un treillis 3D autour des pièces, pas un plan sur toute la dalle |
