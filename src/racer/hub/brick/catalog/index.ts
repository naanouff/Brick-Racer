/**
 * @file index.ts
 * @description Brick part catalog public API (BC1).
 */

export type {
  BrickCatalog,
  BrickColorDef,
  BrickFootprint,
  BrickGlitterDef,
  BrickMaterialKind,
  BrickMeshStatus,
  BrickPartCategory,
  BrickPartDef,
  PartGeometry,
  PartGeometryKind,
  PartStud,
  PartTube,
} from './types';
export { BRICK_MATERIAL_KINDS, BRICK_PART_CATEGORIES, PART_GEOMETRY_KINDS, PART_STUDS, PART_TUBES } from './types';
export {
  FIND_PARTS_LIMIT,
  findCatalogParts,
  findPartsQueryError,
  geometryFromName,
  partMatchesFindQuery,
  type FindPartsQuery,
  type ListedPart,
} from './partGeometry';
export {
  clearCatalogCategoriesCache,
  FAMILY_MAP_CATEGORY_IDS,
  categoryName,
  familyForCategoryId,
  loadCatalogCategories,
  type CatalogCategoriesFile,
  type CatalogCategoryDef,
  type CatalogFamilyDef,
  type CatalogFamilyId,
} from './catalogFamilies';
export {
  BRICK_CATALOG,
  FOUNTAIN_BOM_PART_IDS,
  SEED_PART_IDS,
  catalogCanonicalColorIds,
  catalogCanonicalPartIds,
  catalogColorAcceptIds,
  catalogColorsByMaterial,
  catalogCommonColorIds,
  catalogCommonColors,
  catalogPartAcceptIds,
  getColor,
  getPart,
  isBrickMaterialKind,
  isCatalogColor,
  isCatalogPart,
  materialOf,
  partFootprintFromCatalog,
  partMeshStatus,
  registerPartRuntime,
  resolveColorId,
  resolvePartId,
  runtimePartCount,
  seedPartCount,
} from './loadCatalog';
export {
  indexMasterParts,
  masterEntryToPartDef,
  promotePartsFromMaster,
  type PromoteBucket,
  type PromoteItemResult,
  type PromoteReport,
} from './promoteParts';
export {
  EDITOR_COLOR_SLUGS,
  SET_10359_COLOR_HINTS,
  nearestEditorColor,
  type EditorColorSlug,
} from './colorNearest';
export {
  footprintFromMasterDims,
  type MasterDimsStuds,
} from './masterFootprint';
export {
  clearMasterIndexCache,
  loadMasterIndex,
  type MasterIndexEntry,
  type MasterIndexFile,
} from './masterIndex';
export {
  BC1_STAGING_KEY,
  clearStaging,
  guessPartCategory,
  mergePartsJson,
  readStaging,
  removeStaging,
  upsertStaging,
  writeStaging,
  type StagingPart,
} from './bc1Staging';
export {
  CATALOG_FAVORITES_KEY,
  addFavorite,
  favoritesByCategory,
  favoritesInCategory,
  isFavorite,
  readFavorites,
  removeFavorite,
  toggleFavorite,
  writeFavorites,
  type CatalogFavorite,
} from './catalogFavorites';
export {
  clearCatalogPreview,
  spawnCatalogMeshPreview,
  spawnCatalogPreview,
  type CatalogMeshPreviewOpts,
  type CatalogMeshPreviewResult,
  type CatalogPreviewOpts,
} from './spawnCatalogPreview';
export {
  clearLdrawMeshCache,
  ensureLdrawUploadedMesh,
  fetchLdrawPart,
  getCachedLdrawMesh,
  hasLdrawIpc,
  type EnsureLdrawMeshOpts,
  type FetchLdrawPartResult,
  type LdrawUploadedMesh,
} from './ldrawMeshCache';
export {
  CATALOG_PLASTIC_SETS,
  CATALOG_UV_GRID_MATERIAL_ID,
  CATALOG_UV_GRID_UV1_MATERIAL_ID,
  DEFAULT_CATALOG_PLASTIC_SET,
  catalogPlasticMaterialId,
  catalogPlasticMaterials,
  catalogUvGridMaterials,
  isCatalogPlasticSet,
  type CatalogPlasticSet,
} from './catalogPlasticMaterials';
