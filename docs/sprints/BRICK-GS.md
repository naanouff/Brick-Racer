# Sprint BRICK-GS — Grille de studs et accroche

Découpage de [docs/plans/brick-lab-stud-grid.md](../plans/brick-lab-stud-grid.md).  
Réfs : [brick-lab-editor.md](../plans/brick-lab-editor.md) · [BRICK-ED](BRICK-ED.md) · [brick-lab-tools.md](../plans/brick-lab-tools.md) · [BRICK-LT](BRICK-LT.md) · [brick-catalog-geometry.md](../plans/brick-catalog-geometry.md) · [BRICK-CG](BRICK-CG.md).

Objectif : une grille de studs visible dans brick-lab, un rayon qui coupe le même plan que cette grille, et un fantôme vert ou rouge selon que l’emboîtage est viable. Au sol la pose est libre sur la grille. Au-dessus, une plaque, une brique ou une tuile n’est posée que si au moins un tenon la porte.

Ordre : **GS1 → GS2 → GS3**, puis **GS4 → GS5**. GS4 ne dépend pas du maillage. Chaque ticket de code : `pnpm test` (fichier touché, suite si zone partagée) + `pnpm check` en fin de sprint. TDD (rouge → vert → refactor). Aucun commit sans demande.

Branche : `feature/brick-lab-stud-grid` depuis `develop`. PR cible : `develop`.

Prérequis : ED5 (rayon, fantôme, `stackHeightUnder`) et LT (barre Vue). CG n’est pas un prérequis : tant que `geometry` est absent, le drapeau tenon vient de `category`.

L’occupation, la collision et les manuels restent l’AABB entière. Pas de cran à 0,5 stud.

---

## BRICK-GS1 — Grille et snap purs

Fichiers : nouveau module (ex. [`src/racer/levels/brickLab/editor/studGrid.ts`](../../src/racer/levels/brickLab/editor/studGrid.ts)), export dans [`editor/index.ts`](../../src/racer/levels/brickLab/editor/index.ts), `tests/studGrid.test.ts`.

Fait quand :

- `studGridVolume(ops)` englobe l’union des empreintes, marge **2 studs** et **3 plaques**. `minPy` ne descend pas sous 0. Une pièce en l’air ne tire pas la cage jusqu’au sol. Assemblage vide : `STUD_GRID_SEED` (−4..4 studs, plaques 0..3).
- `worldToStudMin(hitX, hitZ, fx, fz)` reprend la formule actuelle de [`editorRay.ts`](../../src/racer/levels/brickLab/editor/editorRay.ts) : `round(hit / S − empreinte / 2)`.
- `snapPlaneY(py)` = `py × P`. Le décalage anti z-fight des lignes (GS3) n’entre pas dans ce nombre.
- `resolveSnapPlanePy` : couche verrouillée → `layerPy`. Auto avec un rayon → la brique la plus proche que le rayon entre, sinon le sol s’il est devant. Sans rayon → passe 1 au plan `py = 0`, puis `stackHeightUnder`, puis ce dessus est le plan de la passe 2. Le test injecte le rayon ou `hitOnPlane`, sans caméra.
- Test : une pile dont le dessus est à `py = 6`, un `hitOnPlane` qui vise la case `(4, 4)` sur ce plan et une case voisine sur `py = 0`. La résolution auto retient `(4, 4)` et `py = 6`.

## BRICK-GS2 — Rayon de l’éditeur sur ce plan

Fichiers : [`editorRay.ts`](../../src/racer/levels/brickLab/editor/editorRay.ts), [`BrickLabBuildPanel.tsx`](../../src/renderer/brickLab/BrickLabBuildPanel.tsx) (move, down, drag). Le hit écran reste ici ; GS1 possède la règle de plan.

Fait quand :

- `screenToStudHit` snappe via `worldToStudMin`.
- Pinceau, préfab, sélection et drag utilisent `resolveSnapPlanePy`. En auto, le plan n’est plus figé à `y = 0` pendant que le fantôme est en l’air.
- Couche verrouillée (`autoStack === false`) : le plan reste `layerPy`, comme aujourd’hui.
- Test du câblage : le panneau appelle la résolution à deux passes (contrat source ou extraction déjà couverte par GS1). Pas de WebGPU.

## BRICK-GS3 — Treillis près des pièces et toggle

Fichiers : [`studGrid.ts`](../../src/racer/levels/brickLab/editor/studGrid.ts) (volume + segments), [`studGridView.ts`](../../src/racer/levels/brickLab/studGridView.ts) (overlay de lignes), [`helperLineBlend.ts`](../../src/racer/host/helperLineBlend.ts) (mélange src-alpha), [`bootEngine.ts`](../../src/racer/host/bootEngine.ts), [`labPrefs.ts`](../../src/racer/hub/brick/manuals/labPrefs.ts), barre Vue dans [`BrickLabBuildPanel.tsx`](../../src/renderer/brickLab/BrickLabBuildPanel.tsx).

Fait quand :

- Lignes sur les trois axes, au pas d’un stud et d’une plaque, uniquement dans le volume GS1, et seulement les 3 cases autour de l’empreinte du pinceau. La couleur de sommet est rgba : le RGB reste la teinte, l’alpha tombe du pinceau vers le bord, et la passe mélange en src-alpha. Pas de plan texturé sur la dalle.
- Y des lignes = `snapPlaneY` + epsilon, pour passer au-dessus de `BL_Ground` (`y = 0`).
- Chip **Grille** dans le groupe Vue. Préférence `sessionStorage` `brick-racer.brickLab.studGrid`, défaut **visible**.
- Masquer le treillis ne change pas le snap.
- Contrat : volume, trois axes et cage d’amorce dans `tests/studGrid.test.ts`. Le chip reste dans `tests/uiUxRegression.test.ts`. Le rendu se vérifie dans brick-lab.

## BRICK-GS4 — Compte de tenons

Fichiers : nouveau module (ex. [`src/racer/hub/brick/manual/studClutch.ts`](../../src/racer/hub/brick/manual/studClutch.ts)), `tests/studClutch.test.ts`.

`hasTopStuds(part)` :

- `geometry.stud === 'none'` → faux (quand CG aura posé le champ).
- `geometry.stud` `solid` ou `hollow` et `kind` absent ou `box` → vrai.
- Sans `geometry` : `category` `brick` ou `plate` → vrai ; `tile` → faux ; `round`, `slope`, `dish`, `cone`, `arch`, `bracket`, `plant`, `technic`, `other` → **hors modèle** (`null`, pas `false`).

`clutchCount(ops, part, sx, py, sz, rot)` :

- `py === 0` → 0 (le sol n’a pas de tenons).
- Pièce hors modèle → `null`.
- Sinon, une case de l’empreinte compte si une autre pièce a son haut exclusif égal à `py`, couvre cette case, et `hasTopStuds` vrai. Les cases vides (`isVacantFootprintCell`, `27263`) ne comptent pas.
- Les cylindres ne sont pas énumérés. Largeur 1 (parois) et largeur ≥ 2 (cylindres au demi-stud) partagent ce compte : l’accroche légale sur la grille entière est « au moins un tenon dessous ».

Fait quand :

- 2×4 (`3001`, brique) sur 2×4 aligné, `py` = haut du dessous → compte **8**.
- Tuile (`category: tile`) dessous, même empreinte → **0**.
- Plaque 1×1 sur une seule case d’une brique → **1**.
- Décalage d’un stud, aucune case commune → **0**.
- Pente (`category: slope`) → `null`.
- `py = 0` → 0.
- Le module ne refuse rien et n’écrit pas l’occupation.

## BRICK-GS5 — Fantôme et aide

Fichiers : [`BrickLabBuildPanel.tsx`](../../src/renderer/brickLab/BrickLabBuildPanel.tsx), [`.cursor/skills/brick-builder/reference/coordinates.md`](../../.cursor/skills/brick-builder/reference/coordinates.md).

Fait quand :

- `clutchFit` : `py === 0` → viable (`ground`). Au-dessus, un récepteur (centre de case, ou cylindre) doit rencontrer un tenon réel. Une jumper ne compte que son tenon central : la 1×1 se cale à la demi-case. Compte 0 → refus (`open`). `null` (pente, rond) → `unknown`, pose non refusée pour l’accroche.
- Fantôme vert (`green`) si la pose est possible, rouge si collision ou emboîtage ouvert. Statut « emboîtage impossible ».
- Clic gauche et `placeEditorBrick` refusent un emboîtage ouvert. Le sol reste libre. MCP inchangé.
- `coordinates.md` : la grille visible est un treillis autour des pièces ; les cylindres d’une pièce ≥ 2×2 sont au demi-stud et ne sont pas un second snap ; jumper, SNOT et graphe mesh sont hors GS ; `at` reste entier.
- Playtest brick-lab : treillis contre l’assemblage, pile haute en perspective (la case sous le curseur suit le dessus), tuile puis brique (ambre, pose acceptée), brique sur brique (teinte normale).

---

## Hors de ce sprint

- Cran 0,5 et jumpers (`87580`). Changer `at` casserait les clés de cases.
- Tenons latéraux : [BRICK-SS](BRICK-SS.md). Barres dans tenon creux, Technic, charnières.
- Positions de cylindres affichées. Appariement cylindre par cylindre.
- Lecture des primitives LDraw, base type LDCad.
- Champ `geometry` (c’est CG). GS le lit s’il est là.
- Collision AABB, `analyze` flottant, macros MCP.

## Critères playtest GS

| Boucle | Succès |
| ------ | ------ |
| Vue Dessus, pièces en place | Treillis autour de l’assemblage, pas un tapis sur la dalle |
| Sol vide | Petite cage autour de l’origine, le fantôme tombe au centre des cases |
| Toggle | La grille disparaît, le clic snappe encore |
| Pile haute, perspective | Le fantôme suit le dessus, pas la case du rayon au sol |
| Brique sur brique | Fantôme vert, clic accepté |
| Brique sur tuile ou en l’air | Fantôme rouge, clic refusé |
| Sol | Fantôme vert, pose libre sur la grille |
| Pente | Pas de faux refus d’emboîtage |
| Agent | `coordinates.md` interdit le snap demi-stud |

## Dépendances

```mermaid
flowchart LR
  ED5[ED5 rayon fantome]
  LT[LT barre Vue]
  GS1[GS1 studGrid]
  GS2[GS2 rayon]
  GS3[GS3 treillis local]
  GS4[GS4 clutchCount]
  GS5[GS5 fantome]
  CG[CG geometry optionnel]
  ED5 --> GS1
  LT --> GS3
  GS1 --> GS2
  GS1 --> GS3
  GS2 --> GS3
  GS1 --> GS4
  GS4 --> GS5
  CG -.-> GS4
```
