# Compiler

## Prérequis

- Node.js 22 ou plus récent
- **pnpm 10** (pin `packageManager` dans `package.json` — aligné CI). Éviter pnpm 11 pour `install` : il réécrit le lockfile sans `overrides` et casse `frozen-lockfile`.
- Un GPU qui expose **WebGPU** (Direct3D 12 sous Windows). L’application n’active pas `--enable-unsafe-webgpu`.
- Moteur, design system et editor UI : paquets npm `@naanouff/w3dts-*`, pinnés à l’identique de [w3dts-studio](https://github.com/naanouff/w3dts-studio) (`package.json` et [`pnpm-workspace.yaml`](../pnpm-workspace.yaml) `overrides`, dont `core@0.0.38`). Pas d’alias Vite vers le monorepo. Le code métier reste dans ce dépôt (`src/`). **Pas de SceneDD** : levels TypeScript sous [`src/racer/levels/`](../src/racer/levels/). Physique blockout : [blockout-physics.md](plans/blockout-physics.md).
- **Electron ≥ 37 requis** (aligné sur `w3dts-chessmaster`, `electron@^45.6.1`) : `core@0.0.38` déclare 23 textures échantillonnées dans le stage fragment PBR et demande jusqu’à 48 slots via `GPUManager` ; Electron 35 (Chromium 134) plafonnait `maxSampledTexturesPerShaderStage` à 16 sur D3D12.

Sous inspection TLS Windows, si le postinstall Electron échoue sur le certificat : `$env:NODE_TLS_REJECT_UNAUTHORIZED="0"; pnpm install` (même contrainte que le monorepo w3dts / `.npmrc`).

Postinstall Electron/esbuild : [`pnpm-workspace.yaml`](../pnpm-workspace.yaml) `allowBuilds: true` (+ `package.json` → `pnpm.onlyBuiltDependencies`). Si `pnpm approve-builds` laisse des placeholders (`set this to true or false`), `pnpm dev` échoue — remplacer par `true`.

## Scripts

```bash
pnpm install
pnpm check
pnpm test
pnpm dev
pnpm mcp:brick-lab   # stdio MCP → bus localhost (brick-lab ouvert sous pnpm dev)
pnpm dist
```

MCP brick-lab (agent construction) : [brick-lab-mcp.md](plans/brick-lab-mcp.md) · sprint [BRICK-LT](sprints/BRICK-LT.md).

`pnpm dev` lance Electron via electron-vite. Boot par défaut : **`race-test`** (blockout ovale). Revue du slice :

| Moyen | Usage |
| ----- | ----- |
| HUD « Revue slice » | **Prioritaire** — boutons race / city / sandbox / **brick-lab** (**hot-swap**, pas de barre d’URL en build packagée) ; cc / véhicule / debugTex = reload |
| Brick lab | Manuels + toggle enveloppe/plein ; stats briques ; prompt Gemini : [brick-manual-prompt.md](design/brick-manual-prompt.md) |
| Query (`pnpm dev` seulement) | `?level=city-test` · `?level=sandbox-kart` · `?level=race-test` · `?level=brick-lab` — **indisponible** dans `pnpm preview` / installateur (`app://`, pas d’omnibox) |
| Persistance | Dernier level HUD → `localStorage` (`brick-racer.levelId`) au prochain lancement |
| Véhicule | `?vehicle=kart` (défaut) · `moto` · `plane` |
| Cylindrée | `?cc=50` · `?cc=100` (défaut) · `?cc=150` |
| Texture debug | couleurs unies (défaut) · `?debugTex=1` grille densités (coûteux) |
| Checklist | Sprint [BRICK-BO1](sprints/BRICK-BO1.md) · [blockout-arcade-kart.md](plans/blockout-arcade-kart.md) |

WASD pour conduire, Espace = drift, X = reset au spawn. **Gamepad** style MK/DKR (mono requis) : stick X = braquer, **A** = accélérer, **B** = frein/recul, **L1/R1** = drift, Select = reset — [w3dts-input.md](references/w3dts-input.md). Cliquer le canvas une fois (focus + gesture navigateur).

Perf (marge pour décos / IA / autres karts) :

- Cible **≥ 60 fps** avec marge ; ombres off ; backbuffer **DPR ≤ 1** et **long edge ≤ 1280** (fill-rate — le CSS reste plein écran) ; physique **60 Hz**. HUD : `W×H` = taille GPU réelle.
- Render graph **`BrickRacerFast`** par défaut (HBAO + tonemap + color grading ; `?render=showcase` = HBAO+SSR+bloom+FXAA). HUD : `fast|showcase`.
- Circuit : géométrie complète (**72** segments murs, **36** rubans) ; `debugTex` **off** ; CP opaques.
- Véhicules blockout sur grille race-test : `?vehicle=kart|moto|plane` (HUD). Moto = 2 roues arcade ; avion = A/B poussée, stick X **bank**, stick Y / Espace/Shift **tangage**, **L1/R1** (C/V) knife-edge vertical.
- gproc uniquement sur `sandbox-kart` ; `layeredRefraction=off`.
- Au load : `warmPipelines`. HUD : `fps · ms · W×H · dc · tri · quality`.
Assets runtime sous `public/` (depuis `w3dts` viewer-editor) : graphs lit, **`shaders/`**, **`shader-graphs/`**, gproc, script-graphs. Sans ce dossier : ciel possible mais **pas de sol/kart**. Sans `public/shaders` : `Invalid ShaderModule` / `vs_main`.

LDraw (catalog-lab, minifig, landmarks) : bibliothèque locale `data/ldraw/` (gitignorée, `python scripts/catalog/fetch_sources.py`). Après [CL5](sprints/BRICK-CL5.md), les meshes cuits (UV0/UV1 + atlas usure) sont mis en cache sous `data/ldraw-cache/` (gitignoré). Purge manuelle = supprimer ce dossier ; un bump de `LDRAW_BAKE_VERSION` re-cuit automatiquement. Script optionnel `pnpm ldraw:bake` pour préchauffer les pièces des recettes / landmarks.

Cohérence de versions (sinon **aucun modèle visible**, sans erreur bloquante) :

- **`public/shaders/`** : sync depuis `w3dts-studio` `packages/viewer-editor/public/shaders` (compatible `core@0.0.38`, dont `pbr_master` hybrid/lightmap et `ibl/brdf.frag.wgsl` en `vec4`). Exception métier : `shared/triplanar_functions.wgsl` garde le flip U par signe d’axe (debugTex). Garde-fous : `tests/levelAssets.test.ts`, `tests/triplanarUvMirror.test.ts`.
- **gproc** `0.2.9-preview.sha238616b` (MeshMaps dihedral/AO fix post-0.2.9), **physics** `0.0.29`, **input** `0.0.22`, **scripts** `0.0.20` : alignés w3dts-studio + preview bake.
- **Editor UI / design system** : `@naanouff/w3dts-editor-ui@0.0.3` (tokens, thème, primitives). L’UI joueur (HUD, atelier) reste le code métier de ce dépôt (`src/renderer`, `designTokens.ts`).
- **Une seule copie** de chaque paquet moteur : `pnpm.overrides` + `resolve.dedupe` dans `electron.vite.config.ts`. Le `World` indexe les composants par classe ; une 2ᵉ copie rend `RenderableComponent` / `TransformComponent` invisibles.
- En dev, les warnings/erreurs du renderer sont relayés dans le terminal `pnpm dev` (`[renderer:error] …`).

`pnpm dist` produit l’installateur NSIS Windows. Les cibles macOS et Linux sont déclarées, sans notarisation ni signature. Le numéro, la note et la release GitHub sont dans [Version](semver.md).

Le code source de ce client et les paquets moteur sont sous licence propriétaire. Voir [LICENSE](../LICENSE).

Moteur : [naanouff/w3dts](https://github.com/naanouff/w3dts).

