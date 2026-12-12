---
name: brick-builder
description: >-
  Build LEGO assemblies in the open brick-lab session from a photo or assembly
  instructions via the brick-lab MCP (dry-run, macros, analyze, capture).
  Use when the user asks to construct/build bricks from an image or notice,
  or to drive brick-lab as an agent.
---

# Brick builder

Pilote **uniquement** le MCP `brick-lab` (session Electron ouverte). Ne pas écrire les `.manual.json` à la main pendant une édition, et **ne pas** contourner via HTTP si le MCP est down — s’arrêter et le signaler.

Plan / sprint : `docs/plans/brick-lab-agent.md` · `docs/sprints/BRICK-BA.md` · `docs/sprints/BRICK-CF.md` · `docs/plans/brick-catalog-geometry.md` · `docs/sprints/BRICK-CG.md`.

## Prérequis (checklist)

1. `pnpm dev` tourne (bus `127.0.0.1:3847`).
2. Level **brick-lab** ouvert dans l’app.
3. Serveur MCP Cursor `brick-lab` activé (`.cursor/mcp.json` → `node src/mcp/brickLabServer.mjs`).
4. Appeler `status` → `connected: true`. Sinon : stop + message (pas de fetch bus).

## Protocole

1. **`status`** — connecté ? stem courant ?
2. **Promo catalogue (set / BOM)** — avant de poser des pièces hors BC1 seed :
   - CLI une fois : `pnpm catalog:promote-set -- <setNum>` → `public/catalog/bom/<setNum>.json`.
   - Session : `promote_bom { setNum }` (ou `promote_parts { ids }`) → runtime + staging.
   - `promote_status` / `list_parts` (`source: seed|staging`) pour vérifier.
   - Couleurs set → slugs éditeur (`tan`→`sand`, `dark_orange`→`terracotta`, …).
3. **Analyser l’entrée**
   - Image : emprise (studs), hauteur (plates), sous-ensembles, palette → `list_colors` (slug réel, pas l’ancienne table à 12 couleurs).
   - Notice : 1 étape notice = 1 lot `place_bricks` (ou une macro).
4. **Notice — valider les pièces avant de poser**
   - Présenter la liste de la page (id, rôle, dessus lisse ou à tenons, couleur) et **attendre l’accord**. Pas de `place_bricks` tant que la liste n’est pas confirmée.
   - Dessus lisse = tuile, pas plaque du même encombrement (`6636` tuile 1×6, `4162` tuile 1×8 — pas `3460`).
   - Longueur = tenons couverts sur la plaque + débord. Un jumper 2×2 sur un coin prend 2 tenons de ce bord : une barre qui le touche et dépasse de 2 de l’autre côté est une 1×6, pas une 1×8.
   - Un carré à **un seul tenon** n’est pas une plaque 1×1. Même encombrement qu’un jumper 2×2 déjà dans le dessin = `87580` (tenon central creux). Une brique 1×1 est haute de 3 plates.
   - Ne pas croire un décompte de tenons lu sur une légende d’image. Compter les trous ou comparer la longueur à une pièce déjà connue du même dessin (`reference/parts.md`).
   - Une plaque qui rattrape un débord est au **même `py`** que le sol qu’elle prolonge. La glisser dessous laisse la pièce qui déborde une plate trop haut.
   - Avant de figer les coords, compter les tenons et écrire la grille de la rangée (suite de pièces, pas un trou). Détail : `reference/parts.md`.
   - Caler le côté du débord sur le dessin. La vue orbite est souvent le **miroir Z** de l’isométrie.
5. **`find_parts` puis `list_parts`** — choisir une plaque par `span`, `height: "plate"`, `stud` (tenon) ou `tube` (cylindre d’accroche). Les deux ne sont pas le même mot. Substitutions : `reference/parts.md`. Annoncer les écarts catalogue (ex. pas de feuille / unresolved).
6. **`new`** si nouvelle structure (`stem` / `title` demandés).
7. **Plan par couches** bas → haut. Coords `[sx, py, sz]` = coin min grille ; 1 brick = 3 plates. Voir `reference/coordinates.md`.
8. **Par sous-ensemble**
   - Prefer macros (`fill_rect`, `wall`, `ring`, `disc`, `column`) quand ça colle.
   - `dryRun: true` d’abord → corriger `rejected[]` (cell / opId).
   - Poser pour de vrai.
   - `analyze` → **0 flottante** bloquante (corriger ou justifier).
   - `capture` ou `capture_set` → lire le PNG avec Read ; comparer à la ref.
   - Réécrire la grille brick-lab et la comparer à la grille de la notice. Un écart d’une case se corrige avant la page suivante.
   - Max **3** boucles correction / sous-ensemble.
9. **`save`** seulement si l’utilisateur le demande.
10. Résumé : BOM (`analyze`), captures, écarts restants.

## Outils clés

| Outil | Usage |
| ----- | ----- |
| `promote_bom` / `promote_parts` / `promote_status` | BOM → runtime (CF) |
| `place_bricks` | Lot + `dryRun` |
| `place_assembly` | Merge `manuals/<stem>` at `at` (sous-module → scène) |
| `fill_rect` / `wall` / `ring` / `disc` / `column` | Macros |
| `query_region` | Trouver de la place |
| `analyze` | BBox, BOM, flottantes |
| `set_view` + `capture` / `capture_set` | Voir le résultat |
| `remove_bricks` | Nettoyer une zone (1 undo) |
| `undo` | Annuler le dernier lot |

## Références

- [reference/coordinates.md](reference/coordinates.md)
- [reference/parts.md](reference/parts.md)
- [reference/recipes.md](reference/recipes.md)
