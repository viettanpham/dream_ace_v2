import type {
  BaseLifeConfig,
  BaseLifeGarrisonState,
  BaseLifeState,
  BaseTypesConfig,
  BattleState,
  DerivedStats,
  ForceCommitGroupId,
  ForceCommitRowId,
  GearRecoveryConfig,
  Language,
  NationBuffsConfig,
  SectorDefinition,
} from '../types/game';
import { DEFAULT_BASE_BUILDINGS } from '../data/baseBuildings';
import { getSectorBaseTypeRow } from './baseTypes';
import { applyReductionFloor } from './nationBuffs';

export const GEAR_RECOVERY_MAX = 999_999_999;
export const SPARE_GEAR_BUILDING_ID = 'ben_gear_du_phong';

export const DEFAULT_GEAR_RECOVERY_CONFIG: GearRecoveryConfig = {
  switchOn: true,
  repairDays: 10,
  pilotRestDays: 5,
  spareStatPct: 85,
};

const RECOVERY_GROUPS: readonly ForceCommitGroupId[] = [
  'local',
  'garrison',
  'orbital',
  'patrol',
];

function clampInt(
  raw: unknown,
  fallback: number,
  min = 0,
  max = GEAR_RECOVERY_MAX
): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, Math.round(raw)));
}

export function cloneGearRecoveryConfig(
  cfg: GearRecoveryConfig = DEFAULT_GEAR_RECOVERY_CONFIG
): GearRecoveryConfig {
  return {
    switchOn: Boolean(cfg.switchOn),
    repairDays: cfg.repairDays,
    pilotRestDays: cfg.pilotRestDays,
    spareStatPct: cfg.spareStatPct,
  };
}

export function sanitizeGearRecoveryConfig(
  raw?: Partial<GearRecoveryConfig> | null
): GearRecoveryConfig {
  const def = DEFAULT_GEAR_RECOVERY_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneGearRecoveryConfig(def);
  }
  return {
    switchOn:
      typeof raw.switchOn === 'boolean' ? raw.switchOn : def.switchOn,
    repairDays: clampInt(raw.repairDays, def.repairDays, 0, GEAR_RECOVERY_MAX),
    pilotRestDays: clampInt(
      raw.pilotRestDays,
      def.pilotRestDays,
      0,
      GEAR_RECOVERY_MAX
    ),
    spareStatPct: clampInt(raw.spareStatPct, def.spareStatPct, 0, 100),
  };
}

/**
 * Sanitizes a base group pool (`BaseLifeGarrisonState`) while preserving parallel
 * `(damagedUntil, restUntil)` entries. Old saves without `restUntil` get `restUntil[i] = damagedUntil[i]`.
 */
export function getIncomingGarrisonCount(
  pool: Pick<BaseLifeGarrisonState, 'incoming'> | null | undefined
): number {
  if (!pool?.incoming || pool.incoming.length === 0) return 0;
  let total = 0;
  for (const entry of pool.incoming) {
    if (entry && typeof entry.count === 'number' && entry.count > 0) {
      total += Math.floor(entry.count);
    }
  }
  return total;
}

export function addIncomingGarrison(
  pool: BaseLifeGarrisonState,
  count: number,
  arriveDay: number
): BaseLifeGarrisonState {
  const safeCount = Math.floor(count);
  if (!Number.isFinite(safeCount) || safeCount <= 0) return pool;
  const safeArrive = Math.max(0, Math.floor(arriveDay));
  const map = new Map<number, number>();
  if (Array.isArray(pool.incoming)) {
    for (const item of pool.incoming) {
      if (!item || typeof item.count !== 'number' || item.count <= 0) continue;
      const d = Math.max(0, Math.floor(item.arriveDay));
      map.set(d, (map.get(d) ?? 0) + Math.floor(item.count));
    }
  }
  map.set(safeArrive, (map.get(safeArrive) ?? 0) + safeCount);
  const nextIncoming = Array.from(map.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([d, c]) => ({ count: c, arriveDay: d }));
  return {
    ...pool,
    incoming: nextIncoming,
  };
}

export function sanitizeRecoveryPool(raw: unknown): BaseLifeGarrisonState {
  const src =
    raw && typeof raw === 'object'
      ? (raw as Partial<BaseLifeGarrisonState>)
      : {};
  const ready =
    typeof src.ready === 'number' && Number.isFinite(src.ready)
      ? Math.max(0, Math.round(src.ready))
      : 0;
  const rawDamaged = Array.isArray(src.damagedUntil) ? src.damagedUntil : [];
  const rawRest = Array.isArray(src.restUntil) ? src.restUntil : null;

  const damagedUntil: number[] = [];
  const restUntil: number[] = [];
  for (let i = 0; i < rawDamaged.length; i++) {
    const d = rawDamaged[i];
    if (typeof d !== 'number' || !Number.isFinite(d) || d < 0) continue;
    const cleanD = Math.floor(d);
    const r = rawRest ? rawRest[i] : undefined;
    const cleanR =
      typeof r === 'number' && Number.isFinite(r) && r >= 0
        ? Math.floor(r)
        : cleanD;
    damagedUntil.push(cleanD);
    restUntil.push(cleanR);
  }
  const incomingMap = new Map<number, number>();
  if (Array.isArray(src.incoming)) {
    for (const item of src.incoming) {
      if (!item || typeof item !== 'object') continue;
      const count =
        typeof item.count === 'number' && Number.isFinite(item.count)
          ? Math.floor(item.count)
          : 0;
      const arriveDay =
        typeof item.arriveDay === 'number' &&
        Number.isFinite(item.arriveDay) &&
        item.arriveDay >= 0
          ? Math.floor(item.arriveDay)
          : -1;
      if (count <= 0 || arriveDay < 0) continue;
      incomingMap.set(arriveDay, (incomingMap.get(arriveDay) ?? 0) + count);
    }
  }
  const incoming =
    incomingMap.size > 0
      ? Array.from(incomingMap.entries())
          .sort((a, b) => a[0] - b[0])
          .map(([arriveDay, count]) => ({ count, arriveDay }))
      : undefined;
  return {
    ready,
    damagedUntil,
    restUntil,
    ...(incoming ? { incoming } : {}),
  };
}

export function sanitizeSpareDamagedUntil(raw: unknown): number[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out = raw
    .filter(
      (d): d is number => typeof d === 'number' && Number.isFinite(d) && d >= 0
    )
    .map((d) => Math.floor(d));
  return out.length > 0 ? out : undefined;
}

/**
 * Computes effective GEAR repair days after base reductions (`repairDaysMinus` from Bến tàu / effects,
 * `garrisonRepairPct` from managers, and `extraRepairPct` signed % from Nation Buffs).
 * All % reductions add first, then pass through the BR-15 global floor (never 0 when base > 0).
 */
export function computeEffectiveGearRepairDays(
  baseRepairDays: number,
  repairDaysMinus = 0,
  garrisonRepairPct = 0,
  extraRepairPct = 0,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null
): number {
  const safeBase = Math.max(0, Math.round(baseRepairDays));
  const rawRepairDays = Math.max(0, safeBase - repairDaysMinus);
  if (rawRepairDays <= 0) return 0;
  const totalPct = -garrisonRepairPct + extraRepairPct;
  if (totalPct !== 0) {
    return Math.max(
      1,
      Math.round(applyReductionFloor(rawRepairDays, totalPct, nationBuffsCfg))
    );
  }
  return Math.max(0, Math.round(rawRepairDays));
}

/**
 * Computes effective pilot rest days after signed % modifiers (e.g. BR-20 Cứu hộ -30% rest time),
 * respecting the BR-15 global reduction floor (never 0 when base > 0).
 */
export function computeEffectivePilotRestDays(
  baseRestDays: number,
  pilotRestPct = 0,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null
): number {
  const safeBase = Math.max(0, Math.round(baseRestDays));
  if (safeBase <= 0) return 0;
  if (pilotRestPct !== 0) {
    return Math.max(
      1,
      Math.round(applyReductionFloor(safeBase, pilotRestPct, nationBuffsCfg))
    );
  }
  return safeBase;
}

/**
 * Moves entries back to `ready` once BOTH `damagedUntil[i] <= day` AND `restUntil[i] <= day`.
 */
export function recoverPoolForDay(
  pool: BaseLifeGarrisonState,
  day: number
): BaseLifeGarrisonState {
  const safeDay = Math.max(0, Math.floor(day));
  const hasIncoming = Array.isArray(pool.incoming) && pool.incoming.length > 0;
  if (pool.damagedUntil.length === 0 && !hasIncoming) return pool;

  let recovered = 0;
  const nextDamaged: number[] = [];
  const nextRest: number[] = [];
  for (let i = 0; i < pool.damagedUntil.length; i++) {
    const d = pool.damagedUntil[i];
    const r = pool.restUntil?.[i] ?? d;
    if (d <= safeDay && r <= safeDay) {
      recovered += 1;
    } else {
      nextDamaged.push(d);
      nextRest.push(r);
    }
  }

  let arrived = 0;
  let nextIncoming: Array<{ count: number; arriveDay: number }> | undefined;
  if (hasIncoming) {
    const remaining: Array<{ count: number; arriveDay: number }> = [];
    for (const item of pool.incoming!) {
      if (!item || item.count <= 0) continue;
      if (item.arriveDay <= safeDay) {
        arrived += Math.floor(item.count);
      } else {
        remaining.push({ count: Math.floor(item.count), arriveDay: Math.floor(item.arriveDay) });
      }
    }
    if (remaining.length > 0) {
      nextIncoming = remaining;
    }
  }

  if (
    recovered === 0 &&
    arrived === 0 &&
    pool.restUntil?.length === pool.damagedUntil.length &&
    (!hasIncoming || nextIncoming?.length === pool.incoming?.length)
  ) {
    return pool;
  }
  return {
    ready: pool.ready + recovered + arrived,
    damagedUntil: nextDamaged,
    restUntil: nextRest,
    ...(nextIncoming ? { incoming: nextIncoming } : {}),
  };
}

export function recoverSpareSlotsForDay(
  spareDamagedUntil: readonly number[] | undefined,
  day: number
): number[] | undefined {
  if (!Array.isArray(spareDamagedUntil) || spareDamagedUntil.length === 0) {
    return undefined;
  }
  const safeDay = Math.max(0, Math.floor(day));
  const remaining = spareDamagedUntil.filter((d) => d > safeDay);
  return remaining.length > 0 ? remaining : undefined;
}

/**
 * Records `count` destroyed GEAR in a pool (pilot always escapes -> both `repairUntilDay` and `restUntilDay` appended).
 */
export function recordDestroyedInPool(
  pool: BaseLifeGarrisonState,
  count: number,
  repairUntilDay: number,
  restUntilDay: number
): { pool: BaseLifeGarrisonState; affected: number } {
  const want = Math.max(0, Math.floor(count));
  if (want <= 0) return { pool, affected: 0 };
  const take = Math.min(Math.max(0, Math.floor(pool.ready)), want);
  if (take <= 0) return { pool, affected: 0 };
  const existingRest =
    Array.isArray(pool.restUntil) &&
    pool.restUntil.length === pool.damagedUntil.length
      ? pool.restUntil
      : pool.damagedUntil.map((d, i) => pool.restUntil?.[i] ?? d);
  return {
    pool: {
      ready: pool.ready - take,
      damagedUntil: [
        ...pool.damagedUntil,
        ...Array<number>(take).fill(Math.max(0, Math.floor(repairUntilDay))),
      ],
      restUntil: [
        ...existingRest,
        ...Array<number>(take).fill(Math.max(0, Math.floor(restUntilDay))),
      ],
    },
    affected: take,
  };
}

/**
 * Removes `count` entries from `damagedUntil` / `restUntil` in lockstep (e.g. desertion).
 */
export function dropDamagedEntryPair(
  pool: BaseLifeGarrisonState,
  dropCount = 1
): BaseLifeGarrisonState {
  const n = Math.max(0, Math.floor(dropCount));
  if (n <= 0 || pool.damagedUntil.length === 0) return pool;
  const existingRest =
    Array.isArray(pool.restUntil) &&
    pool.restUntil.length === pool.damagedUntil.length
      ? pool.restUntil
      : pool.damagedUntil.map((d, i) => pool.restUntil?.[i] ?? d);
  return {
    ready: pool.ready,
    damagedUntil: pool.damagedUntil.slice(n),
    restUntil: existingRest.slice(n),
  };
}

/**
 * Records `count` destroyed spare GEAR: each blocks one spare slot until `repairUntilDay`
 * (no pilot rest; the pilot returns to waiting for their own GEAR).
 */
export function recordDestroyedSpares(
  spareDamagedUntil: readonly number[] | undefined,
  count: number,
  repairUntilDay: number
): number[] | undefined {
  const n = Math.max(0, Math.floor(count));
  const existing = Array.isArray(spareDamagedUntil) ? [...spareDamagedUntil] : [];
  if (n <= 0) return existing.length > 0 ? existing : undefined;
  const until = Math.max(0, Math.floor(repairUntilDay));
  for (let i = 0; i < n; i++) {
    existing.push(until);
  }
  return existing;
}

// ---------------------------------------------------------------------------
// ITEM 2 — Readiness status & formatted text
// ---------------------------------------------------------------------------

export interface GroupReadinessStatus {
  /** Total deployable GEAR right now (own ready + done recovery entries + spareFlying). */
  ready: number;
  /** Total GEAR belonging to this group (ready + in-recovery). */
  total: number;
  /** Unavailable entries whose GEAR is still repairing (excluding pilots currently flying a spare). */
  repairing: number;
  /** Unavailable entries whose GEAR is fixed (or done) but pilot is still resting. */
  resting: number;
  /** Rested pilots whose own GEAR is repairing, flying a spare from Bến GEAR dự phòng. */
  spareFlying: number;
}

export interface GroupReadinessOptions {
  currentDay?: number;
  spareFlying?: number;
}

export function getGroupReadiness(
  group: BaseLifeGarrisonState | null | undefined,
  opts?: GroupReadinessOptions
): GroupReadinessStatus {
  if (!group) {
    return { ready: 0, total: 0, repairing: 0, resting: 0, spareFlying: 0 };
  }
  const baseReady = Math.max(0, Math.floor(group.ready));
  const damaged = Array.isArray(group.damagedUntil) ? group.damagedUntil : [];
  const rest = Array.isArray(group.restUntil) ? group.restUntil : null;
  const total = baseReady + damaged.length;

  // If currentDay is not supplied, every entry in damagedUntil is treated as still repairing
  // (or resting if restUntil > damagedUntil with damagedUntil === 0).
  const hasDay =
    typeof opts?.currentDay === 'number' && Number.isFinite(opts.currentDay);
  const day = hasDay ? Math.max(0, Math.floor(opts!.currentDay!)) : -1;

  let doneCount = 0;
  let gearBrokenCount = 0;
  let restOnlyCount = 0;
  let restedWhileBroken = 0;

  for (let i = 0; i < damaged.length; i++) {
    const d = damaged[i];
    const r = rest?.[i] ?? d;
    const gearBroken = hasDay ? d > day : d > 0;
    const pilotResting = hasDay ? r > day : r > 0;

    if (!gearBroken && !pilotResting) {
      doneCount += 1;
    } else if (gearBroken) {
      gearBrokenCount += 1;
      if (!pilotResting) {
        restedWhileBroken += 1;
      }
    } else {
      restOnlyCount += 1;
    }
  }

  const requestedSpare = Math.max(0, Math.floor(opts?.spareFlying ?? 0));
  const spareFlying = Math.min(requestedSpare, restedWhileBroken);
  const repairing = Math.max(0, gearBrokenCount - spareFlying);
  const resting = restOnlyCount;
  const ready = baseReady + doneCount + spareFlying;

  return {
    ready,
    total,
    repairing,
    resting,
    spareFlying,
  };
}

export function formatGroupReadinessText(
  status: GroupReadinessStatus,
  lang: Language = 'vi'
): string {
  const downTotal = status.repairing + status.resting;
  if (lang === 'en') {
    const base = `Deployable ${status.ready}/${status.total} GEAR`;
    const parts: string[] = [];
    if (status.repairing > 0 && status.resting > 0) {
      parts.push(`Repairing ${status.repairing}`);
      parts.push(`Pilot resting ${status.resting}`);
    } else if (status.repairing > 0) {
      parts.push(`Repairing ${status.repairing}/${downTotal}`);
    } else if (status.resting > 0) {
      parts.push(`Pilot resting ${status.resting}`);
    }
    if (status.spareFlying > 0) {
      parts.push(`Spare ${status.spareFlying}`);
    }
    return parts.length > 0 ? `${base} (${parts.join(' · ')})` : base;
  }

  const base = `Có thể xuất chiến ${status.ready}/${status.total} GEAR`;
  const parts: string[] = [];
  if (status.repairing > 0 && status.resting > 0) {
    parts.push(`Đang sửa ${status.repairing}`);
    parts.push(`Phi công nghỉ ${status.resting}`);
  } else if (status.repairing > 0) {
    parts.push(`Đang sửa ${status.repairing}/${downTotal}`);
  } else if (status.resting > 0) {
    parts.push(`Phi công nghỉ ${status.resting}`);
  }
  if (status.spareFlying > 0) {
    parts.push(`Dự phòng ${status.spareFlying}`);
  }
  return parts.length > 0 ? `${base} (${parts.join(' · ')})` : base;
}

// ---------------------------------------------------------------------------
// ITEM 3 — Bến GEAR dự phòng (spare slots & spare-flying allocation)
// ---------------------------------------------------------------------------

export function getBaseSpareSlotsTotal(
  sector: Pick<SectorDefinition, 'baseType' | 'baseTypeVariant'> | null | undefined,
  life: Pick<BaseLifeState, 'buildings'> | null | undefined,
  baseLifeCfg?: Pick<BaseLifeConfig, 'buildings'> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null
): number {
  const buildings = life?.buildings;
  if (!Array.isArray(buildings) || buildings.length === 0) return 0;
  const inst = buildings.find(
    (b) => b && b.id === SPARE_GEAR_BUILDING_ID && b.level > 0
  );
  if (!inst) return 0;
  const level = Math.max(0, Math.floor(inst.level));
  if (level <= 0) return 0;

  const catalog =
    baseLifeCfg?.buildings?.catalog && baseLifeCfg.buildings.catalog.length > 0
      ? baseLifeCfg.buildings.catalog
      : DEFAULT_BASE_BUILDINGS;
  const def = catalog.find((b) => b.id === SPARE_GEAR_BUILDING_ID);
  const eff =
    def?.effectsByLevel[level - 1] ??
    def?.effectsByLevel[def.effectsByLevel.length - 1];
  const baseSlots =
    typeof eff?.spareGearSlots === 'number' && Number.isFinite(eff.spareGearSlots)
      ? Math.max(0, Math.floor(eff.spareGearSlots))
      : level;

  const row = getSectorBaseTypeRow(sector, baseTypesCfg);
  const mult =
    typeof row.spareSlotMult === 'number' && Number.isFinite(row.spareSlotMult)
      ? Math.max(0, row.spareSlotMult)
      : 1;
  return Math.max(0, Math.round(baseSlots * mult));
}

export function getFreeSpareSlots(
  sector: Pick<SectorDefinition, 'baseType' | 'baseTypeVariant'> | null | undefined,
  life: Pick<BaseLifeState, 'buildings' | 'spareDamagedUntil'> | null | undefined,
  currentDay: number,
  baseLifeCfg?: Pick<BaseLifeConfig, 'buildings'> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null
): { totalSlots: number; blockedSlots: number; freeSlots: number } {
  const totalSlots = getBaseSpareSlotsTotal(
    sector,
    life,
    baseLifeCfg,
    baseTypesCfg
  );
  if (totalSlots <= 0) {
    return { totalSlots: 0, blockedSlots: 0, freeSlots: 0 };
  }
  const safeDay = Math.max(0, Math.floor(currentDay));
  const blockedSlots = Array.isArray(life?.spareDamagedUntil)
    ? life!.spareDamagedUntil!.filter((d) => d > safeDay).length
    : 0;
  return {
    totalSlots,
    blockedSlots,
    freeSlots: Math.max(0, totalSlots - blockedSlots),
  };
}

/**
 * Counts pilots in `pool` who are rested (`restUntil <= currentDay`) while their own GEAR is still in repair (`damagedUntil > currentDay`).
 */
export function countRestedPilotCandidates(
  pool: BaseLifeGarrisonState | null | undefined,
  currentDay: number
): number {
  if (!pool || !Array.isArray(pool.damagedUntil) || pool.damagedUntil.length === 0) {
    return 0;
  }
  const safeDay = Math.max(0, Math.floor(currentDay));
  let count = 0;
  for (let i = 0; i < pool.damagedUntil.length; i++) {
    const d = pool.damagedUntil[i];
    const r = pool.restUntil?.[i] ?? d;
    if (d > safeDay && r <= safeDay) {
      count += 1;
    }
  }
  return count;
}

export interface BaseSpareAllocation {
  totalSlots: number;
  blockedSlots: number;
  freeSlots: number;
  totalSpareFlying: number;
  spareFlyingByGroup: Record<ForceCommitGroupId, number>;
}

function getPoolForAllocation(
  life: BaseLifeState,
  group: ForceCommitGroupId
): BaseLifeGarrisonState | undefined {
  switch (group) {
    case 'local':
      return life.localSquad;
    case 'garrison':
      return life.garrison;
    case 'orbital':
      return life.support;
    case 'patrol':
      return life.patrolSquad;
  }
}

/**
 * Allocates free spare GEAR slots across a base's 4 groups in priority order.
 * Only rested pilots whose own GEAR is still repairing can fly spares.
 */
export function allocateSparesAcrossGroups(
  sector: Pick<SectorDefinition, 'baseType' | 'baseTypeVariant'> | null | undefined,
  life: BaseLifeState | null | undefined,
  currentDay: number,
  opts?: {
    baseLifeCfg?: Pick<BaseLifeConfig, 'buildings'> | null;
    baseTypesCfg?: Partial<BaseTypesConfig> | null;
    gearRecoveryCfg?: Partial<GearRecoveryConfig> | null;
    fillOrder?: readonly ForceCommitRowId[];
  }
): BaseSpareAllocation {
  const zeroByGroup: Record<ForceCommitGroupId, number> = {
    local: 0,
    garrison: 0,
    orbital: 0,
    patrol: 0,
  };
  const recoveryCfg = sanitizeGearRecoveryConfig(opts?.gearRecoveryCfg);
  if (!recoveryCfg.switchOn || !life) {
    return {
      totalSlots: 0,
      blockedSlots: 0,
      freeSlots: 0,
      totalSpareFlying: 0,
      spareFlyingByGroup: zeroByGroup,
    };
  }

  const slotInfo = getFreeSpareSlots(
    sector,
    life,
    currentDay,
    opts?.baseLifeCfg,
    opts?.baseTypesCfg
  );
  if (slotInfo.freeSlots <= 0) {
    return {
      ...slotInfo,
      totalSpareFlying: 0,
      spareFlyingByGroup: zeroByGroup,
    };
  }

  const order: ForceCommitGroupId[] = [];
  if (opts?.fillOrder) {
    for (const rowId of opts.fillOrder) {
      if (rowId !== 'fleet' && !order.includes(rowId)) {
        order.push(rowId);
      }
    }
  }
  for (const g of RECOVERY_GROUPS) {
    if (!order.includes(g)) order.push(g);
  }

  let remaining = slotInfo.freeSlots;
  let totalSpareFlying = 0;
  const spareFlyingByGroup: Record<ForceCommitGroupId, number> = {
    ...zeroByGroup,
  };

  for (const group of order) {
    if (remaining <= 0) break;
    const candidates = countRestedPilotCandidates(
      getPoolForAllocation(life, group),
      currentDay
    );
    const take = Math.min(candidates, remaining);
    if (take > 0) {
      spareFlyingByGroup[group] = take;
      remaining -= take;
      totalSpareFlying += take;
    }
  }

  return {
    ...slotInfo,
    totalSpareFlying,
    spareFlyingByGroup,
  };
}

/**
 * Scales a committed base unit's combat stats (HP, shield, ATK, DEF) by `spareStatPct`%.
 */
export function scaleDerivedStatsForSpare(
  derived: DerivedStats,
  spareStatPct: number
): DerivedStats {
  const mult = Math.max(0, Math.min(100, spareStatPct)) / 100;
  return {
    ...derived,
    maxHp: Math.max(1, Math.round(derived.maxHp * mult)),
    maxShield: Math.max(0, Math.round(derived.maxShield * mult)),
    attackPower: Math.max(1, Math.round(derived.attackPower * mult)),
    defenseRating: Math.max(0, Math.round(derived.defenseRating * mult)),
  };
}

/**
 * BR-11 ITEM 4: Toggles allied spare GEAR on/off during prestage.
 * Turning it off removes allied `spare` units from this battle (they stay home);
 * turning it back on restores them cleanly before combat begins.
 */
export function togglePrestageSpareGear(
  battle: BattleState,
  useSpares: boolean
): BattleState {
  if (!battle.prestage?.active || battle.summary) return battle;

  if (!useSpares) {
    const spareAllies = battle.units.filter(
      (u) => u.side === 'ally' && u.spare
    );
    if (spareAllies.length === 0) {
      if (battle.prestage.useSpareGear === false) return battle;
      return {
        ...battle,
        prestage: {
          ...battle.prestage,
          useSpareGear: false,
        },
      };
    }
    const removedIds = new Set(spareAllies.map((u) => u.id));
    const nextUnits = battle.units.filter((u) => !removedIds.has(u.id));
    const nextTurnOrder = battle.turnOrder.filter((id) => !removedIds.has(id));
    const nextAllySize = nextUnits.filter((u) => u.side === 'ally').length;
    const prevAllyRows = battle.lifeInfo?.forceRows?.ally;
    const nextLifeInfo = battle.lifeInfo
      ? {
          ...battle.lifeInfo,
          garrisonJoined: Math.max(
            0,
            battle.lifeInfo.garrisonJoined - spareAllies.length
          ),
          ...(battle.lifeInfo.forceRows
            ? {
                forceRows: {
                  ...battle.lifeInfo.forceRows,
                  ally: battle.lifeInfo.forceRows.ally
                    .map((row) => {
                      const spare = Math.max(0, row.spareCount ?? 0);
                      if (spare <= 0) return row;
                      return {
                        ...row,
                        count: Math.max(0, row.count - spare),
                        spareCount: 0,
                      };
                    })
                    .filter((row) => row.count > 0),
                },
              }
            : {}),
        }
      : undefined;

    return {
      ...battle,
      units: nextUnits,
      turnOrder: nextTurnOrder,
      allySize: nextAllySize,
      activeTurnIndex: Math.min(
        battle.activeTurnIndex,
        Math.max(0, nextTurnOrder.length - 1)
      ),
      ...(nextLifeInfo ? { lifeInfo: nextLifeInfo } : {}),
      prestage: {
        ...battle.prestage,
        useSpareGear: false,
        stashedSpareUnits: spareAllies,
        stashedTurnOrder: [...battle.turnOrder],
        ...(prevAllyRows ? { stashedAllyForceRows: prevAllyRows } : {}),
      },
    };
  }

  // Turn back ON
  const stashed = battle.prestage.stashedSpareUnits ?? [];
  if (stashed.length === 0) {
    if (battle.prestage.useSpareGear !== false) return battle;
    return {
      ...battle,
      prestage: {
        ...battle.prestage,
        useSpareGear: true,
      },
    };
  }

  const existingIds = new Set(battle.units.map((u) => u.id));
  const toRestore = stashed.filter((u) => !existingIds.has(u.id));
  const nextUnits = [...battle.units, ...toRestore];
  const nextUnitIds = new Set(nextUnits.map((u) => u.id));
  const nextTurnOrder =
    battle.prestage.stashedTurnOrder &&
    battle.prestage.stashedTurnOrder.length > 0
      ? battle.prestage.stashedTurnOrder.filter((id) => nextUnitIds.has(id))
      : [...battle.turnOrder, ...toRestore.map((u) => u.id)];
  const nextAllySize = nextUnits.filter((u) => u.side === 'ally').length;
  const restoredAllyRows = battle.prestage.stashedAllyForceRows;
  const nextLifeInfo = battle.lifeInfo
    ? {
        ...battle.lifeInfo,
        garrisonJoined: battle.lifeInfo.garrisonJoined + toRestore.length,
        ...(battle.lifeInfo.forceRows && restoredAllyRows
          ? {
              forceRows: {
                ...battle.lifeInfo.forceRows,
                ally: restoredAllyRows,
              },
            }
          : {}),
      }
    : undefined;

  return {
    ...battle,
    units: nextUnits,
    turnOrder: nextTurnOrder,
    allySize: nextAllySize,
    ...(nextLifeInfo ? { lifeInfo: nextLifeInfo } : {}),
    prestage: {
      active: battle.prestage.active,
      appliedByUnit: battle.prestage.appliedByUnit,
      useSpareGear: true,
    },
  };
}
