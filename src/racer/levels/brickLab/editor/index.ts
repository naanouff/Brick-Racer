/**
 * @file index.ts
 * @description Brick-lab manual editor public API (ED).
 */

export {
  addEditorStep,
  addPartToActiveStepPartsList,
  buildOccupancy,
  createDefaultEditorStep,
  createEmptyEditorState,
  createEditorOpId,
  createEditorStepId,
  ensureActiveStepId,
  findOpAtCell,
  findTopOpAtStud,
  footprintCollides,
  moveEditorBrick,
  placeEditorBrick,
  placeEditorPrefab,
  pushUndo,
  redoEditor,
  removeEditorBrick,
  rotateEditorBrush,
  rotateSelectedBrick,
  setActiveStepId,
  stackHeightUnder,
  undoEditor,
  type EditorBrickOp,
  type EditorState,
  type EditorStepNode,
  type EditorTool,
  type PlacePrefabResult,
  type PrefabPlaceConflict,
} from './editorState';
export {
  placedQtyForStep,
  remainingForStep,
} from './stepPartsList';
export {
  addAssemblyToSet,
  checkpointSet,
  createSetSession,
  isValidSetId,
  listDirtyStems,
  makeSetAssemblyStem,
  markAssemblyDirty,
  setIdFromStem,
  switchAssembly,
  type CheckpointResult,
  type CheckpointWriteFn,
  type SetAssemblySlot,
  type SetSession,
} from './setSession';
export {
  assignActiveStepId,
  editorOpsToManualOps,
  editorStateToManual,
  editorStepsForAssembly,
  isValidManualStem,
  manualToEditorState,
  validateEditorManual,
} from './editorIo';
export {
  buildBomHierarchy,
  type BomEntry,
  type BomNode,
  type BomNodeKind,
} from './bomHierarchy';
export {
  BRICK_LAB_EDITOR_DRAFT_KEY,
  clearEditorDraft,
  loadEditorDraft,
  saveEditorDraft,
  type DraftStorage,
} from './editorDraft';
export { screenToStudHit, screenToStudRay, type StudHit, type StudRay } from './editorRay';
export {
  resolveSnapPlanePy,
  snapPlaneY,
  studGridBrushFromPart,
  studGridBrushWindow,
  studGridLineVertices,
  studGridMaskedVolume,
  studGridSegments,
  studGridVolume,
  worldToStudMin,
  STUD_GRID_ALPHA_FAR,
  STUD_GRID_ALPHA_NEAR,
  STUD_GRID_BRUSH_CELLS,
  STUD_GRID_ENTITY_NAME,
  STUD_GRID_LINE_RGB,
  STUD_GRID_MARGIN_PLATES,
  STUD_GRID_MARGIN_STUDS,
  STUD_GRID_SEED,
  STUD_GRID_Y_EPSILON,
  type SnapPlaneQuery,
  type SnapRay,
  type StudGridBrush,
  type StudGridSegment,
  type StudGridVolume,
  type StudMin,
} from './studGrid';
export {
  applyMcpCommand,
  mcpCommandNeedsSceneSync,
  type McpBrickSpec,
  type McpCommand,
  type McpHandlerContext,
  type McpResult,
} from './mcpCommands';
export {
  macroColumn,
  macroFillRect,
  macroRingOrDisc,
  macroWall,
  type MacroBrickSpec,
  type Vec3,
} from './mcpMacros';

