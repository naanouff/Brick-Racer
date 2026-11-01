/**
 * @file index.ts
 * @description Brick manual authoring pipeline exports.
 */

export { assembleManual, ManualAssembleError, type AssembleManualResult, type AssembledBrick } from './assembleManual';
export { bakeShell, type ShellBakeReport, type ShellBakeResult } from './bakeShell';
export {
  flattenManualOps,
  flattenManualStepOps,
  formatManualIssues,
  isPrefabCategory,
  MANUAL_STEP_MAX_DEPTH,
  PREFAB_CATEGORIES,
  validateManual,
  type BrickManual,
  type BrickManualPrefabMeta,
  type ManualBrickOp,
  type ManualOp,
  type ManualStep,
  type ManualValidationIssue,
  type ManualValidationResult,
  type PrefabCategory,
} from './manualSchema';
export {
  formatLayersIssues,
  validateLayers,
  type BrickLayer,
  type BrickLayers,
  type LayerKind,
  type LayersValidationResult,
} from './layersSchema';
export { brickifyLayers, BrickifyError } from './brickifyLayers';
export {
  formatAssemblyIssues,
  validateAssembly,
  type AssemblyModule,
  type AssemblyValidationResult,
  type BrickAssembly,
} from './assemblySchema';
export { brickifyAssembly, type LoadLayersJson } from './brickifyAssembly';
export { manualToLandmark, type ManualLandmarkResult } from './manualToLandmark';
export {
  cellKey,
  envelopeHalfCells,
  gridMinToWorldCenter,
  isRotDeg,
  partFootprintPlates,
  rotatedFootprint,
  rotToYawRad,
  type RotDeg,
} from './partFootprint';
