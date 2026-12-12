# Documentation Brick Racer

| Chemin | Contenu |
| ------ | ------- |
| [build.md](build.md) | Prérequis et scripts |
| [semver.md](semver.md) | Politique de version et releases |
| [design/vision.md](design/vision.md) | Vision produit (hub city, multi, ton) |
| [design/tone.md](design/tone.md) | Bible de ton 16+ |
| [design/gdd.md](design/gdd.md) | GDD — lore, aventure, hub, 4 biomes, PNJ, boucles |
| [design/ui-ux.md](design/ui-ux.md) | Maquette UI/UX écrans MVP (tokens, layouts, microcopy) |
| [plans/ui-editor-ui.md](plans/ui-editor-ui.md) | Migration UI → `@naanouff/w3dts-editor-ui` (thème `w3dts`, Dockview atelier) |
| [plans/dev-atelier.md](plans/dev-atelier.md) | Plan coque dev : lanceur de slices (maquette HTML hors app) |
| [mocup/](mocup/) | Maquettes HTML cliquables (validation visuelle) |
| [design/characters-candidates.md](design/characters-candidates.md) | 40 PNJ candidats ; roster ~20 figé post-playtest (équilibrage) |
| [design/minifig-gproc.md](design/minifig-gproc.md) | Décision minifig (slots, recipes ; canon mesh LDraw MF2) |
| [plans/minifig-gproc.md](plans/minifig-gproc.md) | Plan fondation minifig GPROC (MF1) |
| [sprints/BRICK-MF1.md](sprints/BRICK-MF1.md) | Sprint fondation minifig GPROC |
| [plans/minifig-ldraw.md](plans/minifig-ldraw.md) | Plan Bolt en pièces LDraw |
| [sprints/BRICK-MF2.md](sprints/BRICK-MF2.md) | Sprint minifig LDraw (MF2a–f) |
| [design/levels.md](design/levels.md) | 16 circuits (Plage/Forêt/Désert/Montagne), boosts, items |
| [design/test-slice.md](design/test-slice.md) | Slice test hub+course + prompts artwork |
| [design/test-slice-plans.md](design/test-slice-plans.md) | Plans cotés W3DTS (city-test / race-test) |
| [design/art/](design/art/) | Moodboard PNG (Proving Grounds) |
| [plans/roadmap.md](plans/roadmap.md) | Roadmap phases P0–P5 |
| [plans/status.md](plans/status.md) | État des lieux workspace / code vs roadmap |
| [plans/architecture.md](plans/architecture.md) | Bible tech (levels TS, SessionFlow) |
| [plans/workspace.md](plans/workspace.md) | Plan d’amorçage du workspace |
| [plans/lego-kart-host.md](plans/lego-kart-host.md) | Plan host Lego Kart |
| [plans/test-slice-blockout.md](plans/test-slice-blockout.md) | Plan blockout city-test / race-test |
| [plans/blockout-physics.md](plans/blockout-physics.md) | Plan physique / collisions blockout (BO1f) |
| [plans/blockout-arcade-kart.md](plans/blockout-arcade-kart.md) | Plan kart arcade + texture debug (BO1g) |
| [plans/hub-on-foot.md](plans/hub-on-foot.md) | Plan hub blockout : pied + échange de véhicule (H1) |
| [plans/brick-world-rendering.md](plans/brick-world-rendering.md) | Plan rendu monde brick (manuel → enveloppe → batch) |
| [plans/brick-part-catalog.md](plans/brick-part-catalog.md) | Catalogue pièces LEGO data-first (BC1) |
| [sprints/BRICK-BC1.md](sprints/BRICK-BC1.md) | Sprint catalogue design IDs + mesh status |
| [plans/catalog-lab.md](plans/catalog-lab.md) | Plan Catalog Lab (master Rebrickable×LDraw → BC1, W3DTS) |
| [plans/brick-lab-tools.md](plans/brick-lab-tools.md) | Plan outils brick-lab (fantôme yaw, caméra, Lucide, MCP) |
| [plans/brick-lab-mcp.md](plans/brick-lab-mcp.md) | Plan MCP agent → éditeur brick-lab (bus localhost, lot 1) |
| [sprints/BRICK-LT.md](sprints/BRICK-LT.md) | Sprint LT1–LT5 outils brick-lab |
| [plans/brick-lab-hierarchy.md](plans/brick-lab-hierarchy.md) | Plan volets brick-lab + hiérarchie BOM / sous-étapes |
| [sprints/BRICK-HV.md](sprints/BRICK-HV.md) | Sprint HV1–HV6 volets + hiérarchie |
| [plans/brick-lab-prefabs.md](plans/brick-lab-prefabs.md) | Plan onglets Catalogue / Prefab (assemblages préfaits) |
| [sprints/BRICK-PF.md](sprints/BRICK-PF.md) | Sprint PF1–PF7 prefabs + onglets tiroir |
| [plans/brick-lab-prefab-store.md](plans/brick-lab-prefab-store.md) | Plan store prefab : dossier `prefabs/*.prefab.json` séparé des manuels |
| [sprints/BRICK-PS.md](sprints/BRICK-PS.md) | Sprint PS1–PS6 store prefab |
| [plans/brick-lab-prefab-dir.md](plans/brick-lab-prefab-dir.md) | Plan préférences : dossier de stockage prefabs configurable |
| [sprints/BRICK-PP.md](sprints/BRICK-PP.md) | Sprint PP1–PP4 préférences dossier prefabs |
| [plans/brick-lab-kit-ergonomics.md](plans/brick-lab-kit-ergonomics.md) | Plan ergonomie kit : BOM référencée par étape + checkpoint multi-assemblages |
| [sprints/BRICK-KE.md](sprints/BRICK-KE.md) | Sprint KE1–KE8 ergonomie kit brick-lab |
| [plans/brick-lab-agent.md](plans/brick-lab-agent.md) | Plan agent constructeur (image/notice → brick-lab, MCP lot 2) |
| [sprints/BRICK-BA.md](sprints/BRICK-BA.md) | Sprint BA1–BA5 agent constructeur |
| [plans/brick-lab-notice-reader.md](plans/brick-lab-notice-reader.md) | Plan lecteur de notice (Ollama → grille → brick-lab) |
| [sprints/BRICK-NE.md](sprints/BRICK-NE.md) | Sprint d’évaluation du lecteur (`qwen3.5:9b`, jeu témoin 31105) |
| [plans/brick-lab-notice-layout.md](plans/brick-lab-notice-layout.md) | Prédécoupe du PDF (étapes, encarts, images de montage) et page HTML du process |
| [plans/brick-catalog-geometry.md](plans/brick-catalog-geometry.md) | Plan géométrie de pièce (sélection MCP par forme) |
| [sprints/BRICK-CG.md](sprints/BRICK-CG.md) | Sprint CG1–CG4 géométrie catalogue + `find_parts` |
| [plans/brick-lab-stud-grid.md](plans/brick-lab-stud-grid.md) | Plan grille de studs visible + accroche tenon (brick-lab) |
| [sprints/BRICK-GS.md](sprints/BRICK-GS.md) | Sprint GS1–GS5 grille, rayon, compte de tenons |
| [plans/brick-lab-side-studs.md](plans/brick-lab-side-studs.md) | Plan pose sur un mur à tenons de flanc (`22885`) |
| [sprints/BRICK-SS.md](sprints/BRICK-SS.md) | Sprint SS1–SS4 tenons de flanc |
| [plans/catalog-full-coverage.md](plans/catalog-full-coverage.md) | Plan couverture catalogue : BOM set → BC1 runtime → MCP |
| [plans/brick-lab-facades.md](plans/brick-lab-facades.md) | Plan façades city-test (garage / vinyle / mairie) |
| [sprints/BRICK-FC.md](sprints/BRICK-FC.md) | Sprint FC1–FC4 façades |
| [plans/brick-materials.md](plans/brick-materials.md) | Plan matériaux LEGO : palette LDConfig, presets, stickers decals |
| [sprints/BRICK-MT.md](sprints/BRICK-MT.md) | Sprint MT1–MT6 matériaux + stickers |
| [sprints/BRICK-CL1.md](sprints/BRICK-CL1.md) | Sprint niveau `catalog-lab` + browser + pont BC1 |
| [sprints/BRICK-CL2.md](sprints/BRICK-CL2.md) | Sprint vraie géométrie LDraw à la demande dans `catalog-lab` |
| [sprints/BRICK-CL3.md](sprints/BRICK-CL3.md) | Sprint plastique AmbientCG + couleur diffuse (preview catalogue) |
| [sprints/BRICK-CL4.md](sprints/BRICK-CL4.md) | Sprint UV LDraw : UV0 plastique homogène + UV1 atlas 0–1 |
| [sprints/BRICK-CL5.md](sprints/BRICK-CL5.md) | Sprint cache disque LDraw (mesh UV + maps géométriques) |
| [design/brick-manual-prompt.md](design/brick-manual-prompt.md) | Prompts ortho Prompt 0 (sujets city-test) + fiches / couches Gemini |
| [references/w3dts-demos.md](references/w3dts-demos.md) | Réfs démos Lego Kart & Motocross |
| [references/w3dts-input.md](references/w3dts-input.md) | Input w3dts — Gamepad HID (`INP-G`) |
| [sprints/BRICK-B1.md](sprints/BRICK-B1.md) | Sprint workspace (fait) |
| [sprints/BRICK-B2.md](sprints/BRICK-B2.md) | Sprint host Lego Kart |
| [sprints/BRICK-BO1.md](sprints/BRICK-BO1.md) | Sprint blockout Proving Grounds |
| [sprints/BRICK-H1.md](sprints/BRICK-H1.md) | Sprint hub blockout : pied + échange kart / moto / avion |
| [sprints/BRICK-BW1.md](sprints/BRICK-BW1.md) | Sprint Brick Module Kit (fontaine + pad) |
| [sprints/BRICK-B3.md](sprints/BRICK-B3.md) | Sprint boucle course solo (P1) |
| [sprints/BRICK-UIM1.md](sprints/BRICK-UIM1.md) | Sprint maquettes HTML `docs/mocup` (écrans joueur) |
| [sprints/BRICK-UIM2.md](sprints/BRICK-UIM2.md) | Sprint maquette HTML Atelier dev (hors app) |
| [sprints/BRICK-UIM3.md](sprints/BRICK-UIM3.md) | Sprint retheme mocup → thème editor-ui `w3dts` |
| [sprints/BRICK-UI1.md](sprints/BRICK-UI1.md) | Sprint coque React UI écrans MVP |
| [releases/0.1.0.md](releases/0.1.0.md) | Note de version 0.1.0 |
