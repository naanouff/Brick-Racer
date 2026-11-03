# Plan : géométrie de pièce pour la sélection MCP

Sprint : [BRICK-CG](../sprints/BRICK-CG.md).  
Catalogue : [brick-part-catalog.md](brick-part-catalog.md) · promo BOM : [catalog-full-coverage.md](catalog-full-coverage.md) · [BRICK-CF](../sprints/BRICK-CF.md).  
MCP : [brick-lab-mcp.md](brick-lab-mcp.md) · agent : [brick-lab-agent.md](brick-lab-agent.md).

## Objectif

Permettre à l’agent brick-lab de **demander une pièce par son tenon et par son cylindre d’accroche** : une plaque 2×6 à face plate, à tenons pleins, ou à cylindres évidés — plus la forme (pente, coin, rond) — sans parcourir `list_parts`.

La géométrie sert à **sélectionner**. L’occupation et les collisions restent l’AABB actuelle (`footprint`).

## Constat

`list_parts` renvoie déjà `id`, `name`, `footprint`, `category`, `ldrawId`, `source`. Ça ne suffit pas à choisir :

- Le **nom** Rebrickable porte la forme en phrase (`Slope 45 2 x 1`, `Brick Round Corner 2 x 2 Macaroni`).
- La **catégorie** l’écrase. `guessPartCategory` dans [`bc1Staging.ts`](../../src/racer/hub/brick/catalog/bc1Staging.ts) est un premier regex gagnant : `Plate Round 1 x 1` devient `plate` ; une pente et un fromage tombent tous les deux dans `slope`.
- Le **footprint** est la boîte d’occupation. Un macaroni 2×2 et une plaque 2×2 ont la même empreinte.
- `tags` existe sur [`BrickPartDef`](../../src/racer/hub/brick/catalog/types.ts), presque vide, et `list_parts` ne le renvoie pas.
- L’agent compense avec [`.cursor/skills/brick-builder/reference/parts.md`](../../.cursor/skills/brick-builder/reference/parts.md).

Une description en prose, ou un champ saisi à la main sur les ~33k entrées du master-index, recopierait le nom sans être filtrable.

## Décision

Un objet **`geometry`**, dérivé du nom officiel par une fonction pure, stocké sur la pièce, exposé par le MCP, et filtrable.

```mermaid
flowchart LR
  name[Nom Rebrickable]
  parse[geometryFromName]
  seed[parts.json]
  promo[masterEntryToPartDef]
  list[list_parts]
  find[find_parts]
  name --> parse
  parse --> seed
  parse --> promo
  seed --> list
  promo --> list
  list --> find
```

### Tenon et cylindre

Deux pièces différentes. Le plan les garde séparées.

| Mot | Où | Rôle |
| --- | -- | ---- |
| **Tenon** | dessus | plot mâle. Plein = fermé. Évidé (`Hollow Stud`) = ouvert, une barre peut entrer |
| **Cylindre d’accroche** (tube) | dessous | se serre autour du tenon de la pièce d’en dessous. Sur une plaque large il est évidé. Un cylindre plein est un picot fermé, rare dans le nom |
| **Face plate** | dessus | pas de tenon (tuile) |

Une `Plate 2 x 6` classique a les deux : tenons pleins au-dessus, cylindres évidés en dessous. La classer seulement « pleine » la ferait répondre aux deux demandes.

| L’agent dit | Filtre |
| ----------- | ------ |
| face plate | `stud: "none"` |
| tenons pleins | `stud: "solid"` |
| tenons évidés | `stud: "hollow"` |
| cylindres d’accroche pleins | `tube: "solid"` |
| cylindres d’accroche évidés | `tube: "hollow"` |

Inférence : tuile → `stud: none` ; « Hollow Stud » / « Open Stud » → `stud: hollow` ; plaque, brique, pente → `stud: solid`. Cylindre : plaque, brique ou tuile d’au moins 2 studs de large → `tube: hollow` (convention, le nom ne le dit pas) ; largeur 1 → `tube: none` (parois, pas un cylindre) ; `tube: solid` seulement si le nom dit un picot plein (`Pin`, `Solid`). Un trou au milieu (`with 2 x 2 Hole`) reste `opening`.

Requête type :

```json
{ "span": [2, 6], "height": "plate", "stud": "none" }
{ "span": [2, 6], "height": "plate", "stud": "solid", "tube": "hollow" }
{ "span": [2, 6], "height": "plate", "tube": "solid" }
```

`span` est l’emprise en studs, ordre libre (`[2, 6]` = `[6, 2]`). `height: "plate"` veut dire 1 plate de haut, tuile comprise. `category: "plate"` seul exclurait la tuile.

Le seed a `3795` `Plate 2 x 6` : `stud: solid`, `tube: hollow`. Il n’a pas de tuile 2×6 ni de plaque 2×6 à cylindre plein : `stud: none` et `tube: solid` sur cette emprise renvoient vide tant que la pièce n’est pas promue.

### Champ `geometry` sur `BrickPartDef`

| Champ | Valeurs |
| ----- | ------- |
| `stud` | `none` \| `solid` \| `hollow` — tenon du dessus |
| `tube` | `none` \| `hollow` \| `solid` — cylindre d’accroche du dessous |
| `kind` | `box` \| `round` \| `slope` \| `curve` \| `dish` \| `cone` \| `arch` \| `corner` \| `hinge` \| `wheel` \| `window` \| `other` |
| `angle?` | 30, 45, 65, 75… quand le nom le dit |
| `inverted?` | bol / pente inversée |
| `opening?` | trou à travers la pièce (`with … Hole`), distinct d’un tenon évidé |
| `corner?` | L, coin, macaroni |
| `sideStuds?` | tenons sur une face latérale |
| `jumper?` | un tenon décentré |

Nom inconnu → `{ kind: 'other', stud: 'solid', tube: 'none' }`. Jamais d’échec de promotion.

Exemples verrouillés par test :

| Nom | Géométrie |
| --- | --------- |
| `Plate 2 x 6` | `box` / tenon `solid` / cylindre `hollow` |
| `Tile 1 x 2` | `box` / tenon `none` / cylindre `hollow` |
| `Plate 1 x 1` | `box` / tenon `solid` / cylindre `none` |
| `Plate 1 x 2 with Hollow Studs` | `box` / tenon `hollow` |
| `Brick 2 x 4` | `box` / tenon `solid` / cylindre `hollow` |
| `Slope 45 2 x 1` | `slope` / tenon `solid` / angle 45 |
| `Slope 30 1 x 1 x 2/3 (Cheese)` | `slope` / angle 30 |
| `Slope Curved 3 x 1` | `curve` |
| `Plate Round 4 x 4 with 2 x 2 Hole` | `round` / tenon `solid` / `opening` |
| `Brick Round Corner 2 x 2 Macaroni` | `round` / `corner` |
| `Dish 4 x 4 Inverted` | `dish` / `inverted` |
| `Brick 1 x 1 with Stud on Side` | `box` / tenon `solid` / `sideStuds` |

## Où ça vit

| Lieu | Rôle |
| ---- | ---- |
| `geometryFromName` | Nouveau module à côté de `guessPartCategory` ; export catalogue |
| [`parts.json`](../../src/racer/hub/brick/catalog/data/parts.json) | Backfill du seed par la même fonction |
| [`masterEntryToPartDef`](../../src/racer/hub/brick/catalog/promoteParts.ts) | Remplit `geometry` à la promo (staging MCP inclus) |
| [`list_parts`](../../src/racer/levels/brickLab/editor/mcpCommands.ts) | Chaque entrée inclut `geometry` |
| `find_parts` | Filtres `stud`, `tube`, `span` (X×Z, ordre libre), `height` (`plate` = 1 plate, `brick` = 3), `kind`, `angle`, `inverted`, `opening`, `corner`, `sideStuds`, `category`, sous-chaîne sur le nom. Plafond ~40. Mêmes champs que `list_parts` |

`find_parts` suit le bus existant : schéma zod dans [`brickLabServer.mjs`](../../src/mcp/brickLabServer.mjs), handler dans `mcpCommands.ts`.

[`parts.md`](../../.cursor/skills/brick-builder/reference/parts.md) reste l’aide-mémoire des **substitutions** (couleur, pièce absente). La sélection par forme passe par `find_parts`.

## Hors scope

- Silhouette extraite du mesh LDraw, graphe de tenons, changement de collision. La grille visible et le compte de tenons sous l’empreinte sont [brick-lab-stud-grid.md](brick-lab-stud-grid.md) · [BRICK-GS](../sprints/BRICK-GS.md). GS lit `geometry.stud` s’il est posé ; il ne l’attend pas.
- Texte libre qui duplique le nom.
- Géométrie calculée sur les 33k du master-index (seulement seed + pièces promues).
- Reclassement de `guessPartCategory` (la catégorie reste le seau grossier ; `geometry` porte la forme).

## Critères de succès

| Critère | Succès |
| ------- | ------ |
| Parseur | Table d’exemples ci-dessus verte ; nom inconnu → `other` / tenon `solid` / cylindre `none` |
| Seed | Chaque entrée de `parts.json` a un `geometry` produit par le parseur |
| Promo | `masterEntryToPartDef` pose `geometry` |
| `list_parts` | Champ `geometry` présent |
| `find_parts` | Plaque 2×6 `tube: hollow` → `3795` ; `tube: solid` et `stud: none` ne le renvoient pas ; plafond respecté |
| Skill | `parts.md` envoie vers `find_parts` |

## Historique

| Date | Note |
| ---- | ---- |
| 2026-11-01 | Plan : sélection MCP par géométrie dérivée du nom, pas par prose |
| 2026-11-01 | Tenon (dessus) et cylindre d’accroche (dessous) sont deux champs : `stud` et `tube` |
