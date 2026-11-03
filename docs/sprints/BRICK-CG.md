# Sprint BRICK-CG — Géométrie catalogue pour le MCP

Découpage de [docs/plans/brick-catalog-geometry.md](../plans/brick-catalog-geometry.md).  
Réfs : [brick-part-catalog.md](../plans/brick-part-catalog.md) · [BRICK-BC1](BRICK-BC1.md) · [catalog-full-coverage.md](../plans/catalog-full-coverage.md) · [BRICK-CF](BRICK-CF.md) · [brick-lab-mcp.md](../plans/brick-lab-mcp.md) · [brick-lab-agent.md](../plans/brick-lab-agent.md) · [BRICK-BA](BRICK-BA.md).

Objectif : un champ `geometry` sur chaque pièce du catalogue runtime, dérivé du nom officiel, et un outil MCP `find_parts` pour demander une plaque par emprise, par tenon (dessus) et par cylindre d’accroche (dessous) — sans parcourir tout `list_parts`.

Ordre : **CG1 → CG2 → CG3 → CG4**. Chaque ticket de code : `pnpm test` + `pnpm check`. TDD (rouge → vert → refactor). Aucun commit sans demande.

Branche : `feature/catalog-geometry` depuis `develop`. PR cible : `develop`.

Prérequis : BC1 (`parts.json`, `BrickPartDef`) ; CF1a (`masterEntryToPartDef`) ; LT (`list_parts` via `mcpCommands` + `brickLabServer.mjs`).

La géométrie **ne change pas** l’occupation : `footprint` reste l’AABB de collision.

---

## BRICK-CG1 — Type + `geometryFromName` ✅

Fichiers : [`types.ts`](../../src/racer/hub/brick/catalog/types.ts), nouveau module (ex. `partGeometry.ts`), barrel [`index.ts`](../../src/racer/hub/brick/catalog/index.ts), `tests/partGeometry.test.ts`.

Fait quand :

- `PartStud` (`none` \| `solid` \| `hollow`), `PartTube` (`none` \| `hollow` \| `solid`) et `PartGeometryKind` exportés ; `BrickPartDef.geometry?` du type prévu dans le plan.
- `geometryFromName(name)` pure. Nom vide ou inconnu → `{ kind: 'other', stud: 'solid', tube: 'none' }`.
- `Plate 2 x 6` → tenon `solid`, cylindre `hollow`. `Tile 1 x 2` → tenon `none`, cylindre `hollow`. `Plate 1 x 1` → cylindre `none`. `Plate 1 x 2 with Hollow Studs` → tenon `hollow`. Un trou central (`Plate Round 4 x 4 with 2 x 2 Hole`) reste tenon `solid` + `opening`.
- Reste de la table : `Brick 2 x 4` ; `Slope 45 2 x 1` (angle 45) ; `Slope 30 … (Cheese)` (angle 30) ; `Slope Curved 3 x 1` (`curve`) ; `Brick Round Corner 2 x 2 Macaroni` (`corner`) ; `Dish 4 x 4 Inverted` (`inverted`) ; `Brick 1 x 1 with Stud on Side` (`sideStuds`).
- `guessPartCategory` inchangé.

## BRICK-CG2 — Seed + promotion ✅

Fichiers : [`parts.json`](../../src/racer/hub/brick/catalog/data/parts.json), [`promoteParts.ts`](../../src/racer/hub/brick/catalog/promoteParts.ts), tests catalogue / promote existants.

Fait quand :

- Chaque entrée du seed a `geometry` égal à `geometryFromName(name)` (test qui relit le JSON, pas une recopie manuelle divergente).
- `masterEntryToPartDef` pose `geometry` depuis `entry.name`.
- Une promo d’id inconnu du parseur reste `promoted` avec `kind: 'other'` — pas un nouveau bucket d’échec.
- `mesh`, `footprint`, `category` inchangés.

## BRICK-CG3 — `list_parts` + `find_parts` ✅

Fichiers : [`mcpCommands.ts`](../../src/racer/levels/brickLab/editor/mcpCommands.ts), [`brickLabServer.mjs`](../../src/mcp/brickLabServer.mjs), [`tests/mcpCommands.test.ts`](../../tests/mcpCommands.test.ts).

Fait quand :

- `list_parts` inclut `geometry` sur chaque pièce (seed et staging).
- Commande `find_parts` : filtres optionnels `stud`, `tube`, `span` (`[sx, sz]`, ordre libre), `height` (`plate` = 1, `brick` = 3), `kind`, `angle`, `inverted`, `opening`, `corner`, `sideStuds`, `category`, sous-chaîne `query` sur `id` + `name`.
- Réponse : mêmes champs que `list_parts`, tri stable par `id`, plafond **40** (`truncated: true` si la liste est coupée).
- Filtres combinés en ET. Aucun filtre → les 40 premiers ids, pas tout le catalogue.
- Tests : `{ span: [2, 6], height: 'plate', tube: 'hollow' }` renvoie `3795` ; `tube: 'solid'` et `stud: 'none'` ne le renvoient pas ; pente 45 ; `opening` sans confondre avec `stud: hollow` ; plafond ; pièce staging visible.
- Schéma zod du serveur MCP aligné sur le handler (pas d’outil fantôme).

## BRICK-CG4 — Skill agent ✅

Fichiers : [`.cursor/skills/brick-builder/reference/parts.md`](../../.cursor/skills/brick-builder/reference/parts.md), rappel dans [`SKILL.md`](../../.cursor/skills/brick-builder/SKILL.md) (étape `list_parts`).

Fait quand :

- Pour une plaque, l’agent appelle `find_parts` avec `span`, `height: 'plate'`, et `stud` (tenon : `none` / `solid` / `hollow`) ou `tube` (cylindre d’accroche : `solid` / `hollow`). Les deux mots ne sont pas interchangeables.
- La table des familles utiles reste un raccourci ; les substitutions (feuille, tan, trans) restent.
- Mention : l’AABB ne décrit pas la silhouette (macaroni, pente).
- Pas de test unitaire (doc skill). CG1–CG3 restent verts.

---

## Hors de ce sprint

- Silhouette mesh, graphe de tenons, collision non-AABB.
- Parse des ~33k du `master-index` (seulement seed + promo).
- Texte libre, reclassement `guessPartCategory`, UI catalogue (puces `kind`).
- Bake LDraw (CF3b).

## Critères playtest CG

| Boucle | Succès |
| ------ | ------ |
| Plaque 2×6, cylindre évidé | `span [2,6]`, `height plate`, `tube hollow` → `3795` |
| Même emprise, cylindre plein | `tube solid` ne renvoie pas `3795` |
| Même emprise, face plate | `stud none` ne renvoie pas `3795` |
| Trou central | `opening` trouve le rond « with Hole » ; `stud hollow` ne le trouve pas |
| Promo | Id promu hors parseur : `list_parts` montre `other`, `place_bricks` inchangé |
| Agent | Skill pointe `find_parts` ; `parts.md` ne demande plus de mémoriser la forme |

## Dépendances

```mermaid
flowchart LR
  BC1[BC1 parts.json]
  CF1a[CF1a promote]
  LT[LT list_parts]
  CG1[CG1 parseur]
  CG2[CG2 seed + promo]
  CG3[CG3 find_parts]
  CG4[CG4 skill]
  BC1 --> CG1
  CG1 --> CG2
  CF1a --> CG2
  LT --> CG3
  CG2 --> CG3
  CG3 --> CG4
```
