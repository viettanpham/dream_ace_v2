import mapNamesData from '../data/mapNames.json';
import {
  DEFAULT_BASE_TYPE_META,
  getBuiltInMapPack,
  validateMapPack,
} from '../data/maps';
import { resolveEnemyFactionName } from './enemyFaction';
import {
  MAX_UNITS_PER_SIDE_CEILING,
  MIN_UNITS_PER_SIDE,
} from './battleSize';
import {
  ALL_BASE_TYPES,
  getBaseTypeRow,
  sanitizeBaseTypesConfig,
  type BaseTypesConfigInput,
} from './baseTypes';
import type {
  BaseFaction,
  BaseType,
  BaseTypeRow,
  CustomBaseTypeRow,
  Language,
  MapBounds,
  MapLaneDefinition,
  MapPackDefinition,
  SectorDefinition,
} from '../types/game';

export const MIN_GENERATED_BASES = 12;
export const MAX_GENERATED_BASES = 50;
export const DEFAULT_GENERATED_BASES = 20;
export const DEFAULT_WORLD_GEN_GATE_COUNT = 6;
export const DEFAULT_WORLD_GEN_GATE_MAX_PCT = 20;

export interface MapNameSetData {
  label: string;
  ally: string[];
  enemy: string[];
  neutral: string[];
  types?: Partial<Record<BaseType, string[]>>;
}

const RAW_NAME_SETS = (
  mapNamesData as {
    defaultSetId?: string;
    sets: Record<string, MapNameSetData>;
  }
).sets;

export const DEFAULT_MAP_NAME_SET_ID =
  (mapNamesData as { defaultSetId?: string }).defaultSetId ??
  Object.keys(RAW_NAME_SETS)[0] ??
  'ace_online';

export const MAP_NAME_SETS: ReadonlyArray<{ id: string; label: string }> =
  Object.entries(RAW_NAME_SETS).map(([id, entry]) => ({
    id,
    label: entry.label,
  }));

export function getEnemyBaseNamePool(nameSetId?: string): string[] {
  const resolvedSetId =
    nameSetId && RAW_NAME_SETS[nameSetId]
      ? nameSetId
      : DEFAULT_MAP_NAME_SET_ID;
  const activeSet =
    RAW_NAME_SETS[resolvedSetId] ?? RAW_NAME_SETS[DEFAULT_MAP_NAME_SET_ID];
  const list = activeSet?.enemy;
  return Array.isArray(list) ? [...list] : [];
}

export interface GenerateMapPackOptions {
  nodeCount: number;
  seed: string;
  lang?: Language;
  nameSetId?: string;
  alliedCapitalName?: string;
  enemyCapitalName?: string;
  enemyFactionName?: string;
  enemyNamePool?: readonly string[];
  startLayers?: number;
  gateCount?: number;
  gateMaxPct?: number;
  baseTypesCfg?: BaseTypesConfigInput;
}

export interface GateCountPlan {
  requested: number;
  maxPct: number;
  maxByPct: number;
  effective: number;
  clampedByPct: boolean;
}

export function computeEffectiveGateCount(
  totalBases: number,
  gateCount?: number,
  gateMaxPct?: number
): GateCountPlan {
  const safeTotal = clampGeneratedNodeCount(totalBases);
  const requested =
    typeof gateCount === 'number' && Number.isFinite(gateCount)
      ? Math.max(0, Math.min(999_999_999, Math.floor(gateCount)))
      : DEFAULT_WORLD_GEN_GATE_COUNT;
  const maxPct =
    typeof gateMaxPct === 'number' && Number.isFinite(gateMaxPct)
      ? Math.max(0, Math.min(100, gateMaxPct))
      : DEFAULT_WORLD_GEN_GATE_MAX_PCT;
  const maxByPct = Math.floor((safeTotal * maxPct) / 100);
  const maxNonCapital = Math.max(0, safeTotal - 2);
  const effective = Math.max(0, Math.min(requested, maxByPct, maxNonCapital));
  return {
    requested,
    maxPct,
    maxByPct,
    effective,
    clampedByPct: requested > maxByPct && effective < requested,
  };
}

interface WeightedTypeCandidate {
  baseType: BaseType;
  baseTypeVariant?: string;
  weight: number;
  row: BaseTypeRow | CustomBaseTypeRow;
}

function pickWeightedTypeForZone(
  zone: 'near' | 'mid',
  hop: number,
  typesCfg: ReturnType<typeof sanitizeBaseTypesConfig>,
  rng: () => number
): { baseType: BaseType; baseTypeVariant?: string } {
  const candidates: WeightedTypeCandidate[] = [];
  let totalWeight = 0;

  for (const bt of ALL_BASE_TYPES) {
    if (bt === 'capital') continue;
    const row = typesCfg.rows[bt];
    const w = Math.max(0, zone === 'near' ? row.genWeightNear : row.genWeightMid);
    if (w > 0) {
      candidates.push({ baseType: bt, weight: w, row });
      totalWeight += w;
    }
  }

  for (const cRow of typesCfg.customRows ?? []) {
    if (cRow.roleOf === 'capital') continue;
    const w = Math.max(0, zone === 'near' ? cRow.genWeightNear : cRow.genWeightMid);
    if (w > 0) {
      candidates.push({
        baseType: cRow.roleOf,
        baseTypeVariant: cRow.id,
        weight: w,
        row: cRow,
      });
      totalWeight += w;
    }
  }

  if (totalWeight > 0 && candidates.length > 0) {
    let roll = rng() * totalWeight;
    for (const cand of candidates) {
      roll -= cand.weight;
      if (roll <= 0) {
        return {
          baseType: cand.baseType,
          ...(cand.baseTypeVariant ? { baseTypeVariant: cand.baseTypeVariant } : {}),
        };
      }
    }
    const last = candidates[candidates.length - 1];
    return {
      baseType: last.baseType,
      ...(last.baseTypeVariant ? { baseTypeVariant: last.baseTypeVariant } : {}),
    };
  }

  // Fallback when all weights in this zone are 0: legacy pools
  const fallbackPool: BaseType[] =
    zone === 'near'
      ? hop === 1
        ? ['outpost', 'colony', 'outpost', 'relay']
        : ['outpost', 'colony', 'relay']
      : ['fortress', 'shipyard'];
  return {
    baseType: fallbackPool[Math.floor(rng() * fallbackPool.length)] ?? 'outpost',
  };
}

export interface StartLayersSummary {
  perLayer: number[];
  allied: number;
  total: number;
  maxLayers: number;
  clamped: boolean;
}

export function sanitizeStartLayers(raw: unknown, fallback = 0): number {
  const safeFallback =
    typeof fallback === 'number' && Number.isFinite(fallback)
      ? Math.max(0, Math.floor(fallback))
      : 0;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return safeFallback;
  }
  return Math.max(0, Math.floor(raw));
}

function toRomanNumeral(num: number): string {
  const table: Array<[number, string]> = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rem = Math.max(1, Math.floor(num));
  let out = '';
  for (const [val, sym] of table) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

export function buildNameTagMap(
  nameSet: Pick<MapNameSetData, 'types'>
): Map<string, BaseType> {
  const map = new Map<string, BaseType>();
  const types = nameSet.types;
  if (!types) return map;
  for (const [typeKey, names] of Object.entries(types)) {
    if (!Array.isArray(names)) continue;
    for (const n of names) {
      if (typeof n === 'string' && n.length > 0 && !map.has(n)) {
        map.set(n, typeKey as BaseType);
      }
    }
  }
  return map;
}

export function pickBaseNameForType(opts: {
  nameSet: Pick<MapNameSetData, 'ally' | 'enemy' | 'neutral' | 'types'>;
  tagByName?: Map<string, BaseType>;
  poolOrder: ReadonlyArray<'ally' | 'enemy' | 'neutral'>;
  baseType: BaseType;
  usedNames: Set<string>;
  rng: () => number;
  fallbackNum?: number;
}): string {
  const { nameSet, poolOrder, baseType, usedNames, rng, fallbackNum = 1 } = opts;
  const tagByName = opts.tagByName ?? buildNameTagMap(nameSet);
  const pickFrom = (candidates: string[]): string | null => {
    if (candidates.length === 0) return null;
    const idx = Math.floor(rng() * candidates.length);
    return candidates[idx] ?? candidates[0];
  };

  const primaryKey = poolOrder[0] ?? 'neutral';
  const primaryPool = nameSet[primaryKey] ?? [];

  // 1. Unused name of primary pool P tagged T
  const primaryTagged = primaryPool.filter(
    (n) => !usedNames.has(n) && tagByName.get(n) === baseType
  );
  const pickedTagged = pickFrom(primaryTagged);
  if (pickedTagged) return pickedTagged;

  // 2. Else unused untagged or other-type name of primary pool P
  const primaryUntagged = primaryPool.filter(
    (n) => !usedNames.has(n) && !tagByName.has(n)
  );
  const pickedUntagged = pickFrom(primaryUntagged);
  if (pickedUntagged) return pickedUntagged;

  const primaryOtherType = primaryPool.filter(
    (n) => !usedNames.has(n) && tagByName.get(n) !== baseType
  );
  const pickedOtherType = pickFrom(primaryOtherType);
  if (pickedOtherType) return pickedOtherType;

  // 3. Else other pools (same-type tags first, then untagged / any)
  const otherKeys = poolOrder.slice(1);
  for (const key of otherKeys) {
    const pool = nameSet[key] ?? [];
    const matched = pool.filter(
      (n) => !usedNames.has(n) && tagByName.get(n) === baseType
    );
    const picked = pickFrom(matched);
    if (picked) return picked;
  }
  for (const key of otherKeys) {
    const pool = nameSet[key] ?? [];
    const untagged = pool.filter((n) => !usedNames.has(n) && !tagByName.has(n));
    const pickedUntag = pickFrom(untagged);
    if (pickedUntag) return pickedUntag;

    const anyUnused = pool.filter((n) => !usedNames.has(n));
    const pickedAny = pickFrom(anyUnused);
    if (pickedAny) return pickedAny;
  }

  // 4. Else "<name> II" Roman numeral fallback
  const allBaseNames = [...nameSet.ally, ...nameSet.neutral, ...nameSet.enemy];
  const fallbackBases = [
    ...allBaseNames.filter((n) => tagByName.get(n) === baseType),
    ...allBaseNames.filter((n) => tagByName.get(n) !== baseType),
  ];
  for (let suffix = 2; suffix < 100; suffix += 1) {
    const roman = toRomanNumeral(suffix);
    for (const base of fallbackBases) {
      const candidate = `${base} ${roman}`;
      if (!usedNames.has(candidate)) {
        return candidate;
      }
    }
  }

  return `Base ${fallbackNum}`;
}

export function hashSeed(seedText: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedText.length; i += 1) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(initialSeed: number): () => number {
  let a = initialSeed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clampGeneratedNodeCount(raw: number): number {
  if (!Number.isFinite(raw)) return DEFAULT_GENERATED_BASES;
  return Math.max(
    MIN_GENERATED_BASES,
    Math.min(MAX_GENERATED_BASES, Math.round(raw))
  );
}

export function normalizeSeedText(raw: string): string {
  const trimmed = String(raw ?? '').trim();
  return trimmed.length > 0 ? trimmed : 'KESTREL';
}

export function computeGeneratedMapBounds(nodeCount: number): MapBounds {
  const count = clampGeneratedNodeCount(nodeCount);
  const scale = Math.sqrt(count / 6);
  return {
    width: Math.round(840 * scale),
    height: Math.round(310 * scale),
  };
}

interface Pt {
  x: number;
  y: number;
}

function distSq(a: Pt, b: Pt): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function dist(a: Pt, b: Pt): number {
  return Math.sqrt(distSq(a, b));
}

function orient(a: Pt, b: Pt, c: Pt): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function onSegment(a: Pt, b: Pt, p: Pt): boolean {
  return (
    Math.abs(orient(a, b, p)) < 1e-6 &&
    p.x >= Math.min(a.x, b.x) - 1e-6 &&
    p.x <= Math.max(a.x, b.x) + 1e-6 &&
    p.y >= Math.min(a.y, b.y) - 1e-6 &&
    p.y <= Math.max(a.y, b.y) + 1e-6
  );
}

function pointToSegmentDist(p: Pt, a: Pt, b: Pt): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 1e-9) return dist(p, a);
  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq)
  );
  const projX = a.x + t * abx;
  const projY = a.y + t * aby;
  return Math.hypot(p.x - projX, p.y - projY);
}

/**
 * Checks whether segment (a, b) intersects or overlaps segment (c, d).
 * Shared endpoints are allowed ONLY if the two segments do not overlap collinearly.
 */
export function doSegmentsCross(
  a: Pt,
  b: Pt,
  c: Pt,
  d: Pt,
  shareAOrB: boolean
): boolean {
  if (shareAOrB) {
    // Check if collinearly overlapping from the shared endpoint
    const o1 = orient(a, b, c);
    const o2 = orient(a, b, d);
    if (Math.abs(o1) < 1e-6 && Math.abs(o2) < 1e-6) {
      // Same line: overlap iff non-shared endpoint projects onto the other segment
      const overlap =
        (onSegment(a, b, c) && !(c.x === a.x && c.y === a.y) && !(c.x === b.x && c.y === b.y)) ||
        (onSegment(a, b, d) && !(d.x === a.x && d.y === a.y) && !(d.x === b.x && d.y === b.y)) ||
        (onSegment(c, d, a) && !(a.x === c.x && a.y === c.y) && !(a.x === d.x && a.y === d.y)) ||
        (onSegment(c, d, b) && !(b.x === c.x && b.y === c.y) && !(b.x === d.x && b.y === d.y));
      return overlap;
    }
    return false;
  }

  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);

  if (
    ((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) &&
    ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))
  ) {
    return true;
  }

  if (onSegment(a, b, c)) return true;
  if (onSegment(a, b, d)) return true;
  if (onSegment(c, d, a)) return true;
  if (onSegment(c, d, b)) return true;

  return false;
}

export function generateMapPack(
  opts: GenerateMapPackOptions
): MapPackDefinition {
  const count = clampGeneratedNodeCount(opts.nodeCount);
  const cleanSeed = normalizeSeedText(opts.seed);
  const lang: Language = opts.lang === 'en' ? 'en' : 'vi';
  const rng = mulberry32(hashSeed(`${cleanSeed}::${count}`));
  const bounds = computeGeneratedMapBounds(count);

  const builtIn = getBuiltInMapPack();
  const tplByType = new Map<BaseType, SectorDefinition>();
  for (const node of builtIn.nodes) {
    if (!tplByType.has(node.baseType)) {
      tplByType.set(node.baseType, node);
    }
  }

  // 1. Place 'start' on the left edge, and remaining N-1 nodes in a jittered grid
  const padX = 65;
  const padY = 48;
  const startPos: Pt = {
    x: Math.round(padX + rng() * 14),
    y: Math.round(bounds.height * (0.4 + rng() * 0.2)),
  };

  const xMin = padX + 95;
  const xMax = bounds.width - padX;
  const yMin = padY;
  const yMax = bounds.height - padY;
  const innerW = Math.max(120, xMax - xMin);
  const innerH = Math.max(100, yMax - yMin);
  const aspect = innerW / innerH;

  const restCount = count - 1;
  let rows = Math.max(2, Math.round(Math.sqrt(restCount / aspect)));
  let cols = Math.ceil(restCount / rows);
  while (cols * rows < restCount) {
    cols += 1;
  }

  const cells: Array<{ c: number; r: number }> = [];
  for (let c = 0; c < cols; c += 1) {
    for (let r = 0; r < rows; r += 1) {
      cells.push({ c, r });
    }
  }
  for (let i = cells.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }

  const cellW = innerW / cols;
  const cellH = innerH / rows;
  const positions: Pt[] = [startPos];
  for (let i = 0; i < restCount; i += 1) {
    const cell = cells[i];
    const rawX = xMin + (cell.c + 0.22 + rng() * 0.56) * cellW;
    const rawY = yMin + (cell.r + 0.22 + rng() * 0.56) * cellH;
    positions.push({
      x: Math.max(padX, Math.min(bounds.width - padX, Math.round(rawX))),
      y: Math.max(padY, Math.min(bounds.height - padY, Math.round(rawY))),
    });
  }

  // 2. Build connected, non-crossing planar graph with 2-3 nearest-neighbour lanes
  const edges: Array<[number, number]> = [];
  const adjIdx: number[][] = Array.from({ length: count }, () => []);
  const edgeKeys = new Set<string>();

  const hasEdge = (u: number, v: number): boolean => {
    const key = u < v ? `${u}:${v}` : `${v}:${u}`;
    return edgeKeys.has(key);
  };

  const canAddEdge = (
    u: number,
    v: number,
    minNodeClearance: number
  ): boolean => {
    if (u === v || hasEdge(u, v)) return false;
    const pu = positions[u];
    const pv = positions[v];

    for (const [a, b] of edges) {
      const share = a === u || a === v || b === u || b === v;
      if (doSegmentsCross(pu, pv, positions[a], positions[b], share)) {
        return false;
      }
    }

    if (minNodeClearance > 0) {
      for (let k = 0; k < count; k += 1) {
        if (k === u || k === v) continue;
        if (pointToSegmentDist(positions[k], pu, pv) < minNodeClearance) {
          return false;
        }
      }
    }
    return true;
  };

  const addEdge = (u: number, v: number) => {
    const key = u < v ? `${u}:${v}` : `${v}:${u}`;
    edgeKeys.add(key);
    edges.push([u, v]);
    adjIdx[u].push(v);
    adjIdx[v].push(u);
  };

  // All pairs sorted by Euclidean distance
  const pairs: Array<{ u: number; v: number; d: number }> = [];
  for (let u = 0; u < count; u += 1) {
    for (let v = u + 1; v < count; v += 1) {
      pairs.push({ u, v, d: distSq(positions[u], positions[v]) });
    }
  }
  pairs.sort((a, b) => a.d - b.d);

  // Union-Find for spanning tree (Pass 1)
  const parent = Array.from({ length: count }, (_, i) => i);
  const find = (x: number): number => {
    let r = x;
    while (parent[r] !== r) r = parent[r];
    while (parent[x] !== r) {
      const nx = parent[x];
      parent[x] = r;
      x = nx;
    }
    return r;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[ra] = rb;
  };

  for (const p of pairs) {
    if (find(p.u) !== find(p.v) && canAddEdge(p.u, p.v, 14)) {
      addEdge(p.u, p.v);
      union(p.u, p.v);
    }
  }
  // Fallback connectivity pass without clearance threshold (only non-crossing)
  for (const p of pairs) {
    if (find(p.u) !== find(p.v) && canAddEdge(p.u, p.v, 0)) {
      addEdge(p.u, p.v);
      union(p.u, p.v);
    }
  }

  // Pass 2a: ensure start (node 0) has 2-3 neighbours
  const startTargetDeg = rng() < 0.45 ? 2 : 3;
  const startNeighborsSorted = Array.from({ length: count - 1 }, (_, i) => i + 1).sort(
    (a, b) => distSq(positions[0], positions[a]) - distSq(positions[0], positions[b])
  );
  for (const clearance of [14, 0]) {
    if (adjIdx[0].length >= startTargetDeg) break;
    for (const nb of startNeighborsSorted) {
      if (adjIdx[0].length >= startTargetDeg) break;
      if (canAddEdge(0, nb, clearance)) {
        addEdge(0, nb);
      }
    }
  }

  // Pass 2b: augment remaining nodes toward 2-3 nearest non-crossing neighbours
  for (let u = 1; u < count; u += 1) {
    const targetDeg = rng() < 0.55 ? 2 : 3;
    if (adjIdx[u].length >= targetDeg) continue;

    const nearest = Array.from({ length: count }, (_, v) => v)
      .filter((v) => v !== u && v !== 0)
      .sort(
        (a, b) =>
          distSq(positions[u], positions[a]) - distSq(positions[u], positions[b])
      )
      .slice(0, Math.min(8, count - 1));

    // Prefer targets with degree < 4 first, then relax
    for (const maxOtherDeg of [3, 4]) {
      if (adjIdx[u].length >= targetDeg) break;
      for (const v of nearest) {
        if (adjIdx[u].length >= targetDeg) break;
        if (adjIdx[v].length > maxOtherDeg) continue;
        if (canAddEdge(u, v, 14)) {
          addEdge(u, v);
        }
      }
    }
  }

  // 3. BFS hop distances from start (node 0)
  const hops = new Array<number>(count).fill(999);
  hops[0] = 0;
  const bfsQueue: number[] = [0];
  while (bfsQueue.length > 0) {
    const cur = bfsQueue.shift()!;
    for (const next of adjIdx[cur]) {
      if (hops[next] > hops[cur] + 1) {
        hops[next] = hops[cur] + 1;
        bfsQueue.push(next);
      }
    }
  }
  const maxHop = Math.max(1, ...hops);

  // Order non-start nodes cleanly by (hop, x, y) for gen_01.. ids
  const sortedIndices = Array.from({ length: count }, (_, i) => i).sort((a, b) => {
    if (a === 0) return -1;
    if (b === 0) return 1;
    if (hops[a] !== hops[b]) return hops[a] - hops[b];
    if (positions[a].x !== positions[b].x) return positions[a].x - positions[b].x;
    return positions[a].y - positions[b].y;
  });

  const nodeIdByOrigIdx = new Array<string>(count);
  const displayNumberByOrigIdx = new Array<number>(count);
  sortedIndices.forEach((origIdx, orderPos) => {
    displayNumberByOrigIdx[origIdx] = orderPos + 1;
    if (origIdx === 0) {
      nodeIdByOrigIdx[origIdx] = 'start';
    } else {
      nodeIdByOrigIdx[origIdx] = `gen_${String(orderPos).padStart(2, '0')}`;
    }
  });

  // 4. Strictly 2 capitals: start (node 0, allied) & single farthest node (hostile)
  const enemyCapitalIdx = sortedIndices
    .filter((idx) => idx !== 0)
    .sort((a, b) => {
      if (hops[b] !== hops[a]) return hops[b] - hops[a];
      if (positions[b].x !== positions[a].x) return positions[b].x - positions[a].x;
      return positions[b].y - positions[a].y;
    })[0];

  // Secondary BFS distances from the enemy capital for pooled base naming
  const hopsFromEnemyCap = new Array<number>(count).fill(999);
  hopsFromEnemyCap[enemyCapitalIdx] = 0;
  const enemyBfsQueue: number[] = [enemyCapitalIdx];
  while (enemyBfsQueue.length > 0) {
    const cur = enemyBfsQueue.shift()!;
    for (const next of adjIdx[cur]) {
      if (hopsFromEnemyCap[next] > hopsFromEnemyCap[cur] + 1) {
        hopsFromEnemyCap[next] = hopsFromEnemyCap[cur] + 1;
        enemyBfsQueue.push(next);
      }
    }
  }

  // 5. Assign factions: start = allied, startLayers (clamped >=1 buffer before enemy capital)
  const requestedStartLayers = sanitizeStartLayers(opts.startLayers, 0);
  const maxAllowedStartLayers = Math.max(0, hops[enemyCapitalIdx] - 2);
  const effectiveStartLayers =
    requestedStartLayers > 0
      ? Math.min(requestedStartLayers, maxAllowedStartLayers)
      : 0;

  const factions = new Array<BaseFaction>(count);
  let firstHostileNeighbourIdx: number | null = null;
  let raidTargetIdx: number | null = null;
  let raidFromIdx: number | null = null;

  if (effectiveStartLayers === 0) {
    factions[0] = 'allied';

    const startNeighbours = [...adjIdx[0]];
    startNeighbours.forEach((nbIdx, idx) => {
      if (idx === 0) {
        factions[nbIdx] = 'hostile';
        firstHostileNeighbourIdx = nbIdx;
      } else {
        factions[nbIdx] = rng() < 0.5 ? 'neutral' : 'hostile';
        if (factions[nbIdx] === 'hostile' && firstHostileNeighbourIdx === null) {
          firstHostileNeighbourIdx = nbIdx;
        }
      }
    });

    for (let i = 1; i < count; i += 1) {
      if (factions[i]) continue;
      if (i === enemyCapitalIdx) {
        factions[i] = 'hostile';
      } else {
        factions[i] = rng() < 0.25 ? 'neutral' : 'hostile';
      }
    }

    if (firstHostileNeighbourIdx !== null) {
      raidTargetIdx = 0;
      raidFromIdx = firstHostileNeighbourIdx;
    }
  } else {
    for (let i = 0; i < count; i += 1) {
      if (hops[i] <= effectiveStartLayers) {
        factions[i] = 'allied';
      }
    }

    const bufferRingIndices = sortedIndices.filter(
      (idx) => hops[idx] === effectiveStartLayers + 1
    );
    bufferRingIndices.forEach((nbIdx, idx) => {
      if (idx === 0) {
        factions[nbIdx] = 'hostile';
      } else {
        factions[nbIdx] = rng() < 0.5 ? 'neutral' : 'hostile';
      }
    });

    for (let i = 1; i < count; i += 1) {
      if (factions[i]) continue;
      if (i === enemyCapitalIdx) {
        factions[i] = 'hostile';
      } else {
        factions[i] = rng() < 0.25 ? 'neutral' : 'hostile';
      }
    }

    for (const bufIdx of bufferRingIndices) {
      if (factions[bufIdx] !== 'hostile') continue;
      const adjAlliedOuter = adjIdx[bufIdx].find(
        (u) => hops[u] === effectiveStartLayers && factions[u] === 'allied'
      );
      if (adjAlliedOuter !== undefined) {
        raidFromIdx = bufIdx;
        raidTargetIdx = adjAlliedOuter;
        break;
      }
    }
  }

  // 6. Pick random gate_station positions (seeded rng, any non-capital) & weighted baseTypes
  const typesCfg = sanitizeBaseTypesConfig(opts.baseTypesCfg);
  const gatePlan = computeEffectiveGateCount(count, opts.gateCount, opts.gateMaxPct);
  const nonCapitalIndices = sortedIndices.filter(
    (idx) => idx !== 0 && idx !== enemyCapitalIdx
  );
  const gateIndices = new Set<number>();
  if (gatePlan.effective > 0 && nonCapitalIndices.length > 0) {
    const gatePool = [...nonCapitalIndices];
    for (let i = gatePool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [gatePool[i], gatePool[j]] = [gatePool[j], gatePool[i]];
    }
    for (let k = 0; k < Math.min(gatePlan.effective, gatePool.length); k += 1) {
      gateIndices.add(gatePool[k]);
    }
  }

  const maxCapitalLevel = Math.min(
    14,
    Math.max(10, Math.round(10 + ((count - 12) / 38) * 4))
  );

  const nodes: SectorDefinition[] = sortedIndices.map((origIdx) => {
    const hop = hops[origIdx];
    const rel = maxHop > 1 ? hop / maxHop : 1;
    let baseType: BaseType;
    let baseTypeVariant: string | undefined;
    let baseLevel: number;

    if (origIdx === 0) {
      baseType = 'capital';
      baseLevel = 1;
    } else if (origIdx === enemyCapitalIdx) {
      baseType = 'capital';
      baseLevel = maxCapitalLevel;
    } else if (gateIndices.has(origIdx)) {
      baseType = 'gate_station';
      if (hop === 1 || rel <= 0.42) {
        baseLevel = Math.max(
          1,
          Math.min(4, Math.round(1 + rel * 5 + (hop > 1 && rng() < 0.5 ? 1 : 0)))
        );
      } else {
        baseLevel = Math.max(
          5,
          Math.min(9, Math.round(4 + rel * 4.5 + (rng() < 0.4 ? 1 : 0)))
        );
      }
    } else if (hop === 1 || rel <= 0.42) {
      const picked = pickWeightedTypeForZone('near', hop, typesCfg, rng);
      baseType = picked.baseType;
      baseTypeVariant = picked.baseTypeVariant;
      baseLevel = Math.max(
        1,
        Math.min(4, Math.round(1 + rel * 5 + (hop > 1 && rng() < 0.5 ? 1 : 0)))
      );
    } else {
      const picked = pickWeightedTypeForZone('mid', hop, typesCfg, rng);
      baseType = picked.baseType;
      baseTypeVariant = picked.baseTypeVariant;
      baseLevel = Math.max(
        5,
        Math.min(9, Math.round(4 + rel * 4.5 + (rng() < 0.4 ? 1 : 0)))
      );
    }

    const typeRow = getBaseTypeRow(baseType, typesCfg, baseTypeVariant);
    const tpl =
      tplByType.get(baseType) ??
      tplByType.get(typeRow.templateFrom) ??
      tplByType.get('outpost') ??
      builtIn.nodes[0];
    const ratio = baseLevel / Math.max(1, tpl.baseLevel);
    const num = displayNumberByOrigIdx[origIdx];
    const regionCode = `Sector ${String(num).padStart(2, '0')}`;
    const squadSize = Math.max(
      MIN_UNITS_PER_SIDE,
      Math.min(MAX_UNITS_PER_SIDE_CEILING, Math.round(typeRow.battleSize))
    );

    return {
      id: nodeIdByOrigIdx[origIdx],
      name: '',
      regionCode,
      baseType,
      ...(baseTypeVariant ? { baseTypeVariant } : {}),
      tokenShape: typeRow.tokenShape,
      baseLevel,
      initialFaction: factions[origIdx],
      mapPos: positions[origIdx],
      difficulty: tpl.difficulty,
      levelOffset: tpl.levelOffset,
      squadSize,
      enemyCount: tpl.enemyCount,
      hasBoss: tpl.hasBoss,
      expMultiplier: Number((tpl.expMultiplier * (0.9 + 0.1 * ratio)).toFixed(2)),
      creditsMultiplier: Number(
        (tpl.creditsMultiplier * (0.9 + 0.1 * ratio)).toFixed(2)
      ),
      monthlyCredits: Math.round(tpl.monthlyCredits * (0.75 + 0.25 * ratio)),
      monthlyWarPoints: Math.round(tpl.monthlyWarPoints * (0.75 + 0.25 * ratio)),
      repairCost: Math.round(tpl.repairCost * (0.75 + 0.25 * ratio)),
      repairMonths: tpl.repairMonths,
      npcs: [...tpl.npcs],
      alliedGarrison: tpl.alliedGarrison.map((g) => ({ ...g })),
      hostileGarrison: tpl.hostileGarrison.map((g) => ({ ...g })),
      description: tpl.description,
    };
  });

  // 6b. Assign type-matched names using a separate per-node seeded sub-rng
  const resolvedSetId =
    opts.nameSetId && RAW_NAME_SETS[opts.nameSetId]
      ? opts.nameSetId
      : DEFAULT_MAP_NAME_SET_ID;
  const activeNameSet =
    RAW_NAME_SETS[resolvedSetId] ?? RAW_NAME_SETS[DEFAULT_MAP_NAME_SET_ID];
  const tagByName = buildNameTagMap(activeNameSet);

  const customAlliedCapName = opts.alliedCapitalName?.trim();
  const customEnemyCapName = opts.enemyCapitalName?.trim();
  const alliedCapName =
    customAlliedCapName && customAlliedCapName.length > 0
      ? customAlliedCapName
      : lang === 'en'
        ? 'VSS Alliance'
        : 'Liên Minh VSS';
  const enemyCapName =
    customEnemyCapName && customEnemyCapName.length > 0
      ? customEnemyCapName
      : lang === 'en'
        ? 'Void Sovereign Trench'
        : 'Rãnh Void Sovereign';

  const usedNames = new Set<string>([alliedCapName, enemyCapName]);
  for (let pos = 0; pos < sortedIndices.length; pos += 1) {
    const origIdx = sortedIndices[pos];
    const node = nodes[pos];
    if (origIdx === 0) {
      node.name = alliedCapName;
      continue;
    }
    if (origIdx === enemyCapitalIdx) {
      node.name = enemyCapName;
      continue;
    }
    const dAlly = hops[origIdx];
    const dEnemy = hopsFromEnemyCap[origIdx];
    const poolOrder: Array<'ally' | 'enemy' | 'neutral'> =
      factions[origIdx] === 'allied'
        ? ['ally', 'neutral', 'enemy']
        : dAlly < dEnemy - 1
          ? ['ally', 'neutral', 'enemy']
          : dEnemy < dAlly - 1
            ? ['enemy', 'neutral', 'ally']
            : ['neutral', 'ally', 'enemy'];
    const nodeNameRng = mulberry32(
      hashSeed(`${cleanSeed}::${count}::${resolvedSetId}::${origIdx}`)
    );
    const finalName = pickBaseNameForType({
      nameSet: activeNameSet,
      tagByName,
      poolOrder,
      baseType: node.baseType,
      usedNames,
      rng: nodeNameRng,
      fallbackNum: displayNumberByOrigIdx[origIdx],
    });
    usedNames.add(finalName);
    node.name = finalName;
  }

  const lanes: MapLaneDefinition[] = edges.map(([u, v]) => {
    const fromId = nodeIdByOrigIdx[u];
    const toId = nodeIdByOrigIdx[v];
    return {
      id: `lane_${fromId}_${toId}`,
      from: fromId,
      to: toId,
    };
  });

  const slug = cleanSeed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 16);

  const resolvedEnemyFactionName = resolveEnemyFactionName(
    cleanSeed,
    opts.enemyNamePool,
    opts.enemyFactionName
  );

  const rawPack: MapPackDefinition = {
    schemaVersion: 1,
    mapId: `gen_${slug || 'world'}_${count}`,
    nameVi: `Thế giới ${cleanSeed} (${count})`,
    nameEn: `World ${cleanSeed} (${count})`,
    bounds,
    defaultSelectedNodeId: 'start',
    initialRaid:
      raidTargetIdx !== null && raidFromIdx !== null
        ? {
            target: nodeIdByOrigIdx[raidTargetIdx],
            from: nodeIdByOrigIdx[raidFromIdx],
            months: 2,
          }
        : null,
    baseTypes: (() => {
      const mapMeta = { ...DEFAULT_BASE_TYPE_META, ...builtIn.baseTypes };
      for (const bt of ALL_BASE_TYPES) {
        const r = typesCfg.rows[bt];
        mapMeta[bt] = {
          battleSize: Math.max(
            MIN_UNITS_PER_SIDE,
            Math.min(MAX_UNITS_PER_SIDE_CEILING, Math.round(r.battleSize))
          ),
          tokenShape: r.tokenShape,
        };
      }
      return mapMeta;
    })(),
    nodes,
    lanes,
    enemyFactionName: resolvedEnemyFactionName,
    worldSeed: cleanSeed,
    ...(requestedStartLayers > 0
      ? { requestedStartLayers }
      : {}),
  };

  return validateMapPack(rawPack) ?? rawPack;
}

export function countStartLayers(
  pack: MapPackDefinition,
  requestedLayersOverride?: number
): StartLayersSummary {
  const total = pack.nodes.length;
  if (total === 0) {
    return { perLayer: [], allied: 0, total: 0, maxLayers: 0, clamped: false };
  }

  const nodeById = new Map(pack.nodes.map((n) => [n.id, n]));
  const adj = new Map<string, string[]>(pack.nodes.map((n) => [n.id, []]));
  for (const lane of pack.lanes) {
    if (adj.has(lane.from) && adj.has(lane.to)) {
      adj.get(lane.from)!.push(lane.to);
      adj.get(lane.to)!.push(lane.from);
    }
  }

  const startNode =
    nodeById.get('start') ??
    nodeById.get(pack.defaultSelectedNodeId) ??
    pack.nodes.find((n) => n.initialFaction === 'allied') ??
    pack.nodes[0];

  // Full-graph BFS from start to get hop distance to enemy capital
  const fullHops = new Map<string, number>([[startNode.id, 0]]);
  const fullQueue: string[] = [startNode.id];
  while (fullQueue.length > 0) {
    const cur = fullQueue.shift()!;
    const curHop = fullHops.get(cur) ?? 0;
    for (const nb of adj.get(cur) ?? []) {
      if (!fullHops.has(nb)) {
        fullHops.set(nb, curHop + 1);
        fullQueue.push(nb);
      }
    }
  }

  const enemyCap =
    pack.nodes.find((n) => n.id !== startNode.id && n.baseType === 'capital') ??
    pack.nodes
      .filter((n) => n.id !== startNode.id && n.initialFaction !== 'allied')
      .sort(
        (a, b) => (fullHops.get(b.id) ?? -1) - (fullHops.get(a.id) ?? -1)
      )[0];
  const enemyCapHop = enemyCap ? (fullHops.get(enemyCap.id) ?? 0) : 0;
  const maxLayers = Math.max(0, enemyCapHop - 2);

  // Allied-only BFS from 'start' over pack.lanes using initialFaction === 'allied'
  const perLayer: number[] = [];
  let allied = 0;
  if (startNode.initialFaction === 'allied') {
    const visitedAllied = new Set<string>([startNode.id]);
    const queue: Array<{ id: string; hop: number }> = [{ id: startNode.id, hop: 0 }];
    while (queue.length > 0) {
      const { id, hop } = queue.shift()!;
      perLayer[hop] = (perLayer[hop] ?? 0) + 1;
      allied += 1;
      for (const nb of adj.get(id) ?? []) {
        if (visitedAllied.has(nb)) continue;
        if (nodeById.get(nb)?.initialFaction !== 'allied') continue;
        visitedAllied.add(nb);
        queue.push({ id: nb, hop: hop + 1 });
      }
    }
  }

  const req =
    requestedLayersOverride !== undefined
      ? sanitizeStartLayers(requestedLayersOverride, 0)
      : typeof pack.requestedStartLayers === 'number' &&
          Number.isFinite(pack.requestedStartLayers)
        ? Math.max(0, Math.floor(pack.requestedStartLayers))
        : undefined;
  const clamped = req !== undefined && req > maxLayers;

  return {
    perLayer,
    allied,
    total,
    maxLayers,
    clamped,
  };
}

export function createRandomSeedCode(length = 6): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}
