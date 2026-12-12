/**
 * @file partGeometry.ts
 * @description Name → selection geometry (BRICK-CG). Tenon (top) ≠ tube (underside).
 */

import type { BrickPartCategory, BrickPartDef, PartGeometry, PartGeometryKind, PartStud, PartTube } from './types';
import { BRICK_PART_CATEGORIES, PART_GEOMETRY_KINDS, PART_STUDS, PART_TUBES } from './types';

const SLOPE_ANGLES = new Set([18, 30, 33, 45, 65, 75]);

const FALLBACK: PartGeometry = { kind: 'other', stud: 'solid', tube: 'none' };

export const FIND_PARTS_LIMIT = 40;

export type FindPartsQuery = {
  stud?: PartStud;
  tube?: PartTube;
  /** Stud span [sx, sz], order-free. */
  span?: readonly [number, number];
  /** `plate` = 1 plate tall, `brick` = 3. */
  height?: 'plate' | 'brick';
  kind?: PartGeometryKind;
  angle?: number;
  inverted?: boolean;
  opening?: boolean;
  corner?: boolean;
  sideStuds?: boolean;
  category?: BrickPartCategory;
  query?: string;
};

export type ListedPart = {
  id: string;
  name: string;
  footprint: BrickPartDef['footprint'];
  category: BrickPartCategory;
  ldrawId: string | null;
  source: 'seed' | 'staging';
  geometry: PartGeometry;
};

function kindOf(name: string): PartGeometryKind {
  if (/\b(windscreen|windshield|window|glass)\b/i.test(name)) return 'window';
  if (/\b(tyre|tire|wheel)\b/i.test(name)) return 'wheel';
  if (/\bhinge\b/i.test(name)) return 'hinge';
  if (/\barch\b/i.test(name)) return 'arch';
  if (/\bcone\b/i.test(name)) return 'cone';
  if (/\b(dish|radar)\b/i.test(name)) return 'dish';
  if (/\bslope\b/i.test(name) && /\bcurved\b/i.test(name)) return 'curve';
  if (/\bslope\b/i.test(name)) return 'slope';
  if (/\b(round|macaroni)\b/i.test(name)) return 'round';
  if (/\bcorner\b/i.test(name)) return 'corner';
  if (/\b(brick|plate|tile)\b/i.test(name)) return 'box';
  return 'other';
}

function studOf(name: string): PartStud {
  if (/\bhollow studs?\b/i.test(name) || /\bopen studs?\b/i.test(name)) return 'hollow';
  if (/\btile\b/i.test(name)) return 'none';
  return 'solid';
}

/** First `N x M` stud pair, ignoring a `with N x M Hole` clause. */
function studSpan(name: string): readonly [number, number] | null {
  const stripped = name.replace(/\bwith\s+\d+\s*x\s*\d+\s+holes?\b/gi, ' ');
  const match = stripped.match(/(\d+)\s*x\s*(\d+)/i);
  if (!match) return null;
  return [Number(match[1]), Number(match[2])];
}

function tubeOf(name: string): PartTube {
  if (/\bpin\b/i.test(name) || /\bsolid\b/i.test(name)) return 'solid';
  const span = studSpan(name);
  if (!span) return 'none';
  const min = Math.min(span[0], span[1]);
  const max = Math.max(span[0], span[1]);
  // 1×N tiles still carry a tube; 1-wide bricks and plates do not.
  if (/\btile\b/i.test(name)) return max >= 2 ? 'hollow' : 'none';
  if (/\b(plate|brick)\b/i.test(name) && min >= 2) return 'hollow';
  return 'none';
}

export function geometryFromName(name: string): PartGeometry {
  const text = name.trim();
  if (!text) return { ...FALLBACK };

  const kind = kindOf(text);
  const geometry: PartGeometry = {
    kind,
    stud: studOf(text),
    tube: tubeOf(text),
  };

  if (kind === 'slope' || kind === 'curve') {
    const angle = text.match(/\b(18|30|33|45|65|75)\b/);
    if (angle) {
      const value = Number(angle[1]);
      if (SLOPE_ANGLES.has(value)) geometry.angle = value;
    }
  }
  if (/\binverted\b/i.test(text)) geometry.inverted = true;
  if (/\bholes?\b/i.test(text)) geometry.opening = true;
  if (/\b(corner|macaroni)\b/i.test(text)) geometry.corner = true;
  if (/\bstuds? on (?:one )?side\b/i.test(text)) geometry.sideStuds = true;
  if (/\bjumper\b/i.test(text)) geometry.jumper = true;
  return geometry;
}

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}

/** Reject unknown filter values. Absent fields are unrestricted. */
export function findPartsQueryError(raw: FindPartsQuery): string | null {
  if (raw.stud !== undefined && !isOneOf(raw.stud, PART_STUDS)) return 'stud invalide';
  if (raw.tube !== undefined && !isOneOf(raw.tube, PART_TUBES)) return 'tube invalide';
  if (raw.kind !== undefined && !isOneOf(raw.kind, PART_GEOMETRY_KINDS)) return 'kind invalide';
  if (raw.height !== undefined && raw.height !== 'plate' && raw.height !== 'brick') {
    return 'height invalide';
  }
  if (raw.category !== undefined && !isOneOf(raw.category, BRICK_PART_CATEGORIES)) {
    return 'category invalide';
  }
  if (raw.span !== undefined) {
    const [a, b] = raw.span;
    if (!Number.isInteger(a) || !Number.isInteger(b) || a <= 0 || b <= 0) return 'span invalide';
  }
  if (raw.angle !== undefined && !Number.isFinite(raw.angle)) return 'angle invalide';
  for (const flag of ['inverted', 'opening', 'corner', 'sideStuds'] as const) {
    if (raw[flag] !== undefined && typeof raw[flag] !== 'boolean') return `${flag} invalide`;
  }
  if (raw.query !== undefined && typeof raw.query !== 'string') return 'query invalide';
  return null;
}

function spanMatches(footprint: readonly [number, number, number], span: readonly [number, number]): boolean {
  const [sx, , sz] = footprint;
  const [a, b] = span;
  return (sx === a && sz === b) || (sx === b && sz === a);
}

function flagMatches(actual: boolean | undefined, expected: boolean | undefined): boolean {
  if (expected === undefined) return true;
  return Boolean(actual) === expected;
}

export function partMatchesFindQuery(part: BrickPartDef, query: FindPartsQuery): boolean {
  const geometry = part.geometry ?? geometryFromName(part.name);
  if (query.stud !== undefined && geometry.stud !== query.stud) return false;
  if (query.tube !== undefined && geometry.tube !== query.tube) return false;
  if (query.kind !== undefined && geometry.kind !== query.kind) return false;
  if (query.angle !== undefined && geometry.angle !== query.angle) return false;
  if (!flagMatches(geometry.inverted, query.inverted)) return false;
  if (!flagMatches(geometry.opening, query.opening)) return false;
  if (!flagMatches(geometry.corner, query.corner)) return false;
  if (!flagMatches(geometry.sideStuds, query.sideStuds)) return false;
  if (query.category !== undefined && part.category !== query.category) return false;
  if (query.span !== undefined && !spanMatches(part.footprint, query.span)) return false;
  if (query.height === 'plate' && part.footprint[1] !== 1) return false;
  if (query.height === 'brick' && part.footprint[1] !== 3) return false;
  if (query.query !== undefined && query.query.trim() !== '') {
    const q = query.query.trim().toLowerCase();
    if (!part.id.toLowerCase().includes(q) && !part.name.toLowerCase().includes(q)) return false;
  }
  return true;
}

export function findCatalogParts(
  parts: readonly BrickPartDef[],
  query: FindPartsQuery,
  limit = FIND_PARTS_LIMIT
): { parts: BrickPartDef[]; truncated: boolean } {
  const matched = parts
    .filter((part) => partMatchesFindQuery(part, query))
    .sort((a, b) => a.id.localeCompare(b.id));
  return {
    parts: matched.slice(0, limit),
    truncated: matched.length > limit,
  };
}
