/**
 * @file types.ts
 * @description LEGO part / color catalog types (BC1 + BRICK-MT1).
 */

/** Vertical / stud occupancy at yaw 0: [studs X, plates Y, studs Z]. */
export type BrickFootprint = readonly [number, number, number];

export type BrickPartCategory =
  | 'brick'
  | 'plate'
  | 'tile'
  | 'round'
  | 'slope'
  | 'dish'
  | 'cone'
  | 'arch'
  | 'bracket'
  | 'plant'
  | 'technic'
  | 'other';

export const BRICK_PART_CATEGORIES: readonly BrickPartCategory[] = [
  'brick',
  'plate',
  'tile',
  'round',
  'slope',
  'dish',
  'cone',
  'arch',
  'bracket',
  'plant',
  'technic',
  'other',
] as const;

export type BrickMeshStatus = 'missing' | 'box' | 'ready';

/** Surface finish derived from LDConfig (BRICK-MT). */
export type BrickMaterialKind =
  | 'plastic'
  | 'transparent'
  | 'rubber'
  | 'chrome'
  | 'metallic'
  | 'pearl'
  | 'glow'
  | 'glitter'
  | 'satin'
  | 'speckle';

export const BRICK_MATERIAL_KINDS: readonly BrickMaterialKind[] = [
  'plastic',
  'transparent',
  'rubber',
  'chrome',
  'metallic',
  'pearl',
  'glow',
  'glitter',
  'satin',
  'speckle',
] as const;

/** Top stud (tenon). `none` = tile, `hollow` = open stud. */
export type PartStud = 'none' | 'solid' | 'hollow';

export const PART_STUDS: readonly PartStud[] = ['none', 'solid', 'hollow'] as const;

/** Underside clutch cylinder (tube). Not the top stud. */
export type PartTube = 'none' | 'hollow' | 'solid';

export const PART_TUBES: readonly PartTube[] = ['none', 'hollow', 'solid'] as const;

/** Shape family for MCP selection. Independent of BrickPartCategory. */
export type PartGeometryKind =
  | 'box'
  | 'round'
  | 'slope'
  | 'curve'
  | 'dish'
  | 'cone'
  | 'arch'
  | 'corner'
  | 'hinge'
  | 'wheel'
  | 'window'
  | 'other';

export const PART_GEOMETRY_KINDS: readonly PartGeometryKind[] = [
  'box',
  'round',
  'slope',
  'curve',
  'dish',
  'cone',
  'arch',
  'corner',
  'hinge',
  'wheel',
  'window',
  'other',
] as const;

/**
 * Selection geometry derived from the official name (BRICK-CG).
 * Does not change footprint collision.
 */
export type PartGeometry = {
  kind: PartGeometryKind;
  /** Tenon on top. */
  stud: PartStud;
  /** Clutch cylinder underneath. */
  tube: PartTube;
  /** Slope / curve angle in degrees, when the name states one. */
  angle?: number;
  inverted?: boolean;
  /** Hole through the part (`with … Hole`), distinct from a hollow stud. */
  opening?: boolean;
  corner?: boolean;
  sideStuds?: boolean;
  jumper?: boolean;
};

export type BrickPartDef = {
  /** Stable Brick-Racer id = LEGO design number when known (e.g. "3005", "85080"). */
  id: string;
  name: string;
  category: BrickPartCategory;
  footprint: BrickFootprint;
  /** Stud / tube / shape for MCP `find_parts`. Omitted on legacy rows until backfill. */
  geometry?: PartGeometry;
  /** Short ids accepted in manuals (legacy BW1). */
  aliases?: readonly string[];
  mesh: { status: BrickMeshStatus; asset?: string };
  /** LDraw design id when different from `id` (else omit — use `id`). */
  ldrawId?: string;
  /** Free-form search tags (ED). */
  tags?: readonly string[];
  /** Optional notes (BOM mapping, LDraw file, …). */
  notes?: string;
  /**
   * When set, UI / validators prefer colours whose `material` is in this list
   * (e.g. tires → `['rubber']`). Warning only — not a hard schema error.
   */
  allowedMaterials?: readonly BrickMaterialKind[];
};

export type BrickGlitterDef = {
  rgb: readonly [number, number, number];
  fraction: number;
  size: number;
};

/** @deprecated Prefer BrickGlitterDef */
export type BrickColorGlitter = BrickGlitterDef;

export type BrickColorDef = {
  /** Runtime slug = LDraw name lowercased (`light_bluish_grey`, `trans_clear`). */
  id: string;
  name: string;
  /** sRGB 0..1 base from LDConfig VALUE. */
  rgb: readonly [number, number, number];
  /** Official LDraw colour CODE. */
  ldrawCode?: number;
  /** Finish / material kind from LDConfig keywords. */
  material?: BrickMaterialKind;
  /** 0..1 when LDConfig ALPHA present. */
  alpha?: number;
  /** LDConfig LUMINANCE (glow). */
  luminance?: number;
  /** Glitter / speckle particle params from MATERIAL block. */
  glitter?: BrickGlitterDef;
  /** BrickLink color id when known. */
  blId?: number;
  /**
   * Approximate translucency (UI / legacy). Prefer `material` + `alpha`.
   * Set by palette gen for transparent / glitter / satin.
   */
  translucent?: boolean;
  /** Highlight in material→colour picker (MT3). */
  common?: boolean;
  /** Legacy / alternate slugs (`gray` → light_bluish_grey). */
  aliases?: readonly string[];
};

export type BrickCatalog = {
  version: number;
  parts: readonly BrickPartDef[];
  colors: readonly BrickColorDef[];
};
