/**
 * @file setSession.ts
 * @description Multi-assembly set session + checkpoint (KE4).
 */

import type { EditorState } from './editorState';

export type SetAssemblySlot = {
  stem: string;
  title: string;
  dirty: boolean;
  /** In-memory editor when loaded / dirty; may be null if only listed. */
  state: EditorState | null;
};

export type SetSession = {
  setId: string;
  activeStem: string | null;
  assemblies: SetAssemblySlot[];
};

const SET_STEM_RE = /^[a-z0-9]+(?:-[a-z0-9-]+)?$/i;

export function isValidSetId(setId: string): boolean {
  return /^[a-z0-9]+$/i.test(setId);
}

/** Infer set id from stem `31105-toy-store` → `31105`. */
export function setIdFromStem(stem: string): string | null {
  const m = /^([a-z0-9]+)-/i.exec(stem);
  return m ? m[1]! : null;
}

export function makeSetAssemblyStem(setId: string, slug: string): string {
  const cleanSlug = slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${setId}-${cleanSlug || 'assembly'}`;
}

export function createSetSession(setId: string): SetSession {
  if (!isValidSetId(setId)) {
    throw new Error(`invalid setId: ${setId}`);
  }
  return { setId, activeStem: null, assemblies: [] };
}

export function addAssemblyToSet(
  session: SetSession,
  input: { stem: string; title: string; state?: EditorState | null; dirty?: boolean }
): SetAssemblySlot {
  if (!SET_STEM_RE.test(input.stem) || !input.stem.startsWith(`${session.setId}-`)) {
    throw new Error(`stem must start with ${session.setId}-`);
  }
  const existing = session.assemblies.find((a) => a.stem === input.stem);
  if (existing) {
    if (input.state !== undefined) existing.state = input.state;
    if (input.title) existing.title = input.title;
    if (input.dirty != null) existing.dirty = input.dirty;
    return existing;
  }
  const slot: SetAssemblySlot = {
    stem: input.stem,
    title: input.title,
    dirty: Boolean(input.dirty),
    state: input.state ?? null,
  };
  session.assemblies.push(slot);
  if (!session.activeStem) session.activeStem = slot.stem;
  return slot;
}

export function markAssemblyDirty(session: SetSession, stem: string): boolean {
  const slot = session.assemblies.find((a) => a.stem === stem);
  if (!slot) return false;
  slot.dirty = true;
  return true;
}

export function switchAssembly(session: SetSession, stem: string): boolean {
  if (!session.assemblies.some((a) => a.stem === stem)) return false;
  session.activeStem = stem;
  return true;
}

export function listDirtyStems(session: SetSession): string[] {
  return session.assemblies.filter((a) => a.dirty).map((a) => a.stem);
}

export type CheckpointWriteFn = (stem: string, state: EditorState) => Promise<boolean> | boolean;

export type CheckpointResult = {
  saved: string[];
  failed: string[];
};

/** Persist every dirty assembly that has an in-memory state. */
export async function checkpointSet(
  session: SetSession,
  writeFn: CheckpointWriteFn
): Promise<CheckpointResult> {
  const saved: string[] = [];
  const failed: string[] = [];
  for (const slot of session.assemblies) {
    if (!slot.dirty || !slot.state) continue;
    try {
      const ok = await writeFn(slot.stem, slot.state);
      if (ok) {
        slot.dirty = false;
        saved.push(slot.stem);
      } else {
        failed.push(slot.stem);
      }
    } catch {
      failed.push(slot.stem);
    }
  }
  return { saved, failed };
}
