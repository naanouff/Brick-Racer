/**
 * @file index.ts
 * @description Brick-lab manual editor public API (ED).
 */

export {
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
export { screenToStudHit, type StudHit } from './editorRay';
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

