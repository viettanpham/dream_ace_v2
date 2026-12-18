import { DEFAULT_FORMATION_CONFIG } from '../data/formationConfig';
import { ENEMY_ARCHETYPE_DEFS } from '../data/pilots';
import type {
  AdminConfig,
  BaseType,
  BattleSize,
  CombatRow,
  EnemyArchetype,
  FormationConfig,
  GarrisonShipSpec,
  MechClassId,
  ReinforcementsConfig,
  ReinforcementsRange,
  SectorDefinition,
  SectorSizeConfig,
  SectorSizeRange,
  SectorWideSizeRange,
} from '../types/game';

export const MIN_UNITS_PER_SIDE = 1;
export const MAX_UNITS_PER_SIDE_CEILING = 50;
export const DEFAULT_MAX_UNITS_PER_SIDE = 50;
export const DEFAULT_REWARD_SOFT_CAP_UNITS = 50;
export const WIDE_SIZE_MAX_RATIO = 1.5;

export const DEFAULT_SIZE_WEIGHTS: Readonly<Record<number, number>> = {
  4: 40,
  6: 35,
  8: 25,
};

export interface RolledBattleSize {
  allies: number;
  enemies: number;
}

export interface SectorSizeRangeValidation {
  valid: boolean;
  reason?:
    | 'min_out_of_range'
    | 'max_out_of_range'
    | 'min_gt_max'
    | 'exceeds_ceiling'
    | 'empty_weights'
    | 'invalid_size';
}

function clampInt(
  raw: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function safeUnitRng(rng: () => number): number {
  const v = rng();
  if (!Number.isFinite(v)) return 0;
  if (v <= 0) return 0;
  if (v >= 1) return 0.999999999999;
  return v;
}

export function sanitizeMaxUnitsPerSide(raw: unknown): number {
  return clampInt(
    raw,
    MIN_UNITS_PER_SIDE,
    MAX_UNITS_PER_SIDE_CEILING,
    DEFAULT_MAX_UNITS_PER_SIDE
  );
}

export function sanitizeBattleSizeOverride(
  raw: unknown,
  ceiling: number = DEFAULT_MAX_UNITS_PER_SIDE
): BattleSize | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < MIN_UNITS_PER_SIDE) return null;
  const cap = sanitizeMaxUnitsPerSide(ceiling);
  return Math.max(MIN_UNITS_PER_SIDE, Math.min(cap, Math.floor(n)));
}

export function sanitizeRewardSoftCapUnits(raw: unknown): number {
  if (raw === null || raw === undefined || raw === '') {
    return DEFAULT_REWARD_SOFT_CAP_UNITS;
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 1) {
    return DEFAULT_REWARD_SOFT_CAP_UNITS;
  }
  return Math.floor(n);
}

/**
 * Resolves the effective battle ceiling from AdminConfig.
 * - Uses `adminConfig.maxUnitsPerSide` (default 50, clamped 1..50).
 * - Preserves legacy callers that explicitly override `formation.maxUnitsPerSide`
 *   to a non-default value without specifying top-level `maxUnitsPerSide`.
 */
export function getEffectiveBattleCeiling(
  adminConfig?: Partial<AdminConfig> | null
): number {
  const topCeiling = sanitizeMaxUnitsPerSide(adminConfig?.maxUnitsPerSide);
  const hasExplicitTop =
    adminConfig?.maxUnitsPerSide !== undefined &&
    adminConfig?.maxUnitsPerSide !== null;
  const rawFormationMax = adminConfig?.formation?.maxUnitsPerSide;
  if (
    !hasExplicitTop &&
    typeof rawFormationMax === 'number' &&
    Number.isFinite(rawFormationMax) &&
    Math.floor(rawFormationMax) !== DEFAULT_FORMATION_CONFIG.maxUnitsPerSide
  ) {
    return Math.min(
      topCeiling,
      clampInt(
        rawFormationMax,
        MIN_UNITS_PER_SIDE,
        MAX_UNITS_PER_SIDE_CEILING,
        topCeiling
      )
    );
  }
  return topCeiling;
}

export function sanitizeSectorSizeRange(
  raw: unknown,
  ceiling: number = DEFAULT_MAX_UNITS_PER_SIDE
): SectorSizeRange | undefined {
  if (raw === null || raw === undefined) return undefined;
  const cap = sanitizeMaxUnitsPerSide(ceiling);

  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return { fixed: clampInt(raw, MIN_UNITS_PER_SIDE, cap, 4) };
  }

  if (typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;

  if (obj.wide && typeof obj.wide === 'object' && !Array.isArray(obj.wide)) {
    const w = obj.wide as Record<string, unknown>;
    if (Array.isArray(w.allies) && Array.isArray(w.enemies)) {
      const aMin = clampInt(w.allies[0], MIN_UNITS_PER_SIDE, cap, 4);
      const aMax = Math.max(
        aMin,
        clampInt(w.allies[1], MIN_UNITS_PER_SIDE, cap, aMin)
      );
      const eMin = clampInt(w.enemies[0], MIN_UNITS_PER_SIDE, cap, 4);
      const eMax = Math.max(
        eMin,
        clampInt(w.enemies[1], MIN_UNITS_PER_SIDE, cap, eMin)
      );
      return {
        wide: {
          allies: [aMin, aMax],
          enemies: [eMin, eMax],
        },
      };
    }
  }

  if (
    obj.weights &&
    typeof obj.weights === 'object' &&
    !Array.isArray(obj.weights)
  ) {
    const rawWeights = obj.weights as Record<string, unknown>;
    const cleanWeights: Record<number, number> = {};
    let total = 0;
    for (const [k, v] of Object.entries(rawWeights)) {
      const sz = Number(k);
      const wt = Number(v);
      if (
        Number.isInteger(sz) &&
        sz >= MIN_UNITS_PER_SIDE &&
        sz <= MAX_UNITS_PER_SIDE_CEILING &&
        Number.isFinite(wt) &&
        wt > 0
      ) {
        cleanWeights[sz] = wt;
        total += wt;
      }
    }
    if (total > 0) {
      return { weights: cleanWeights };
    }
  }

  if (typeof obj.fixed === 'number' && Number.isFinite(obj.fixed)) {
    return { fixed: clampInt(obj.fixed, MIN_UNITS_PER_SIDE, cap, 4) };
  }

  return undefined;
}

export function sanitizeSectorSizeRanges(
  raw: unknown,
  ceiling: number = DEFAULT_MAX_UNITS_PER_SIDE
): Record<string, SectorSizeRange> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, SectorSizeRange> = {};
  for (const [sectorId, entry] of Object.entries(
    raw as Record<string, unknown>
  )) {
    if (!sectorId.trim()) continue;
    const clean = sanitizeSectorSizeRange(entry, ceiling);
    if (clean) {
      out[sectorId] = clean;
    }
  }
  return out;
}

export function validateSectorSizeRange(
  range: SectorSizeRange | null | undefined,
  ceiling: number = DEFAULT_MAX_UNITS_PER_SIDE
): SectorSizeRangeValidation {
  const cap = sanitizeMaxUnitsPerSide(ceiling);
  if (!range) return { valid: true };

  if (range.wide) {
    const { allies, enemies } = range.wide;
    const pairs: Array<[number, number]> = [allies, enemies];
    for (const [min, max] of pairs) {
      if (!Number.isInteger(min) || min < MIN_UNITS_PER_SIDE) {
        return { valid: false, reason: 'min_out_of_range' };
      }
      if (!Number.isInteger(max) || max < MIN_UNITS_PER_SIDE) {
        return { valid: false, reason: 'max_out_of_range' };
      }
      if (min > max) {
        return { valid: false, reason: 'min_gt_max' };
      }
      if (max > cap) {
        return { valid: false, reason: 'exceeds_ceiling' };
      }
    }
    return { valid: true };
  }

  if (range.weights) {
    const entries = Object.entries(range.weights);
    if (entries.length === 0) {
      return { valid: false, reason: 'empty_weights' };
    }
    let total = 0;
    for (const [k, wt] of entries) {
      const sz = Number(k);
      if (!Number.isInteger(sz) || sz < MIN_UNITS_PER_SIDE) {
        return { valid: false, reason: 'invalid_size' };
      }
      if (sz > cap) {
        return { valid: false, reason: 'exceeds_ceiling' };
      }
      if (!Number.isFinite(wt) || wt < 0) {
        return { valid: false, reason: 'invalid_size' };
      }
      total += wt;
    }
    if (total <= 0) {
      return { valid: false, reason: 'empty_weights' };
    }
    return { valid: true };
  }

  if (range.fixed !== undefined) {
    if (!Number.isInteger(range.fixed) || range.fixed < MIN_UNITS_PER_SIDE) {
      return { valid: false, reason: 'invalid_size' };
    }
    if (range.fixed > cap) {
      return { valid: false, reason: 'exceeds_ceiling' };
    }
  }

  return { valid: true };
}

/**
 * Enforces `bigger <= smaller * 1.5` on a rolled asymmetric battle size pair:
 * - First lowers the bigger side down within its configured minimum.
 * - If still > smaller * 1.5, raises the smaller side up (clamped to ceiling).
 */
export function enforceWideSizeRatio(
  alliesRaw: number,
  enemiesRaw: number,
  alliesMin: number,
  enemiesMin: number,
  ceiling: number = DEFAULT_MAX_UNITS_PER_SIDE
): RolledBattleSize {
  const cap = sanitizeMaxUnitsPerSide(ceiling);
  let allies = clampInt(alliesRaw, MIN_UNITS_PER_SIDE, cap, 1);
  let enemies = clampInt(enemiesRaw, MIN_UNITS_PER_SIDE, cap, 1);
  const aMin = clampInt(alliesMin, MIN_UNITS_PER_SIDE, cap, 1);
  const eMin = clampInt(enemiesMin, MIN_UNITS_PER_SIDE, cap, 1);

  if (allies > enemies) {
    const maxBigger = Math.floor(enemies * WIDE_SIZE_MAX_RATIO);
    if (allies > maxBigger) {
      allies = Math.max(aMin, maxBigger);
      if (allies > Math.floor(enemies * WIDE_SIZE_MAX_RATIO)) {
        enemies = Math.min(cap, Math.ceil(allies / WIDE_SIZE_MAX_RATIO));
      }
    }
  } else if (enemies > allies) {
    const maxBigger = Math.floor(allies * WIDE_SIZE_MAX_RATIO);
    if (enemies > maxBigger) {
      enemies = Math.max(eMin, maxBigger);
      if (enemies > Math.floor(allies * WIDE_SIZE_MAX_RATIO)) {
        allies = Math.min(cap, Math.ceil(enemies / WIDE_SIZE_MAX_RATIO));
      }
    }
  }

  return {
    allies: clampInt(allies, MIN_UNITS_PER_SIDE, cap, 1),
    enemies: clampInt(enemies, MIN_UNITS_PER_SIDE, cap, 1),
  };
}

/**
 * Pure battle size roller:
 * - `wide`: rolls allies in [aMin, aMax] and enemies in [eMin, eMax], then enforces
 *   `bigger <= smaller * 1.5` (adjusting bigger down within its min, else smaller up).
 * - `weights`: rolls ONE size from the weight table; allies = enemies = clamped size.
 * - `fixed` or default (`sectorCfg.squadSize`): symmetric fixed size, consumes 0 RNG calls.
 * Always clamped to `ceiling` (1..50).
 */
export function rollBattleSize(
  sectorCfg: SectorSizeConfig | SectorDefinition | null | undefined,
  ceiling: number = DEFAULT_MAX_UNITS_PER_SIDE,
  rng: () => number = Math.random
): RolledBattleSize {
  const cap = sanitizeMaxUnitsPerSide(ceiling);
  const fallbackSize = clampInt(
    sectorCfg?.squadSize,
    MIN_UNITS_PER_SIDE,
    cap,
    Math.min(4, cap)
  );
  const range = sectorCfg?.sizeRange;

  if (!range) {
    return { allies: fallbackSize, enemies: fallbackSize };
  }

  if (range.wide) {
    const w: SectorWideSizeRange = range.wide;
    const aMin = clampInt(w.allies?.[0], MIN_UNITS_PER_SIDE, cap, fallbackSize);
    const aMax = Math.max(
      aMin,
      clampInt(w.allies?.[1], MIN_UNITS_PER_SIDE, cap, aMin)
    );
    const eMin = clampInt(
      w.enemies?.[0],
      MIN_UNITS_PER_SIDE,
      cap,
      fallbackSize
    );
    const eMax = Math.max(
      eMin,
      clampInt(w.enemies?.[1], MIN_UNITS_PER_SIDE, cap, eMin)
    );

    const rolledAllies =
      aMin === aMax
        ? aMin
        : aMin + Math.floor(safeUnitRng(rng) * (aMax - aMin + 1));
    const rolledEnemies =
      eMin === eMax
        ? eMin
        : eMin + Math.floor(safeUnitRng(rng) * (eMax - eMin + 1));

    return enforceWideSizeRatio(rolledAllies, rolledEnemies, aMin, eMin, cap);
  }

  if (range.weights && typeof range.weights === 'object') {
    const entries = Object.entries(range.weights)
      .map(([k, v]) => [Number(k), Number(v)] as const)
      .filter(
        ([sz, wt]) =>
          Number.isInteger(sz) &&
          sz >= MIN_UNITS_PER_SIDE &&
          Number.isFinite(wt) &&
          wt > 0
      )
      .sort((a, b) => a[0] - b[0]);

    if (entries.length > 0) {
      const totalWeight = entries.reduce((sum, [, wt]) => sum + wt, 0);
      let cursor = safeUnitRng(rng) * totalWeight;
      let picked = entries[entries.length - 1][0];
      for (const [sz, wt] of entries) {
        cursor -= wt;
        if (cursor < 0) {
          picked = sz;
          break;
        }
      }
      const clamped = clampInt(picked, MIN_UNITS_PER_SIDE, cap, fallbackSize);
      return { allies: clamped, enemies: clamped };
    }
  }

  if (typeof range.fixed === 'number' && Number.isFinite(range.fixed)) {
    const fixedSize = clampInt(
      range.fixed,
      MIN_UNITS_PER_SIDE,
      cap,
      fallbackSize
    );
    return { allies: fixedSize, enemies: fixedSize };
  }

  return { allies: fallbackSize, enemies: fallbackSize };
}

/**
 * Computes dynamic per-row capacities for a side of `size` units:
 * - Each row capacity scales as `ceil(size / 3)`.
 * - When `baseCapacities` already fits `size` (`front + middle + back >= size`),
 *   preserves configured capacities so untouched 4v4/6v6/8v8 battles stay identical.
 */
export function computeBattleRowCapacities(
  size: number,
  baseCapacities?: FormationConfig['rowCapacities']
): FormationConfig['rowCapacities'] {
  const safeSize = Math.max(1, Math.floor(size));
  const minPerRow = Math.ceil(safeSize / 3);
  if (!baseCapacities) {
    return { front: minPerRow, middle: minPerRow, back: minPerRow };
  }
  const baseTotal =
    baseCapacities.front + baseCapacities.middle + baseCapacities.back;
  if (baseTotal >= safeSize) {
    return {
      front: baseCapacities.front,
      middle: baseCapacities.middle,
      back: baseCapacities.back,
    };
  }
  return {
    front: Math.max(baseCapacities.front, minPerRow),
    middle: Math.max(baseCapacities.middle, minPerRow),
    back: Math.max(baseCapacities.back, minPerRow),
  };
}

export function scaleFormationConfigForSideSize(
  baseConfig: FormationConfig,
  sideSize: number
): FormationConfig {
  const safeSize = Math.max(1, Math.floor(sideSize));
  return {
    ...baseConfig,
    rowCapacities: computeBattleRowCapacities(
      safeSize,
      baseConfig.rowCapacities
    ),
    rowMinimums: {
      front: baseConfig.rowMinimums?.front ?? 0,
      middle: baseConfig.rowMinimums?.middle ?? 0,
      back: baseConfig.rowMinimums?.back ?? 0,
    },
    maxUnitsPerSide: Math.max(baseConfig.maxUnitsPerSide, safeSize),
    rowModifiers: {
      front: { ...baseConfig.rowModifiers.front },
      middle: { ...baseConfig.rowModifiers.middle },
      back: { ...baseConfig.rowModifiers.back },
    },
  };
}

export type NpcRoleBucket = 'attacker' | 'tank' | 'support';

export function getClassRoleBucket(classId: MechClassId): NpcRoleBucket {
  if (classId === 'siege') return 'tank';
  if (classId === 'support') return 'support';
  return 'attacker';
}

export interface RoleMixCounts {
  attackers: number;
  tanks: number;
  supports: number;
}

/**
 * Target NPC role distribution:
 * ~40% attackers (striker/interceptor) / 30% tanks (siege) / 30% support,
 * rounded, with >= 1 support guaranteed from side size 4.
 */
export function computeTargetNpcRoleCounts(
  npcCount: number,
  totalSideSize: number = npcCount,
  existingSupportsInSide = 0
): RoleMixCounts {
  const n = Math.max(0, Math.floor(npcCount));
  if (n === 0) return { attackers: 0, tanks: 0, supports: 0 };

  let supports = Math.round(n * 0.3);
  let tanks = Math.round(n * 0.3);
  if (totalSideSize >= 4 && existingSupportsInSide + supports < 1) {
    supports = 1;
  }
  if (supports + tanks > n) {
    tanks = Math.max(0, n - supports);
  }
  const attackers = Math.max(0, n - tanks - supports);
  return { attackers, tanks, supports };
}

/**
 * Generates `extraCount` NPC classes so that `existingNpcClasses + returned`
 * matches ~40% attackers / 30% tanks / 30% support (with >= 1 support from totalSideSize >= 4).
 * Note: Pilot recruitment/assignment system (N) does not exist in this codebase yet,
 * so only ship classes/names/levels are generated here.
 */
export function pickNpcFillClasses(
  extraCount: number,
  existingNpcClasses: readonly MechClassId[] = [],
  totalSideSize: number = existingNpcClasses.length + extraCount,
  playerClassId?: MechClassId
): MechClassId[] {
  const toFill = Math.max(0, Math.floor(extraCount));
  if (toFill === 0) return [];

  const totalNpcCount = existingNpcClasses.length + toFill;
  const existingSupportsFromPlayer = playerClassId === 'support' ? 1 : 0;
  const target = computeTargetNpcRoleCounts(
    totalNpcCount,
    totalSideSize,
    existingSupportsFromPlayer
  );

  let curAtk = 0;
  let curTank = 0;
  let curSup = 0;
  let curStriker = 0;
  let curInterceptor = 0;
  for (const cls of existingNpcClasses) {
    const bucket = getClassRoleBucket(cls);
    if (bucket === 'tank') curTank += 1;
    else if (bucket === 'support') curSup += 1;
    else {
      curAtk += 1;
      if (cls === 'striker') curStriker += 1;
      else curInterceptor += 1;
    }
  }

  let needSup = Math.max(0, target.supports - curSup);
  let needTank = Math.max(0, target.tanks - curTank);
  let needAtk = Math.max(0, target.attackers - curAtk);

  // Guarantee >= 1 support across the whole side when side size >= 4
  if (
    totalSideSize >= 4 &&
    existingSupportsFromPlayer + curSup + needSup < 1 &&
    toFill >= 1
  ) {
    needSup = 1;
  }

  // Reconcile sum(need*) === toFill cleanly
  let sumNeed = needAtk + needTank + needSup;
  while (sumNeed > toFill) {
    if (needAtk > 0 && needAtk >= needTank && needAtk >= needSup) {
      needAtk -= 1;
    } else if (needTank > 0 && needTank >= needSup) {
      needTank -= 1;
    } else if (needSup > 0) {
      needSup -= 1;
    } else {
      break;
    }
    sumNeed -= 1;
  }
  while (sumNeed < toFill) {
    const totalNow = curAtk + needAtk + curTank + needTank + curSup + needSup + 1;
    const atkDeficit = totalNow * 0.4 - (curAtk + needAtk);
    const tankDeficit = totalNow * 0.3 - (curTank + needTank);
    const supDeficit = totalNow * 0.3 - (curSup + needSup);
    if (atkDeficit >= tankDeficit && atkDeficit >= supDeficit) {
      needAtk += 1;
    } else if (tankDeficit >= supDeficit) {
      needTank += 1;
    } else {
      needSup += 1;
    }
    sumNeed += 1;
  }

  const out: MechClassId[] = [];
  // Interleave tanks, attackers, and supports for balanced ordering
  let remAtk = needAtk;
  let remTank = needTank;
  let remSup = needSup;
  while (out.length < toFill) {
    if (remTank > 0) {
      out.push('siege');
      remTank -= 1;
    }
    if (remAtk > 0 && out.length < toFill) {
      const atkCls: MechClassId =
        curStriker <= curInterceptor ? 'striker' : 'interceptor';
      if (atkCls === 'striker') curStriker += 1;
      else curInterceptor += 1;
      out.push(atkCls);
      remAtk -= 1;
    }
    if (remSup > 0 && out.length < toFill) {
      out.push('support');
      remSup -= 1;
    }
  }
  return out;
}

/**
 * Maps a role-mixed enemy class roster onto archetypes using the sector's hostileGarrison pool
 * when available, falling back to canonical class-to-archetype defaults.
 */
export function pickEnemyArchetypesForSize(
  count: number,
  sectorGarrison?: readonly GarrisonShipSpec[] | null
): EnemyArchetype[] {
  const n = Math.max(1, Math.floor(count));
  const poolClasses = new Set<MechClassId>();
  if (sectorGarrison && sectorGarrison.length > 0) {
    for (const spec of sectorGarrison) {
      if (spec.count > 0) poolClasses.add(spec.classId);
    }
  }
  const hasStriker = poolClasses.size === 0 || poolClasses.has('striker');
  const hasInterceptor =
    poolClasses.size === 0 || poolClasses.has('interceptor');

  const classes = pickNpcFillClasses(n, [], n);
  return classes.map((cls): EnemyArchetype => {
    if (cls === 'siege') return 'gunship';
    if (cls === 'support') return 'repair_ship';
    if (cls === 'striker') {
      return hasStriker ? 'sniper' : hasInterceptor ? 'drone' : 'sniper';
    }
    return hasInterceptor ? 'drone' : hasStriker ? 'sniper' : 'drone';
  });
}

export function getArchetypeClassId(archetype: EnemyArchetype): MechClassId {
  return ENEMY_ARCHETYPE_DEFS[archetype]?.classId ?? 'striker';
}

export function getRowOrderForUnitIndex(row: CombatRow): number {
  return row === 'front' ? 0 : row === 'middle' ? 1 : 2;
}

export const REINFORCEMENT_BASE_TYPES: readonly BaseType[] = [
  'capital',
  'fortress',
  'shipyard',
  'outpost',
  'colony',
  'relay',
  'logistics_hub',
  'transit_station',
  'mining_station',
  'research_station',
  'habitat_station',
  'hightech_station',
  'trade_station',
  'gate_station',
  'fire_platform',
  'medical_station',
] as const;

export const DEFAULT_REINFORCEMENTS_CONFIG: ReinforcementsConfig = {
  enabled: true,
  byBaseType: {
    capital: { min: 3, max: 10 },
    fortress: { min: 1, max: 4 },
    shipyard: { min: 1, max: 4 },
    outpost: { min: 1, max: 4 },
    colony: { min: 1, max: 4 },
    relay: { min: 1, max: 4 },
    logistics_hub: { min: 1, max: 4 },
    transit_station: { min: 1, max: 4 },
    mining_station: { min: 1, max: 4 },
    research_station: { min: 1, max: 4 },
    habitat_station: { min: 1, max: 4 },
    hightech_station: { min: 1, max: 4 },
    trade_station: { min: 1, max: 4 },
    gate_station: { min: 1, max: 4 },
    fire_platform: { min: 1, max: 4 },
    medical_station: { min: 1, max: 4 },
  },
};

export function cloneReinforcementsConfig(
  cfg: ReinforcementsConfig = DEFAULT_REINFORCEMENTS_CONFIG
): ReinforcementsConfig {
  const byBaseType = {} as Record<BaseType, ReinforcementsRange>;
  for (const bt of REINFORCEMENT_BASE_TYPES) {
    const src = cfg.byBaseType?.[bt] ?? DEFAULT_REINFORCEMENTS_CONFIG.byBaseType[bt];
    byBaseType[bt] = { min: src.min, max: src.max };
  }
  return {
    enabled: cfg.enabled,
    byBaseType,
  };
}

function sanitizeNonNegativeInt(raw: unknown, fallback: number): number {
  if (raw === '' || raw === null || raw === undefined) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.floor(n));
}

export function sanitizeReinforcementsRange(
  raw: unknown,
  fallback: ReinforcementsRange
): ReinforcementsRange {
  if (!raw || typeof raw !== 'object') {
    return { min: fallback.min, max: fallback.max };
  }
  const obj = raw as Record<string, unknown>;
  let min = sanitizeNonNegativeInt(obj.min, fallback.min);
  let max = sanitizeNonNegativeInt(obj.max, fallback.max);
  if (min > max) {
    [min, max] = [max, min];
  }
  return { min, max };
}

export function sanitizeReinforcementsConfig(
  raw: unknown
): ReinforcementsConfig {
  if (!raw || typeof raw !== 'object') {
    return cloneReinforcementsConfig(DEFAULT_REINFORCEMENTS_CONFIG);
  }
  const obj = raw as Record<string, unknown>;
  const enabled =
    typeof obj.enabled === 'boolean'
      ? obj.enabled
      : DEFAULT_REINFORCEMENTS_CONFIG.enabled;
  const rawMap =
    obj.byBaseType && typeof obj.byBaseType === 'object'
      ? (obj.byBaseType as Record<string, unknown>)
      : {};
  const byBaseType = {} as Record<BaseType, ReinforcementsRange>;
  for (const bt of REINFORCEMENT_BASE_TYPES) {
    byBaseType[bt] = sanitizeReinforcementsRange(
      rawMap[bt],
      DEFAULT_REINFORCEMENTS_CONFIG.byBaseType[bt]
    );
  }
  return { enabled, byBaseType };
}

/**
 * Rolls defender reinforcements (integer >= 0) uniformly in [min, max] for a base type.
 * Returns 0 without consuming rng when disabled or baseType is unknown.
 */
export function rollReinforcements(
  rng: () => number,
  baseType: BaseType | string | null | undefined,
  cfg?: Partial<ReinforcementsConfig> | ReinforcementsConfig | null
): number {
  const resolved = sanitizeReinforcementsConfig(cfg);
  if (!resolved.enabled) return 0;
  if (typeof baseType !== 'string' || !(baseType in resolved.byBaseType)) {
    return 0;
  }
  const { min, max } = resolved.byBaseType[baseType as BaseType];
  if (max <= min) return min;
  const span = max - min + 1;
  return Math.min(max, min + Math.floor(safeUnitRng(rng) * span));
}
