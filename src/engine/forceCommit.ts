import { getCachedConfig, setCachedConfig } from './configCache';
import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  AssaultSizeRule,
  BaseFaction,
  BaseForceCommitManagerAutoOverride,
  BaseForceCommitOverride,
  BaseLifeConfig,
  BaseLifeGarrisonState,
  BaseLifeState,
  BaseRuntimeState,
  BaseSiegeConfig,
  BaseType,
  BaseTypesConfig,
  BattleForceCommitRow,
  BattleKind,
  CommanderEscortShareKey,
  Fleet,
  FleetFaction,
  ForceCommitColumnId,
  ForceCommitConfig,
  ForceCommitGroupId,
  ForceCommitLayerSource,
  ForceCommitManagerAutoConfig,
  ForceCommitMatrix,
  ForceCommitMusterConfig,
  ForceCommitReservation,
  ForceCommitRow,
  ForceCommitRowId,
  MusterOrder,
  MusterRow,
  NationConfig,
  NationForceCommitOverride,
  PilotAccount,
  SectorDefinition,
  WorldNewsEntry,
} from '../types/game';
import { getBaseSiege } from './baseSiege';
import {
  ALL_BASE_TYPES,
  getBaseLevel,
  getBaseMk,
  getSectorBaseTypeRow,
} from './baseTypes';
import { getEffectiveBattleCeiling, rollBattleSize } from './battleSize';
import { getPolicyCommitModifiers } from './nationPolicies';
import { getSectorFaction, neighbours } from './frontline';
import { getStationedReinforcementCountAt } from './baseReinforce';
import {
  getCommanderPickOptions,
  getCommanderPosition,
  getEligibleFleetsForSector,
  getEscortFleetsForBattle,
  getFleetSelfRunReservedGear,
  isCommanderFleet,
  isFleetWaitingInGatheringTaskForce,
  resolveCommanderEscortSharePct,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
} from './fleets';
import { allocateSparesAcrossGroups } from './gearRecovery';
import { isPirateIncidentId } from './pirates';

export const FORCE_COMMIT_GROUPS: readonly ForceCommitGroupId[] = [
  'local',
  'garrison',
  'orbital',
  'patrol',
] as const;

export const FORCE_COMMIT_ROWS: readonly ForceCommitRowId[] = [
  'local',
  'garrison',
  'orbital',
  'patrol',
  'fleet',
] as const;

export const FORCE_COMMIT_COLUMNS: readonly ForceCommitColumnId[] = [
  'defend',
  'assault',
  'patrol',
  'pirate',
] as const;

export const DEFAULT_FORCE_COMMIT_FILL_ORDER: readonly ForceCommitRowId[] = [
  'local',
  'fleet',
  'garrison',
  'orbital',
  'patrol',
] as const;

export const DEFAULT_FORCE_COMMIT_ROWS: ForceCommitMatrix = {
  local: { defend: 100, assault: 30, patrol: 20, pirate: 30 },
  garrison: { defend: 80, assault: 50, patrol: 20, pirate: 30 },
  orbital: { defend: 70, assault: 50, patrol: 30, pirate: 30 },
  patrol: { defend: 10, assault: 20, patrol: 100, pirate: 50 },
  fleet: { defend: 100, assault: 30, patrol: 30, pirate: 20 },
};

export const DEFAULT_FORCE_COMMIT_MUSTER_CONFIG: ForceCommitMusterConfig = {
  dialogOn: true,
  assaultRule: 'C',
  assaultAllyPct: 150,
  bigBaseTypes: [
    'capital',
    'fortress',
    'shipyard',
    'gate_station',
    'fire_platform',
  ],
  applyToEnemyAttack: true,
};

export const DEFAULT_CIVIL_FORCE_COMMIT_BUDGET = 300;
export const DEFAULT_CIVIL_FORCE_COMMIT_MAX_CELL = 90;
export const DEFAULT_CIVIL_FORCE_COMMIT_ROW: ForceCommitRow = {
  defend: 70,
  assault: 50,
  patrol: 90,
  pirate: 90,
};

export const DEFAULT_FORCE_COMMIT_CONFIG: ForceCommitConfig = {
  switchOn: true,
  rowBudget: 180,
  rows: DEFAULT_FORCE_COMMIT_ROWS,
  managerAuto: {
    enabled: true,
    besiegedAvgPct: 70,
    shiftPoints: 20,
  },
  fillOrder: [...DEFAULT_FORCE_COMMIT_FILL_ORDER],
  patrolBase: 4,
  patrolPer5Levels: 2,
  patrolPerMk: 6,
  fixedSizeAllyPct: 150,
  muster: {
    ...DEFAULT_FORCE_COMMIT_MUSTER_CONFIG,
    bigBaseTypes: [...DEFAULT_FORCE_COMMIT_MUSTER_CONFIG.bigBaseTypes],
  },
  civilRowBudget: DEFAULT_CIVIL_FORCE_COMMIT_BUDGET,
  civilRow: { ...DEFAULT_CIVIL_FORCE_COMMIT_ROW },
};

const VALID_GROUP_SET = new Set<string>(FORCE_COMMIT_GROUPS);
const VALID_ROW_SET = new Set<string>(FORCE_COMMIT_ROWS);
const VALID_BASE_TYPE_SET = new Set<string>(ALL_BASE_TYPES);

function clampInt(
  raw: unknown,
  fallback: number,
  min: number,
  max = 999_999_999
): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function sumForceCommitRow(row: ForceCommitRow): number {
  return (
    Math.max(0, Math.round(row.defend)) +
    Math.max(0, Math.round(row.assault)) +
    Math.max(0, Math.round(row.patrol)) +
    Math.max(0, Math.round(row.pirate))
  );
}

/**
 * Rescales a 4-column matrix row proportionally to exact sum `newBudget`.
 * Rounds first 3 columns and fixes the last column (`pirate`) so the sum matches exactly.
 */
export function rescaleForceCommitRow(
  row: ForceCommitRow,
  newBudget: number
): ForceCommitRow {
  const target = Math.max(0, Math.min(999_999_999, Math.round(newBudget)));
  if (target === 0) {
    return { defend: 0, assault: 0, patrol: 0, pirate: 0 };
  }
  const d0 = Math.max(0, Number.isFinite(row.defend) ? row.defend : 0);
  const a0 = Math.max(0, Number.isFinite(row.assault) ? row.assault : 0);
  const p0 = Math.max(0, Number.isFinite(row.patrol) ? row.patrol : 0);
  const r0 = Math.max(0, Number.isFinite(row.pirate) ? row.pirate : 0);
  const oldSum = d0 + a0 + p0 + r0;
  if (oldSum <= 0) {
    const q = Math.floor(target / 4);
    return {
      defend: q,
      assault: q,
      patrol: q,
      pirate: target - q * 3,
    };
  }
  let defend = Math.max(0, Math.round((d0 * target) / oldSum));
  let assault = Math.max(0, Math.round((a0 * target) / oldSum));
  let patrol = Math.max(0, Math.round((p0 * target) / oldSum));
  let pirate = target - (defend + assault + patrol);

  if (pirate < 0) {
    let excess = -pirate;
    pirate = 0;
    const cols: Array<{ key: 'defend' | 'assault' | 'patrol'; val: number }> = [
      { key: 'patrol', val: patrol },
      { key: 'assault', val: assault },
      { key: 'defend', val: defend },
    ];
    while (excess > 0) {
      cols.sort((x, y) => y.val - x.val);
      if (cols[0].val <= 0) break;
      cols[0].val -= 1;
      excess -= 1;
    }
    defend = cols.find((c) => c.key === 'defend')!.val;
    assault = cols.find((c) => c.key === 'assault')!.val;
    patrol = cols.find((c) => c.key === 'patrol')!.val;
  }

  return { defend, assault, patrol, pirate };
}

export function rescaleForceCommitMatrix(
  rows: ForceCommitMatrix,
  newBudget: number
): ForceCommitMatrix {
  const out = {} as ForceCommitMatrix;
  for (const rowId of FORCE_COMMIT_ROWS) {
    out[rowId] = rescaleForceCommitRow(
      rows[rowId] ?? DEFAULT_FORCE_COMMIT_ROWS[rowId],
      newBudget
    );
  }
  return out;
}

export function applyForceCommitRowBudget(
  cfg: ForceCommitConfig,
  newBudget: number
): ForceCommitConfig {
  const safeBudget = clampInt(newBudget, cfg.rowBudget, 0);
  return {
    ...cfg,
    rowBudget: safeBudget,
    rows: rescaleForceCommitMatrix(cfg.rows, safeBudget),
  };
}

function sanitizeForceCommitRow(
  raw: unknown,
  fallback: ForceCommitRow
): ForceCommitRow {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...fallback };
  }
  const src = raw as Partial<ForceCommitRow>;
  return {
    defend: clampInt(src.defend, fallback.defend, 0),
    assault: clampInt(src.assault, fallback.assault, 0),
    patrol: clampInt(src.patrol, fallback.patrol, 0),
    pirate: clampInt(src.pirate, fallback.pirate, 0),
  };
}

export function sanitizeCivilForceCommitRow(
  raw: unknown,
  fallback: ForceCommitRow = DEFAULT_CIVIL_FORCE_COMMIT_ROW,
  maxCell = DEFAULT_CIVIL_FORCE_COMMIT_MAX_CELL
): ForceCommitRow {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...fallback };
  }
  const src = raw as Partial<ForceCommitRow>;
  return {
    defend: clampInt(src.defend, fallback.defend, 0, maxCell),
    assault: clampInt(src.assault, fallback.assault, 0, maxCell),
    patrol: clampInt(src.patrol, fallback.patrol, 0, maxCell),
    pirate: clampInt(src.pirate, fallback.pirate, 0, maxCell),
  };
}

export function sanitizeForceCommitFillOrder(
  raw: unknown,
  fallback: readonly ForceCommitRowId[] = DEFAULT_FORCE_COMMIT_FILL_ORDER
): ForceCommitRowId[] {
  const out: ForceCommitRowId[] = [];
  const seen = new Set<ForceCommitRowId>();
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && VALID_ROW_SET.has(item)) {
        const id = item as ForceCommitRowId;
        if (!seen.has(id)) {
          seen.add(id);
          out.push(id);
        }
      }
    }
  }
  for (const id of fallback) {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function sanitizeForceCommitMusterConfig(
  raw?: Partial<ForceCommitMusterConfig> | unknown | null
): ForceCommitMusterConfig {
  const def = DEFAULT_FORCE_COMMIT_MUSTER_CONFIG;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ...def,
      bigBaseTypes: [...def.bigBaseTypes],
    };
  }
  const src = raw as Partial<ForceCommitMusterConfig>;
  const dialogOn =
    typeof src.dialogOn === 'boolean' ? src.dialogOn : def.dialogOn;
  const assaultRule: AssaultSizeRule =
    src.assaultRule === 'A' ||
    src.assaultRule === 'B' ||
    src.assaultRule === 'C'
      ? src.assaultRule
      : 'C';
  const assaultAllyPct = clampInt(
    src.assaultAllyPct,
    def.assaultAllyPct,
    100,
    999_999_999
  );
  let bigBaseTypes: BaseType[];
  if (Array.isArray(src.bigBaseTypes)) {
    const seen = new Set<BaseType>();
    bigBaseTypes = [];
    for (const item of src.bigBaseTypes) {
      if (typeof item === 'string' && VALID_BASE_TYPE_SET.has(item)) {
        const bt = item as BaseType;
        if (!seen.has(bt)) {
          seen.add(bt);
          bigBaseTypes.push(bt);
        }
      }
    }
  } else {
    bigBaseTypes = [...def.bigBaseTypes];
  }
  const applyToEnemyAttack =
    typeof src.applyToEnemyAttack === 'boolean'
      ? src.applyToEnemyAttack
      : def.applyToEnemyAttack;
  return {
    dialogOn,
    assaultRule,
    assaultAllyPct,
    bigBaseTypes,
    applyToEnemyAttack,
  };
}

export function cloneForceCommitConfig(
  cfg: ForceCommitConfig = DEFAULT_FORCE_COMMIT_CONFIG
): ForceCommitConfig {
  const rows = {} as ForceCommitMatrix;
  for (const id of FORCE_COMMIT_ROWS) {
    rows[id] = { ...(cfg.rows?.[id] ?? DEFAULT_FORCE_COMMIT_ROWS[id]) };
  }
  const muster = sanitizeForceCommitMusterConfig(cfg.muster);
  return {
    switchOn: cfg.switchOn,
    rowBudget: cfg.rowBudget,
    rows,
    managerAuto: {
      enabled: cfg.managerAuto?.enabled ?? true,
      besiegedAvgPct: cfg.managerAuto?.besiegedAvgPct ?? 70,
      shiftPoints: cfg.managerAuto?.shiftPoints ?? 20,
    },
    fillOrder: [...(cfg.fillOrder ?? DEFAULT_FORCE_COMMIT_FILL_ORDER)],
    patrolBase: cfg.patrolBase,
    patrolPer5Levels: cfg.patrolPer5Levels,
    patrolPerMk: cfg.patrolPerMk,
    fixedSizeAllyPct:
      cfg.fixedSizeAllyPct ??
      DEFAULT_FORCE_COMMIT_CONFIG.fixedSizeAllyPct ??
      150,
    muster,
    civilRowBudget: cfg.civilRowBudget ?? DEFAULT_CIVIL_FORCE_COMMIT_BUDGET,
    civilRow: { ...(cfg.civilRow ?? DEFAULT_CIVIL_FORCE_COMMIT_ROW) },
  };
}

const forceCommitConfigCache = new WeakMap<object, ForceCommitConfig>();

export function sanitizeForceCommitConfig(
  raw?: Partial<ForceCommitConfig> | unknown | null
): ForceCommitConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return cloneForceCommitConfig(DEFAULT_FORCE_COMMIT_CONFIG);
  }
  const cached = getCachedConfig(forceCommitConfigCache, raw);
  if (cached) return cached;
  const src = raw as Partial<ForceCommitConfig>;
  const switchOn =
    typeof src.switchOn === 'boolean'
      ? src.switchOn
      : DEFAULT_FORCE_COMMIT_CONFIG.switchOn;
  const rowBudget = clampInt(
    src.rowBudget,
    DEFAULT_FORCE_COMMIT_CONFIG.rowBudget,
    0
  );
  const rawRows =
    src.rows && typeof src.rows === 'object' && !Array.isArray(src.rows)
      ? (src.rows as Partial<Record<ForceCommitRowId, unknown>>)
      : {};
  const rows = {} as ForceCommitMatrix;
  for (const id of FORCE_COMMIT_ROWS) {
    const cleanRow = sanitizeForceCommitRow(
      rawRows[id],
      DEFAULT_FORCE_COMMIT_ROWS[id]
    );
    rows[id] =
      sumForceCommitRow(cleanRow) !== rowBudget
        ? rescaleForceCommitRow(cleanRow, rowBudget)
        : cleanRow;
  }
  const rawAuto =
    src.managerAuto && typeof src.managerAuto === 'object'
      ? (src.managerAuto as Partial<ForceCommitManagerAutoConfig>)
      : {};
  const managerAuto: ForceCommitManagerAutoConfig = {
    enabled:
      typeof rawAuto.enabled === 'boolean'
        ? rawAuto.enabled
        : DEFAULT_FORCE_COMMIT_CONFIG.managerAuto.enabled ?? true,
    besiegedAvgPct: clampInt(
      rawAuto.besiegedAvgPct,
      DEFAULT_FORCE_COMMIT_CONFIG.managerAuto.besiegedAvgPct,
      0,
      100
    ),
    shiftPoints: clampInt(
      rawAuto.shiftPoints,
      DEFAULT_FORCE_COMMIT_CONFIG.managerAuto.shiftPoints,
      0
    ),
  };
  const fillOrder = sanitizeForceCommitFillOrder(
    src.fillOrder,
    DEFAULT_FORCE_COMMIT_FILL_ORDER
  );
  const patrolBase = clampInt(
    src.patrolBase,
    DEFAULT_FORCE_COMMIT_CONFIG.patrolBase,
    0
  );
  const patrolPer5Levels = clampInt(
    src.patrolPer5Levels,
    DEFAULT_FORCE_COMMIT_CONFIG.patrolPer5Levels,
    0
  );
  const patrolPerMk = clampInt(
    src.patrolPerMk,
    DEFAULT_FORCE_COMMIT_CONFIG.patrolPerMk,
    0
  );
  const fixedSizeAllyPct = clampInt(
    src.fixedSizeAllyPct,
    DEFAULT_FORCE_COMMIT_CONFIG.fixedSizeAllyPct ?? 150,
    100
  );
  const muster = sanitizeForceCommitMusterConfig(src.muster);
  const civilRowBudget = clampInt(
    src.civilRowBudget,
    DEFAULT_CIVIL_FORCE_COMMIT_BUDGET,
    0,
    360
  );
  const civilRow = sanitizeCivilForceCommitRow(
    src.civilRow,
    DEFAULT_CIVIL_FORCE_COMMIT_ROW
  );
  return setCachedConfig(forceCommitConfigCache, raw, {
    switchOn,
    rowBudget,
    rows,
    managerAuto,
    fillOrder,
    patrolBase,
    patrolPer5Levels,
    patrolPerMk,
    fixedSizeAllyPct,
    muster,
    civilRowBudget,
    civilRow,
  });
}

function sanitizePartialForceCommitRows(
  raw: unknown
): Partial<Record<ForceCommitRowId, ForceCommitRow>> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;
  const out: Partial<Record<ForceCommitRowId, ForceCommitRow>> = {};
  let hasAny = false;
  for (const id of FORCE_COMMIT_ROWS) {
    if (src[id] && typeof src[id] === 'object' && !Array.isArray(src[id])) {
      out[id] = sanitizeForceCommitRow(src[id], DEFAULT_FORCE_COMMIT_ROWS[id]);
      hasAny = true;
    }
  }
  return hasAny ? out : undefined;
}

export function sanitizeNationForceCommit(
  raw: unknown
): NationForceCommitOverride | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Partial<NationForceCommitOverride>;
  const rows = sanitizePartialForceCommitRows(src.rows);
  const civilRow =
    src.civilRow && typeof src.civilRow === 'object' && !Array.isArray(src.civilRow)
      ? sanitizeCivilForceCommitRow(src.civilRow, DEFAULT_CIVIL_FORCE_COMMIT_ROW)
      : undefined;
  if (!rows && !civilRow) return undefined;
  const setBy = src.setBy === 'commander' ? 'commander' : 'council';
  return {
    ...(rows ? { rows } : {}),
    ...(civilRow ? { civilRow } : {}),
    setBy,
  };
}

export function sanitizeBaseForceCommit(
  raw: unknown
): BaseForceCommitOverride | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Partial<BaseForceCommitOverride>;
  const rows = sanitizePartialForceCommitRows(src.rows);
  const setBy =
    src.setBy === 'commander' || src.setBy === 'manager'
      ? src.setBy
      : undefined;
  const managerShiftActive =
    typeof src.managerShiftActive === 'boolean'
      ? src.managerShiftActive
      : undefined;
  let managerAuto: BaseForceCommitManagerAutoOverride | undefined;
  if (
    src.managerAuto &&
    typeof src.managerAuto === 'object' &&
    !Array.isArray(src.managerAuto)
  ) {
    const ma = src.managerAuto as Partial<BaseForceCommitManagerAutoOverride>;
    const cleanMa: BaseForceCommitManagerAutoOverride = {};
    if (typeof ma.enabled === 'boolean') cleanMa.enabled = ma.enabled;
    if (typeof ma.besiegedAvgPct === 'number' && Number.isFinite(ma.besiegedAvgPct)) {
      cleanMa.besiegedAvgPct = clampInt(ma.besiegedAvgPct, 70, 0, 100);
    }
    if (typeof ma.shiftPoints === 'number' && Number.isFinite(ma.shiftPoints)) {
      cleanMa.shiftPoints = clampInt(ma.shiftPoints, 20, 0);
    }
    if (Object.keys(cleanMa).length > 0) {
      managerAuto = cleanMa;
    }
  }
  const fillOrder =
    Array.isArray(src.fillOrder) && src.fillOrder.length > 0
      ? sanitizeForceCommitFillOrder(src.fillOrder)
      : undefined;
  let fillPct: Partial<Record<ForceCommitRowId, number>> | undefined;
  if (
    src.fillPct &&
    typeof src.fillPct === 'object' &&
    !Array.isArray(src.fillPct)
  ) {
    const rawPct = src.fillPct as Record<string, unknown>;
    const cleanPct: Partial<Record<ForceCommitRowId, number>> = {};
    for (const id of FORCE_COMMIT_ROWS) {
      const val = rawPct[id];
      if (typeof val === 'number' && Number.isFinite(val)) {
        cleanPct[id] = clampInt(val, 100, 0, 100);
      }
    }
    if (Object.keys(cleanPct).length > 0) {
      fillPct = cleanPct;
    }
  }

  const civilRow =
    src.civilRow && typeof src.civilRow === 'object' && !Array.isArray(src.civilRow)
      ? sanitizeCivilForceCommitRow(src.civilRow, DEFAULT_CIVIL_FORCE_COMMIT_ROW)
      : undefined;

  if (
    !rows &&
    !civilRow &&
    !setBy &&
    managerShiftActive === undefined &&
    !managerAuto &&
    !fillOrder &&
    !fillPct
  ) {
    return undefined;
  }
  return {
    ...(rows ? { rows } : {}),
    ...(civilRow ? { civilRow } : {}),
    ...(setBy ? { setBy } : {}),
    ...(managerShiftActive !== undefined ? { managerShiftActive } : {}),
    ...(managerAuto ? { managerAuto } : {}),
    ...(fillOrder ? { fillOrder } : {}),
    ...(fillPct ? { fillPct } : {}),
  };
}

export function sanitizeForceCommitReservations(
  raw: unknown
): ForceCommitReservation[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const out: ForceCommitReservation[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const r = item as Partial<ForceCommitReservation>;
    const ref = typeof r.ref === 'string' ? r.ref.trim() : '';
    const group =
      typeof r.group === 'string' && VALID_GROUP_SET.has(r.group)
        ? (r.group as ForceCommitGroupId)
        : null;
    const count =
      typeof r.count === 'number' && Number.isFinite(r.count)
        ? Math.max(0, Math.floor(r.count))
        : 0;
    if (!ref || !group || count <= 0) continue;
    out.push({ ref, group, count });
  }
  return out.length > 0 ? out : undefined;
}

// ---------------------------------------------------------------------------
// ITEM 1 — Squad sizes, growth, and shared pool reservations
// ---------------------------------------------------------------------------

export function computeLocalSquadSize(
  sector: Pick<SectorDefinition, 'baseType' | 'baseTypeVariant'> | null | undefined,
  life: Pick<BaseLifeState, 'buildings'> | null | undefined,
  baseTypesCfg?: Partial<BaseTypesConfig> | null
): number {
  const row = getSectorBaseTypeRow(sector, baseTypesCfg);
  const mk = getBaseMk(life);
  return Math.max(0, Math.floor(row.defenseSquad) + Math.floor(row.localPerMk) * mk);
}

export function computePatrolSquadSizeFromStats(
  baseLevel: number,
  mk: number,
  patrolTypeMult: number,
  forceCommitCfg?: Partial<ForceCommitConfig> | null
): number {
  const cfg = sanitizeForceCommitConfig(forceCommitCfg);
  const safeLevel = Math.max(0, Math.floor(baseLevel));
  const safeMk = Math.max(0, Math.floor(mk));
  const safeMult = Number.isFinite(patrolTypeMult) ? Math.max(0, patrolTypeMult) : 1;
  const baseCount =
    cfg.patrolBase +
    cfg.patrolPer5Levels * Math.floor(safeLevel / 5) +
    cfg.patrolPerMk * safeMk;
  return Math.max(0, Math.round(baseCount * safeMult));
}

export function computePatrolSquadSize(
  sector: Pick<SectorDefinition, 'baseType' | 'baseTypeVariant'> | null | undefined,
  life: Pick<BaseLifeState, 'buildings'> | null | undefined,
  forceCommitCfg?: Partial<ForceCommitConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null
): number {
  const row = getSectorBaseTypeRow(sector, baseTypesCfg);
  const level = getBaseLevel(life);
  const mk = getBaseMk(life);
  return computePatrolSquadSizeFromStats(level, mk, row.patrolTypeMult, forceCommitCfg);
}

export function getReservedBaseGearCount(
  life: Pick<BaseLifeState, 'reservations'> | null | undefined,
  group: ForceCommitGroupId
): number {
  const res = life?.reservations;
  if (!Array.isArray(res) || res.length === 0) return 0;
  let sum = 0;
  for (const r of res) {
    if (r.group === group && r.count > 0) sum += Math.floor(r.count);
  }
  return sum;
}

export function getBaseGroupPool(
  life: BaseLifeState,
  group: ForceCommitGroupId
): BaseLifeGarrisonState {
  switch (group) {
    case 'local':
      return life.localSquad ?? { ready: 0, damagedUntil: [] };
    case 'garrison':
      return life.garrison;
    case 'orbital':
      return life.support;
    case 'patrol':
      return life.patrolSquad ?? { ready: 0, damagedUntil: [] };
  }
}

export function setBaseGroupPool(
  life: BaseLifeState,
  group: ForceCommitGroupId,
  pool: BaseLifeGarrisonState
): BaseLifeState {
  switch (group) {
    case 'local':
      return { ...life, localSquad: pool };
    case 'garrison':
      return { ...life, garrison: pool };
    case 'orbital':
      return { ...life, support: pool };
    case 'patrol':
      return { ...life, patrolSquad: pool };
  }
}

/**
 * Fills missing `localSquad` / `patrolSquad` once (on init or legacy save load).
 */
export function ensureLifeLocalAndPatrolSquads(
  life: BaseLifeState,
  sector: Pick<SectorDefinition, 'baseType' | 'baseTypeVariant'> | null | undefined,
  forceCommitCfg?: Partial<ForceCommitConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null
): BaseLifeState {
  if (life.localSquad && life.patrolSquad) return life;
  const localSize = computeLocalSquadSize(sector, life, baseTypesCfg);
  const patrolSize = computePatrolSquadSize(
    sector,
    life,
    forceCommitCfg,
    baseTypesCfg
  );
  return {
    ...life,
    localSquad: life.localSquad ?? { ready: localSize, damagedUntil: [] },
    patrolSquad: life.patrolSquad ?? { ready: patrolSize, damagedUntil: [] },
  };
}

/**
 * Daily life update growth for `localSquad` and `patrolSquad`.
 * Recomputes target from current level & MK; grows ready GEAR up to target, never shrinks ready.
 */
export function syncBaseSquadGrowth(
  life: BaseLifeState,
  sector: Pick<SectorDefinition, 'baseType' | 'baseTypeVariant'> | null | undefined,
  forceCommitCfg?: Partial<ForceCommitConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null
): BaseLifeState {
  const targetLocal = computeLocalSquadSize(sector, life, baseTypesCfg);
  const targetPatrol = computePatrolSquadSize(
    sector,
    life,
    forceCommitCfg,
    baseTypesCfg
  );

  const curLocal = life.localSquad;
  let nextLocal = curLocal;
  if (!curLocal) {
    nextLocal = { ready: targetLocal, damagedUntil: [] };
  } else {
    const totalLocal =
      curLocal.ready +
      curLocal.damagedUntil.length +
      getReservedBaseGearCount(life, 'local');
    if (targetLocal > totalLocal) {
      nextLocal = {
        ...curLocal,
        ready: curLocal.ready + (targetLocal - totalLocal),
      };
    }
  }

  const curPatrol = life.patrolSquad;
  let nextPatrol = curPatrol;
  if (!curPatrol) {
    nextPatrol = { ready: targetPatrol, damagedUntil: [] };
  } else {
    const totalPatrol =
      curPatrol.ready +
      curPatrol.damagedUntil.length +
      getReservedBaseGearCount(life, 'patrol');
    if (targetPatrol > totalPatrol) {
      nextPatrol = {
        ...curPatrol,
        ready: curPatrol.ready + (targetPatrol - totalPatrol),
      };
    }
  }

  if (nextLocal === life.localSquad && nextPatrol === life.patrolSquad) {
    return life;
  }
  return {
    ...life,
    localSquad: nextLocal,
    patrolSquad: nextPatrol,
  };
}

/**
 * Reserves up to `n` ready GEAR from `(sectorId, group)` under `ref`.
 * Reserved GEAR are immediately removed from `ready` so another battle/mission cannot use them.
 */
export function reserveBaseGear(
  pilot: PilotAccount,
  sectorId: string,
  group: ForceCommitGroupId,
  n: number,
  ref: string
): PilotAccount {
  const cleanRef = ref.trim();
  const want = Math.max(0, Math.floor(n));
  if (!cleanRef || want <= 0) return pilot;
  const bs = pilot.baseStates?.[sectorId];
  const life = bs?.life;
  if (!bs || !life) return pilot;

  const pool = getBaseGroupPool(life, group);
  const take = Math.min(Math.max(0, Math.floor(pool.ready)), want);
  if (take <= 0) return pilot;

  const nextPool: BaseLifeGarrisonState = {
    ...pool,
    ready: pool.ready - take,
  };
  const existingRes = life.reservations ?? [];
  const nextRes: ForceCommitReservation[] = [
    ...existingRes,
    { ref: cleanRef, group, count: take },
  ];
  const nextLife: BaseLifeState = {
    ...setBaseGroupPool(life, group, nextPool),
    reservations: nextRes,
  };
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...bs,
        life: nextLife,
      },
    },
  };
}

/**
 * Releases reserved GEAR back to `ready`.
 * Accepts either `(pilot, ref)` to release across all bases/groups,
 * or `(pilot, ref, sectorId, group)` to scope to a specific base/group.
 */
export function releaseBaseGear(
  pilot: PilotAccount,
  ref: string,
  sectorId?: string,
  group?: ForceCommitGroupId
): PilotAccount {
  const cleanRef = ref.trim();
  if (!cleanRef) return pilot;

  const targetIds = sectorId
    ? [sectorId]
    : Object.keys(pilot.baseStates ?? {});
  let changed = false;
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...pilot.baseStates,
  };

  for (const sid of targetIds) {
    const bs = nextBaseStates[sid];
    const life = bs?.life;
    const resList = life?.reservations;
    if (!bs || !life || !Array.isArray(resList) || resList.length === 0) {
      continue;
    }
    const remaining: ForceCommitReservation[] = [];
    const returnedByGroup: Partial<Record<ForceCommitGroupId, number>> = {};
    let removedAny = false;
    for (const r of resList) {
      const matchRef = r.ref === cleanRef;
      const matchGroup = !group || r.group === group;
      if (matchRef && matchGroup) {
        returnedByGroup[r.group] = (returnedByGroup[r.group] ?? 0) + r.count;
        removedAny = true;
      } else {
        remaining.push(r);
      }
    }
    if (!removedAny) continue;

    let nextLife: BaseLifeState = { ...life };
    for (const g of FORCE_COMMIT_GROUPS) {
      const addBack = returnedByGroup[g] ?? 0;
      if (addBack > 0) {
        const pool = getBaseGroupPool(nextLife, g);
        nextLife = setBaseGroupPool(nextLife, g, {
          ...pool,
          ready: pool.ready + addBack,
        });
      }
    }
    if (remaining.length > 0) {
      nextLife.reservations = remaining;
    } else {
      delete nextLife.reservations;
    }
    nextBaseStates[sid] = {
      ...bs,
      life: nextLife,
    };
    changed = true;
  }

  return changed ? { ...pilot, baseStates: nextBaseStates } : pilot;
}

// ---------------------------------------------------------------------------
// ITEM 2 — Matrix layers, policy hook, and daily manager auto
// ---------------------------------------------------------------------------

/**
 * Policy shift hook (BR-14: active national policy adjustments for row/col).
 */
export function getPolicyCommitShift(
  pilot: PilotAccount,
  sectorId: string,
  row: ForceCommitRowId,
  col: ForceCommitColumnId,
  rawNationCfg?: Partial<NationConfig> | null
): number {
  const faction = getSectorFaction(pilot, sectorId);
  if (faction !== 'allied' && faction !== 'hostile') return 0;
  return getPolicyCommitModifiers(pilot, faction, row, col, rawNationCfg).shift;
}

export function getEffectiveForceCommitManagerAuto(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  rawCfg?: Partial<ForceCommitConfig> | null
): Required<ForceCommitManagerAutoConfig> {
  const cfg = sanitizeForceCommitConfig(rawCfg);
  const baseOverride = pilot.baseStates?.[sectorId]?.forceCommit?.managerAuto;
  return {
    enabled:
      baseOverride?.enabled !== undefined
        ? baseOverride.enabled
        : cfg.managerAuto.enabled ?? true,
    besiegedAvgPct:
      baseOverride?.besiegedAvgPct !== undefined
        ? baseOverride.besiegedAvgPct
        : cfg.managerAuto.besiegedAvgPct,
    shiftPoints:
      baseOverride?.shiftPoints !== undefined
        ? baseOverride.shiftPoints
        : cfg.managerAuto.shiftPoints,
  };
}

export function getEffectiveForceCommitFillOrder(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  rawCfg?: Partial<ForceCommitConfig> | null
): ForceCommitRowId[] {
  const cfg = sanitizeForceCommitConfig(rawCfg);
  const baseOrder = pilot.baseStates?.[sectorId]?.forceCommit?.fillOrder;
  if (Array.isArray(baseOrder) && baseOrder.length > 0) {
    return sanitizeForceCommitFillOrder(baseOrder, cfg.fillOrder);
  }
  return [...cfg.fillOrder];
}

export function getEffectiveForceCommitFillPct(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  rowId: ForceCommitRowId
): number {
  const raw = pilot.baseStates?.[sectorId]?.forceCommit?.fillPct?.[rowId];
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return clampInt(raw, 100, 0, 100);
  }
  return 100;
}

export function getEffectiveForceCommitPct(
  pilot: PilotAccount,
  sectorId: string,
  rowId: ForceCommitRowId,
  colId: ForceCommitColumnId,
  rawCfg?: Partial<ForceCommitConfig> | null,
  rawNationCfg?: Partial<NationConfig> | null
): { pct: number; layer: ForceCommitLayerSource } {
  const cfg = sanitizeForceCommitConfig(rawCfg);
  const bs = pilot.baseStates?.[sectorId];
  const faction = getSectorFaction(pilot, sectorId);

  let basePct: number;
  let layer: ForceCommitLayerSource;

  const baseRow = bs?.forceCommit?.rows?.[rowId];
  if (baseRow && typeof baseRow[colId] === 'number' && Number.isFinite(baseRow[colId])) {
    basePct = baseRow[colId];
    layer = bs?.forceCommit?.setBy === 'commander' ? 'commander' : 'base';
  } else if (
    faction === 'allied' &&
    pilot.nationForceCommit?.rows?.[rowId] &&
    typeof pilot.nationForceCommit.rows[rowId]![colId] === 'number' &&
    Number.isFinite(pilot.nationForceCommit.rows[rowId]![colId])
  ) {
    basePct = pilot.nationForceCommit.rows[rowId]![colId];
    layer = pilot.nationForceCommit.setBy === 'commander' ? 'commander' : 'nation';
  } else {
    basePct = cfg.rows[rowId][colId];
    layer = 'admin';
  }

  const policyMods =
    faction === 'allied' || faction === 'hostile'
      ? getPolicyCommitModifiers(pilot, faction, rowId, colId, rawNationCfg)
      : { shift: 0, budgetDelta: 0 };
  const budgetMult =
    policyMods.budgetDelta !== 0
      ? Math.max(0, 1 + policyMods.budgetDelta / 100)
      : 1;
  const rescaled = basePct * budgetMult;
  return {
    pct: Math.max(0, Math.round(rescaled + policyMods.shift)),
    layer,
  };
}

export function getEffectiveCivilForceCommitRow(
  pilot: Pick<PilotAccount, 'baseStates' | 'nationForceCommit'>,
  sectorId: string,
  rawCfg?: Partial<ForceCommitConfig> | null
): { row: ForceCommitRow; layer: ForceCommitLayerSource; budget: number } {
  const cfg = sanitizeForceCommitConfig(rawCfg);
  const budget = cfg.civilRowBudget ?? DEFAULT_CIVIL_FORCE_COMMIT_BUDGET;
  const bs = pilot.baseStates?.[sectorId];
  const faction = getSectorFaction(pilot, sectorId);
  if (bs?.forceCommit?.civilRow) {
    return {
      row: sanitizeCivilForceCommitRow(
        bs.forceCommit.civilRow,
        DEFAULT_CIVIL_FORCE_COMMIT_ROW
      ),
      layer: bs.forceCommit.setBy === 'commander' ? 'commander' : 'base',
      budget,
    };
  }
  if (faction === 'allied' && pilot.nationForceCommit?.civilRow) {
    return {
      row: sanitizeCivilForceCommitRow(
        pilot.nationForceCommit.civilRow,
        DEFAULT_CIVIL_FORCE_COMMIT_ROW
      ),
      layer: pilot.nationForceCommit.setBy === 'commander' ? 'commander' : 'nation',
      budget,
    };
  }
  return {
    row: sanitizeCivilForceCommitRow(
      cfg.civilRow,
      DEFAULT_CIVIL_FORCE_COMMIT_ROW
    ),
    layer: 'admin',
    budget,
  };
}

export function setBaseCivilForceCommitRow(
  pilot: PilotAccount,
  sectorId: string,
  civilRow: ForceCommitRow,
  setBy: 'manager' | 'commander' = 'commander'
): PilotAccount {
  const bs = pilot.baseStates?.[sectorId];
  if (!bs) return pilot;
  const cleanRow = sanitizeCivilForceCommitRow(
    civilRow,
    DEFAULT_CIVIL_FORCE_COMMIT_ROW
  );
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...bs,
        forceCommit: {
          ...(bs.forceCommit ?? {}),
          civilRow: cleanRow,
          setBy,
          ...(setBy === 'commander' ? { managerShiftActive: false } : {}),
        },
      },
    },
  };
}

export interface ForceCommitManagerTickOptions {
  forceCommitCfg?: Partial<ForceCommitConfig> | null;
  baseSiegeCfg?: Partial<BaseSiegeConfig> | null;
  baseLifeCfg?: Partial<BaseLifeConfig> | null;
  baseTypesCfg?: Partial<BaseTypesConfig> | null;
}

export interface ForceCommitManagerTickResult {
  pilot: PilotAccount;
  news: WorldNewsEntry[];
}

/**
 * Daily manager auto shift for BOTH factions:
 * - Skips bases whose `baseState.forceCommit.setBy === 'commander'`.
 * - When effective `managerAuto.enabled` is true AND base is besieged (`avg(HP%, shield%) < besiegedAvgPct`)
 *   or under raid (`underAttack`): moves `shiftPoints` from `assault` to `defend` in every row (clamped at 0).
 * - Logs `"Trưởng căn cứ <căn cứ> chuyển sang ưu tiên phòng thủ"` once per activation.
 * - Otherwise removes the manager auto shift when it was active.
 */
export function tickForceCommitManagerAutoForDay(
  pilot: PilotAccount,
  day: number,
  opts?: ForceCommitManagerTickOptions
): ForceCommitManagerTickResult {
  const cfg = sanitizeForceCommitConfig(opts?.forceCommitCfg);
  if (!cfg.switchOn) return { pilot, news: [] };

  const safeDay = Math.max(0, Math.floor(day));
  const nodes = getMapNodes();
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...pilot.baseStates,
  };
  const emittedNews: WorldNewsEntry[] = [];
  let changed = false;

  for (const node of nodes) {
    const bs = nextBaseStates[node.id];
    if (!bs || !bs.life) continue;
    const faction: BaseFaction = getSectorFaction(pilot, node.id);
    if (faction === 'neutral') continue;

    // Commander-set base layer is NEVER overwritten by manager auto
    if (bs.forceCommit?.setBy === 'commander') continue;

    const autoCfg = getEffectiveForceCommitManagerAuto(pilot, node.id, cfg);
    const siege = getBaseSiege(
      bs,
      node.baseType,
      opts?.baseSiegeCfg,
      opts?.baseLifeCfg as BaseLifeConfig | undefined,
      opts?.baseTypesCfg,
      node.baseTypeVariant
    );
    const hpPct = siege.maxHp > 0 ? (siege.hp / siege.maxHp) * 100 : 100;
    const shieldPct =
      siege.maxShield > 0 ? (siege.shield / siege.maxShield) * 100 : 100;
    const avgPct = (hpPct + shieldPct) / 2;
    const isBesiegedOrRaid =
      Boolean(bs.underAttack) || avgPct < autoCfg.besiegedAvgPct;
    const shouldShift = autoCfg.enabled && isBesiegedOrRaid;
    const wasActive = Boolean(bs.forceCommit?.managerShiftActive);

    if (shouldShift) {
      const shiftedRows: Partial<Record<ForceCommitRowId, ForceCommitRow>> = {};
      for (const rowId of FORCE_COMMIT_ROWS) {
        const parentRow =
          (faction === 'allied'
            ? pilot.nationForceCommit?.rows?.[rowId]
            : undefined) ?? cfg.rows[rowId];
        const move = Math.min(
          Math.max(0, Math.round(parentRow.assault)),
          Math.max(0, Math.round(autoCfg.shiftPoints))
        );
        shiftedRows[rowId] = {
          ...parentRow,
          defend: Math.round(parentRow.defend) + move,
          assault: Math.max(0, Math.round(parentRow.assault) - move),
        };
      }
      const parentCivil =
        (faction === 'allied' ? pilot.nationForceCommit?.civilRow : undefined) ??
        cfg.civilRow ??
        DEFAULT_CIVIL_FORCE_COMMIT_ROW;
      const civilMove = Math.min(
        Math.max(0, Math.round(parentCivil.assault)),
        Math.max(0, Math.round(autoCfg.shiftPoints)),
        Math.max(0, DEFAULT_CIVIL_FORCE_COMMIT_MAX_CELL - Math.round(parentCivil.defend))
      );
      const shiftedCivilRow: ForceCommitRow = {
        ...parentCivil,
        defend: Math.min(
          DEFAULT_CIVIL_FORCE_COMMIT_MAX_CELL,
          Math.round(parentCivil.defend) + civilMove
        ),
        assault: Math.max(0, Math.round(parentCivil.assault) - civilMove),
      };
      const nextFc: BaseForceCommitOverride = {
        ...(bs.forceCommit ?? {}),
        rows: shiftedRows,
        civilRow: shiftedCivilRow,
        setBy: 'manager',
        managerShiftActive: true,
      };
      nextBaseStates[node.id] = {
        ...bs,
        forceCommit: nextFc,
      };
      changed = true;
      if (!wasActive) {
        emittedNews.push({
          day: safeDay,
          kind: 'managers',
          sectorId: node.id,
          params: {
            type: 'force_commit_defend',
          },
        });
      }
    } else if (wasActive) {
      const rest: BaseForceCommitOverride = { ...(bs.forceCommit ?? {}) };
      delete rest.rows;
      delete rest.civilRow;
      delete rest.setBy;
      delete rest.managerShiftActive;
      const hasOtherOverrides =
        rest.managerAuto !== undefined || rest.fillOrder !== undefined;
      const nextBs: BaseRuntimeState = { ...bs };
      if (hasOtherOverrides) {
        nextBs.forceCommit = rest;
      } else {
        delete nextBs.forceCommit;
      }
      nextBaseStates[node.id] = nextBs;
      changed = true;
    }
  }

  return {
    pilot: changed ? { ...pilot, baseStates: nextBaseStates } : pilot,
    news: emittedNews,
  };
}

// ---------------------------------------------------------------------------
// ITEM 3 & ITEM 4 & ITEM 5 — Who commits, ceiling/fillOrder, and view helper
// ---------------------------------------------------------------------------

/**
 * Returns true if the base at `sectorId` belongs to a faction (allied or hostile)
 * and has a live `life` state (pool). Neutral bases return false and keep REINF-1.
 */
export function hasBaseForcePool(
  pilot: Pick<PilotAccount, 'baseStates' | 'fleets'>,
  sectorId: string,
  fleetsCfg?: Partial<import('../types/game').FleetsConfig> | null
): boolean {
  const bs = pilot.baseStates?.[sectorId];
  const faction = getSectorFaction(pilot, sectorId);
  if (faction === 'neutral') return false;
  if (bs?.life) return true;
  const fleetFaction: FleetFaction = faction === 'allied' ? 'ally' : 'enemy';
  return getEligibleFleetsForSector(pilot, fleetFaction, sectorId, fleetsCfg).some(
    (f) => f.pool.ready > 0
  );
}

export interface PlannedForceUnitSpec {
  sectorId: string;
  group: ForceCommitRowId;
  layer: ForceCommitLayerSource;
  poolIndex: number;
  spare?: boolean;
  fleetId?: string;
  fleetName?: string;
  /** CMDR-1c: True when this planned unit belongs to a commander escort fleet. */
  escort?: boolean;
}

export interface ForceCommitSidePlan {
  hasCommittingBase: boolean;
  /** CMDR-1c: True when one or more commander escort fleet units were planned on this side. */
  hasEscorts?: boolean;
  /** CMDR-1c: Base-only total requested GEAR (before escorts & keepHome), used for defend enemy cap & patrol sizing. */
  baseTotalRequested?: number;
  committingSectorIds: string[];
  rows: BattleForceCommitRow[];
  specs: PlannedForceUnitSpec[];
  totalRequested: number;
  totalCommitted: number;
  stayedHome: number;
  effectiveFillOrder: ForceCommitRowId[];
}

export interface BattleForceCommitPlan {
  active: boolean;
  battleCeiling: number;
  allyCeiling?: number;
  enemyCeiling?: number;
  ally: ForceCommitSidePlan;
  enemy: ForceCommitSidePlan;
}

export function computeFixedSizeAllyCap(
  enemySize: number,
  fixedSizeAllyPct: number,
  battleCeiling: number
): number {
  const safeCeiling = Math.max(1, Math.floor(battleCeiling));
  const safeEnemy = Math.max(1, Math.min(safeCeiling, Math.floor(enemySize)));
  const safePct = Math.max(100, Number.isFinite(fixedSizeAllyPct) ? fixedSizeAllyPct : 150);
  return Math.min(safeCeiling, Math.floor((safeEnemy * safePct) / 100));
}

export function getAssaultAttackerCap(
  _pilot: Pick<PilotAccount, 'baseStates'> | null | undefined,
  targetSectorId: string,
  defenderCount: number,
  cfg:
    | ForceCommitConfig
    | ForceCommitMusterConfig
    | Partial<ForceCommitConfig>
    | null
    | undefined,
  battleCeiling: number
): number {
  const safeCeiling = Math.max(1, Math.floor(battleCeiling));
  const rawMuster =
    cfg && typeof cfg === 'object' && 'assaultRule' in cfg
      ? (cfg as Partial<ForceCommitMusterConfig>)
      : (cfg as Partial<ForceCommitConfig> | null | undefined)?.muster;
  const muster = sanitizeForceCommitMusterConfig(rawMuster);
  if (muster.assaultRule === 'A') {
    return safeCeiling;
  }
  if (muster.assaultRule === 'C') {
    const node = getMapNodeById(targetSectorId);
    if (node && muster.bigBaseTypes.includes(node.baseType)) {
      return safeCeiling;
    }
  }
  return computeFixedSizeAllyCap(
    defenderCount,
    muster.assaultAllyPct,
    safeCeiling
  );
}

export function isFixedSizeBattle(
  kind: BattleKind,
  sizeOverride: number | null | undefined
): boolean {
  return (
    typeof sizeOverride === 'number' &&
    Number.isFinite(sizeOverride) &&
    sizeOverride > 0 &&
    kind !== 'defend' &&
    kind !== 'assault'
  );
}

interface CommittingBaseRole {
  sectorId: string;
  column: ForceCommitColumnId;
}

function resolveCommittingBasesBySide(
  pilot: PilotAccount,
  sectorId: string,
  kind: BattleKind,
  sourceId?: string | null,
  allowFixedSizeKinds = false,
  fleetsCfg?: Partial<import('../types/game').FleetsConfig> | null
): { ally: CommittingBaseRole[]; enemy: CommittingBaseRole[] } {
  const ally: CommittingBaseRole[] = [];
  const enemy: CommittingBaseRole[] = [];
  const holderFaction = getSectorFaction(pilot, sectorId);
  const holderHasPool = hasBaseForcePool(pilot, sectorId, fleetsCfg);
  const isPirate = kind === 'event' && isPirateIncidentId(sourceId);

  if (kind === 'defend') {
    if (holderHasPool) {
      if (holderFaction === 'allied') {
        ally.push({ sectorId, column: 'defend' });
      } else if (holderFaction === 'hostile') {
        enemy.push({ sectorId, column: 'defend' });
      }
    }
    const attackerFaction: BaseFaction =
      holderFaction === 'allied' ? 'hostile' : 'allied';
    for (const nbId of neighbours(sectorId)) {
      if (nbId === sectorId) continue;
      if (
        getSectorFaction(pilot, nbId) === attackerFaction &&
        hasBaseForcePool(pilot, nbId, fleetsCfg)
      ) {
        if (attackerFaction === 'allied') {
          ally.push({ sectorId: nbId, column: 'assault' });
        } else {
          enemy.push({ sectorId: nbId, column: 'assault' });
        }
      }
    }
  } else if (kind === 'assault') {
    if (holderHasPool) {
      if (holderFaction === 'hostile') {
        enemy.push({ sectorId, column: 'defend' });
      } else if (holderFaction === 'allied') {
        ally.push({ sectorId, column: 'defend' });
      }
    }
    for (const nbId of neighbours(sectorId)) {
      if (nbId === sectorId) continue;
      if (
        getSectorFaction(pilot, nbId) === 'allied' &&
        hasBaseForcePool(pilot, nbId, fleetsCfg)
      ) {
        ally.push({ sectorId: nbId, column: 'assault' });
      }
    }
  } else if (kind === 'patrol') {
    if (holderFaction === 'allied' && holderHasPool) {
      ally.push({ sectorId, column: 'patrol' });
    }
  } else if (isPirate) {
    if (holderFaction === 'allied' && holderHasPool) {
      ally.push({ sectorId, column: 'pirate' });
    }
  } else if (holderFaction === 'allied' && holderHasPool && kind === 'mission') {
    const missions = pilot.baseStates?.[sectorId]?.life?.missions;
    const matchedMission =
      Array.isArray(missions) && sourceId
        ? missions.find((m) => m.id === sourceId)
        : undefined;
    const col: ForceCommitColumnId =
      matchedMission?.kind === 'truy_quet' ? 'pirate' : 'patrol';
    ally.push({ sectorId, column: col });
  } else if (allowFixedSizeKinds && holderFaction === 'allied' && holderHasPool) {
    if (kind === 'event') {
      ally.push({ sectorId, column: 'pirate' });
    }
  }

  return { ally, enemy };
}

export function pickRandomPoolIndices(
  ready: number,
  count: number,
  rng: () => number
): number[] {
  if (count <= 0 || ready <= 0) return [];
  const take = Math.min(ready, count);
  const swapped = new Map<number, number>();
  const out: number[] = [];
  for (let i = 0; i < take; i++) {
    const j = i + Math.floor(rng() * (ready - i));
    const valI = swapped.get(i) ?? i;
    const valJ = swapped.get(j) ?? j;
    out.push(valJ);
    if (j !== i) {
      swapped.set(j, valI);
    }
  }
  return out;
}

export function resolveEscortShareKey(
  kind: BattleKind,
  sourceId?: string | null
): CommanderEscortShareKey {
  if (kind === 'defend') return 'defend';
  if (kind === 'assault') return 'assault';
  if (kind === 'patrol') return 'patrol';
  if (kind === 'mission') return 'mission';
  return isPirateIncidentId(sourceId) ? 'pirate' : 'mission';
}

interface SideCandidateBucket {
  sectorId: string;
  group: ForceCommitRowId;
  layer: ForceCommitLayerSource;
  requested: number;
  normalReady: number;
  effectiveReady: number;
  indices: number[];
  fleetId?: string;
  fleetName?: string;
}

function collectBaseCandidateBuckets(
  pilot: PilotAccount,
  roles: CommittingBaseRole[],
  effectiveFillOrder: ForceCommitRowId[],
  cfg: ForceCommitConfig,
  rng: () => number,
  opts?: {
    useSpares?: boolean;
    adminConfig?: Partial<AdminConfig>;
    faction?: FleetFaction;
    excludeFleetIds?: ReadonlySet<string>;
  }
): { buckets: SideCandidateBucket[]; totalRequested: number } {
  const buckets: SideCandidateBucket[] = [];
  let totalRequested = 0;
  const useSpares = opts?.useSpares !== false;
  const currentDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const faction: FleetFaction = opts?.faction ?? 'ally';

  for (const role of roles) {
    const life = pilot.baseStates?.[role.sectorId]?.life;
    if (life) {
      const node = getMapNodeById(role.sectorId);
      const spareAlloc = useSpares
        ? allocateSparesAcrossGroups(node, life, currentDay, {
            baseLifeCfg: opts?.adminConfig?.baseLife,
            baseTypesCfg: opts?.adminConfig?.baseTypes,
            gearRecoveryCfg: opts?.adminConfig?.gearRecovery,
            fillOrder: effectiveFillOrder,
          })
        : null;

      for (const group of FORCE_COMMIT_GROUPS) {
        const baseReady = Math.max(
          0,
          Math.floor(getBaseGroupPool(life, group).ready)
        );
        const stationedReinforce =
          group === 'garrison'
            ? getStationedReinforcementCountAt(
                pilot,
                role.sectorId,
                faction === 'ally' ? 'allied' : 'hostile'
              )
            : 0;
        const normalReady = baseReady + stationedReinforce;
        const spareReady = spareAlloc ? spareAlloc.spareFlyingByGroup[group] : 0;
        const effectiveReady = normalReady + spareReady;
        if (effectiveReady <= 0) continue;
        const sourceFillPct = getEffectiveForceCommitFillPct(
          pilot,
          role.sectorId,
          group
        );
        if (sourceFillPct <= 0) continue;
        const sourceCap = Math.floor((effectiveReady * sourceFillPct) / 100);
        if (sourceCap <= 0) continue;
        const { pct, layer } = getEffectiveForceCommitPct(
          pilot,
          role.sectorId,
          group,
          role.column,
          cfg
        );
        if (pct <= 0) continue;
        const requested = Math.min(
          sourceCap,
          Math.ceil((pct / 100) * effectiveReady)
        );
        if (requested <= 0) continue;
        const indices = pickRandomPoolIndices(effectiveReady, requested, rng);
        buckets.push({
          sectorId: role.sectorId,
          group,
          layer,
          requested,
          normalReady,
          effectiveReady,
          indices,
        });
        totalRequested += requested;
      }
    }

    // BR-18a ITEM 3: Eligible stationed fleets join force commit as row 'fleet'
    // using their own missionPct (priority fleet > base > nation > Admin).
    const eligibleFleets = getEligibleFleetsForSector(
      pilot,
      faction,
      role.sectorId,
      opts?.adminConfig?.fleets
    );
    for (const fleet of eligibleFleets) {
      if (opts?.excludeFleetIds?.has(fleet.id)) continue;
      const ready = Math.max(0, Math.floor(fleet.pool.ready));
      if (ready <= 0) continue;
      const rawFleetPct = fleet.missionPct?.[role.column];
      let pct: number;
      let layer: ForceCommitLayerSource;
      if (typeof rawFleetPct === 'number' && Number.isFinite(rawFleetPct)) {
        pct = Math.max(0, Math.min(100, Math.round(rawFleetPct)));
        layer = 'fleet';
      } else {
        const fallback = getEffectiveForceCommitPct(
          pilot,
          role.sectorId,
          'fleet',
          role.column,
          cfg
        );
        pct = fallback.pct;
        layer = fallback.layer;
      }
      if (pct <= 0) continue;
      const requested = Math.min(ready, Math.ceil((pct / 100) * ready));
      if (requested <= 0) continue;
      const indices = pickRandomPoolIndices(ready, requested, rng);
      buckets.push({
        sectorId: role.sectorId,
        group: 'fleet',
        layer,
        requested,
        normalReady: ready,
        effectiveReady: ready,
        indices,
        fleetId: fleet.id,
        fleetName: fleet.name,
      });
      totalRequested += requested;
    }
  }

  // Order buckets by effectiveFillOrder (data-driven, not hardcoded)
  const orderRank = new Map<ForceCommitRowId, number>();
  effectiveFillOrder.forEach((rowId, idx) => orderRank.set(rowId, idx));
  buckets.sort((a, b) => {
    const ra = orderRank.get(a.group) ?? 999;
    const rb = orderRank.get(b.group) ?? 999;
    if (ra !== rb) return ra - rb;
    return 0;
  });

  return { buckets, totalRequested };
}

function buildSideCommitPlan(
  pilot: PilotAccount,
  roles: CommittingBaseRole[],
  primarySectorId: string,
  nonBaseCount: number,
  battleCeiling: number,
  cfg: ForceCommitConfig,
  rng: () => number,
  opts?: {
    useSpares?: boolean;
    adminConfig?: Partial<AdminConfig>;
    faction?: FleetFaction;
    escortFleets?: readonly Fleet[];
    escortSharePct?: number;
    baseKeepHomePct?: number;
    escortCount?: number;
    excludeFleetIds?: ReadonlySet<string>;
    preCollected?: { buckets: SideCandidateBucket[]; totalRequested: number };
  }
): ForceCommitSidePlan {
  const effectiveFillOrder = getEffectiveForceCommitFillOrder(
    pilot,
    primarySectorId,
    cfg
  );
  const faction: FleetFaction = opts?.faction ?? 'ally';
  const escortFleets =
    faction === 'ally' && Array.isArray(opts?.escortFleets)
      ? opts.escortFleets
      : [];
  let escortReadyTotal = 0;
  for (const ef of escortFleets) {
    escortReadyTotal += Math.max(0, Math.floor(ef.pool.ready));
  }
  const hasManualEscort =
    typeof opts?.escortCount === 'number' && Number.isFinite(opts.escortCount);
  const manualEscortRequested = hasManualEscort
    ? Math.max(0, Math.floor(opts!.escortCount!))
    : undefined;
  const escortsActive =
    faction === 'ally' &&
    escortReadyTotal > 0 &&
    (manualEscortRequested === undefined || manualEscortRequested > 0);

  if (roles.length === 0 && !escortsActive) {
    return {
      hasCommittingBase: false,
      baseTotalRequested: 0,
      committingSectorIds: [],
      rows: [],
      specs: [],
      totalRequested: 0,
      totalCommitted: 0,
      stayedHome: 0,
      effectiveFillOrder,
    };
  }

  const collected =
    opts?.preCollected ??
    (roles.length > 0
      ? collectBaseCandidateBuckets(
          pilot,
          roles,
          effectiveFillOrder,
          cfg,
          rng,
          opts
        )
      : { buckets: [], totalRequested: 0 });
  const { buckets, totalRequested: baseTotalRequested } = collected;

  const places = Math.max(
    0,
    Math.floor(battleCeiling) - Math.max(0, Math.floor(nonBaseCount))
  );

  // Fast path (NO escort fleets or escortCount === 0): exact existing rules & zero keepHome.
  if (!escortsActive) {
    let remainingSlots = places;
    const rows: BattleForceCommitRow[] = [];
    const specs: PlannedForceUnitSpec[] = [];
    let totalCommitted = 0;

    for (const bucket of buckets) {
      if (remainingSlots <= 0) break;
      const take = Math.min(bucket.requested, remainingSlots);
      if (take <= 0) continue;
      remainingSlots -= take;
      totalCommitted += take;
      const normalTake = Math.min(bucket.normalReady, take);
      const spareTake = Math.max(0, take - normalTake);
      rows.push({
        sectorId: bucket.sectorId,
        group: bucket.group,
        count: take,
        layer: bucket.layer,
        ...(spareTake > 0 ? { spareCount: spareTake } : {}),
        ...(bucket.fleetId ? { fleetId: bucket.fleetId } : {}),
        ...(bucket.fleetName ? { fleetName: bucket.fleetName } : {}),
      });
      for (let i = 0; i < take; i++) {
        specs.push({
          sectorId: bucket.sectorId,
          group: bucket.group,
          layer: bucket.layer,
          poolIndex: bucket.indices[i] ?? i,
          ...(i >= normalTake ? { spare: true } : {}),
          ...(bucket.fleetId ? { fleetId: bucket.fleetId } : {}),
          ...(bucket.fleetName ? { fleetName: bucket.fleetName } : {}),
        });
      }
    }

    return {
      hasCommittingBase: roles.length > 0,
      baseTotalRequested,
      committingSectorIds: roles.map((r) => r.sectorId),
      rows,
      specs,
      totalRequested: baseTotalRequested,
      totalCommitted,
      stayedHome: Math.max(0, baseTotalRequested - totalCommitted),
      effectiveFillOrder,
    };
  }

  // CMDR-1c ITEM 2b: 4-pass place allocation (escorts + base with keepHomePct).
  const sharePct = Math.max(0, Math.min(100, Math.round(opts?.escortSharePct ?? 50)));
  const keepHomePct = Math.max(
    0,
    Math.min(100, Math.round(opts?.baseKeepHomePct ?? 30))
  );

  // Per-bucket soft cap for Pass (2): base GROUPs keep floor(ready * keepHome) at home; posted fleets use full request.
  const keepHomeCaps = buckets.map((bucket) => {
    if (bucket.group === 'fleet') return bucket.requested;
    const sendable = Math.floor((bucket.effectiveReady * (100 - keepHomePct)) / 100);
    return Math.min(bucket.requested, Math.max(0, sendable));
  });
  const takenByBucket = new Array<number>(buckets.length).fill(0);

  let escortTake: number;
  let basePass2Total = 0;
  let basePass4Total = 0;

  if (manualEscortRequested !== undefined) {
    // Manual escortCount > 0: exact min(escortCount, escortReady, places), then base (2) then (4).
    escortTake = Math.min(manualEscortRequested, escortReadyTotal, places);
    let rest = Math.max(0, places - escortTake);
    // Pass (2): base forces up to keepHomeCap
    for (let i = 0; i < buckets.length; i++) {
      if (rest <= 0) break;
      const take = Math.min(keepHomeCaps[i], rest);
      if (take <= 0) continue;
      takenByBucket[i] = take;
      basePass2Total += take;
      rest -= take;
    }
    // Pass (4): base groups beyond keepHome up to today's requested
    if (rest > 0) {
      for (let i = 0; i < buckets.length; i++) {
        if (rest <= 0) break;
        const extra = Math.max(0, buckets[i].requested - takenByBucket[i]);
        const take = Math.min(extra, rest);
        if (take <= 0) continue;
        takenByBucket[i] += take;
        basePass4Total += take;
        rest -= take;
      }
    }
  } else {
    // Pass (1): escorts = min(ceil(places * share), escort ready)
    const escortPass1 = Math.min(
      Math.ceil((places * sharePct) / 100),
      escortReadyTotal
    );
    // Pass (2): base forces up to keepHomeCap
    let restAfter1 = Math.max(0, places - escortPass1);
    for (let i = 0; i < buckets.length; i++) {
      if (restAfter1 <= 0) break;
      const take = Math.min(keepHomeCaps[i], restAfter1);
      if (take <= 0) continue;
      takenByBucket[i] = take;
      basePass2Total += take;
      restAfter1 -= take;
    }
    // Pass (3): places still empty -> more escorts
    const emptyAfter2 = Math.max(0, places - escortPass1 - basePass2Total);
    const escortPass3 = Math.min(emptyAfter2, Math.max(0, escortReadyTotal - escortPass1));
    escortTake = escortPass1 + escortPass3;
    // Pass (4): places still empty -> base groups beyond keepHome up to today's request
    let emptyAfter3 = Math.max(0, places - escortTake - basePass2Total);
    if (emptyAfter3 > 0) {
      for (let i = 0; i < buckets.length; i++) {
        if (emptyAfter3 <= 0) break;
        const extra = Math.max(0, buckets[i].requested - takenByBucket[i]);
        const take = Math.min(extra, emptyAfter3);
        if (take <= 0) continue;
        takenByBucket[i] += take;
        basePass4Total += take;
        emptyAfter3 -= take;
      }
    }
  }

  const rows: BattleForceCommitRow[] = [];
  const specs: PlannedForceUnitSpec[] = [];

  // Emit escort rows FIRST (fleet 1 until empty, then fleet 2, ...)
  let escortRemaining = escortTake;
  let escortCommitted = 0;
  for (const fleet of escortFleets) {
    if (escortRemaining <= 0) break;
    const ready = Math.max(0, Math.floor(fleet.pool.ready));
    const take = Math.min(ready, escortRemaining);
    if (take <= 0) continue;
    escortRemaining -= take;
    escortCommitted += take;
    const isEscortRow = fleet.status === 'escort';
    rows.push({
      sectorId: primarySectorId,
      group: 'fleet',
      count: take,
      layer: 'commander',
      fleetId: fleet.id,
      fleetName: fleet.name,
      ...(isEscortRow ? { escort: true } : {}),
    });
    for (let i = 0; i < take; i++) {
      specs.push({
        sectorId: primarySectorId,
        group: 'fleet',
        layer: 'commander',
        poolIndex: i,
        fleetId: fleet.id,
        fleetName: fleet.name,
        ...(isEscortRow ? { escort: true } : {}),
      });
    }
  }

  // Emit base rows AFTER escort rows in effectiveFillOrder
  const baseCommitted = basePass2Total + basePass4Total;
  for (let bIdx = 0; bIdx < buckets.length; bIdx++) {
    const take = takenByBucket[bIdx];
    if (take <= 0) continue;
    const bucket = buckets[bIdx];
    const normalTake = Math.min(bucket.normalReady, take);
    const spareTake = Math.max(0, take - normalTake);
    rows.push({
      sectorId: bucket.sectorId,
      group: bucket.group,
      count: take,
      layer: bucket.layer,
      ...(spareTake > 0 ? { spareCount: spareTake } : {}),
      ...(bucket.fleetId ? { fleetId: bucket.fleetId } : {}),
      ...(bucket.fleetName ? { fleetName: bucket.fleetName } : {}),
    });
    for (let i = 0; i < take; i++) {
      specs.push({
        sectorId: bucket.sectorId,
        group: bucket.group,
        layer: bucket.layer,
        poolIndex: bucket.indices[i] ?? i,
        ...(i >= normalTake ? { spare: true } : {}),
        ...(bucket.fleetId ? { fleetId: bucket.fleetId } : {}),
        ...(bucket.fleetName ? { fleetName: bucket.fleetName } : {}),
      });
    }
  }

  const totalCommitted = escortCommitted + baseCommitted;
  const escortOffered =
    manualEscortRequested !== undefined
      ? Math.min(manualEscortRequested, escortReadyTotal)
      : escortReadyTotal;
  const totalRequested = baseTotalRequested + escortOffered;
  const stayedHome = Math.max(0, baseTotalRequested - baseCommitted);

  return {
    hasCommittingBase: roles.length > 0,
    hasEscorts: escortCommitted > 0,
    baseTotalRequested,
    committingSectorIds: roles.map((r) => r.sectorId),
    rows,
    specs,
    totalRequested,
    totalCommitted,
    stayedHome,
    effectiveFillOrder,
  };
}

function buildMusterAllyPlan(
  pilot: PilotAccount,
  roles: CommittingBaseRole[],
  primarySectorId: string,
  nonBaseCount: number,
  battleCeiling: number,
  cfg: ForceCommitConfig,
  musterOrder: MusterOrder,
  rng: () => number,
  opts?: {
    useSpares?: boolean;
    adminConfig?: Partial<AdminConfig>;
    includeEscorts?: boolean;
  }
): ForceCommitSidePlan {
  const effectiveFillOrder = getEffectiveForceCommitFillOrder(
    pilot,
    primarySectorId,
    cfg
  );
  const validRoles = roles.filter((r) => r.column === 'assault');
  const allowEscorts = opts?.includeEscorts !== false;
  const escortFleets = allowEscorts
    ? getEscortFleetsForBattle(pilot, opts?.adminConfig?.fleets)
    : [];
  const escortFleetMap = new Map<
    string,
    { fleetId: string; fleetName: string; normalReady: number; escortRank: number }
  >();
  for (let idx = 0; idx < escortFleets.length; idx++) {
    const f = escortFleets[idx];
    const ready = Math.max(0, Math.floor(f.pool.ready));
    if (ready <= 0) continue;
    escortFleetMap.set(f.id, {
      fleetId: f.id,
      fleetName: f.name,
      normalReady: ready,
      escortRank: idx,
    });
  }

  const rawRows: readonly MusterRow[] = Array.isArray(musterOrder.rows)
    ? musterOrder.rows
    : [];
  const hasAnyEscortRow = rawRows.some(
    (r) => r && r.escort === true && r.group === 'fleet' && Boolean(r.fleetId)
  );

  if (validRoles.length === 0 && (!hasAnyEscortRow || escortFleetMap.size === 0)) {
    return {
      hasCommittingBase: false,
      committingSectorIds: [],
      rows: [],
      specs: [],
      totalRequested: 0,
      totalCommitted: 0,
      stayedHome: 0,
      effectiveFillOrder,
    };
  }

  const useSpares = opts?.useSpares !== false;
  const currentDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const validSectorIds = new Set(validRoles.map((r) => r.sectorId));

  // Precompute per-base group readiness (normal + spare) and eligible fleets
  const baseGroupReady = new Map<
    string,
    Record<ForceCommitGroupId, { normalReady: number; spareReady: number }>
  >();
  const baseFleetMap = new Map<
    string,
    Map<string, { fleetId: string; fleetName: string; normalReady: number }>
  >();

  for (const role of validRoles) {
    const life = pilot.baseStates?.[role.sectorId]?.life;
    if (life) {
      const node = getMapNodeById(role.sectorId);
      const spareAlloc = useSpares
        ? allocateSparesAcrossGroups(node, life, currentDay, {
            baseLifeCfg: opts?.adminConfig?.baseLife,
            baseTypesCfg: opts?.adminConfig?.baseTypes,
            gearRecoveryCfg: opts?.adminConfig?.gearRecovery,
            fillOrder: effectiveFillOrder,
          })
        : null;
      const rec = {} as Record<
        ForceCommitGroupId,
        { normalReady: number; spareReady: number }
      >;
      for (const group of FORCE_COMMIT_GROUPS) {
        rec[group] = {
          normalReady: Math.max(
            0,
            Math.floor(getBaseGroupPool(life, group).ready)
          ),
          spareReady: spareAlloc ? spareAlloc.spareFlyingByGroup[group] : 0,
        };
      }
      baseGroupReady.set(role.sectorId, rec);
    }

    const eligibleFleets = getEligibleFleetsForSector(
      pilot,
      'ally',
      role.sectorId,
      opts?.adminConfig?.fleets
    );
    const fMap = new Map<
      string,
      { fleetId: string; fleetName: string; normalReady: number }
    >();
    for (const fleet of eligibleFleets) {
      const ready = Math.max(0, Math.floor(fleet.pool.ready));
      if (ready <= 0) continue;
      fMap.set(fleet.id, {
        fleetId: fleet.id,
        fleetName: fleet.name,
        normalReady: ready,
      });
    }
    baseFleetMap.set(role.sectorId, fMap);
  }

  interface MusterBucket {
    key: string;
    sectorId: string;
    group: ForceCommitRowId;
    requestedRaw: number;
    normalReady: number;
    effectiveReady: number;
    fleetId?: string;
    fleetName?: string;
    escort?: boolean;
    escortRank?: number;
    orderIdx: number;
  }

  const bucketByKey = new Map<string, MusterBucket>();

  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i];
    if (!row || typeof row !== 'object') continue;
    if (!VALID_ROW_SET.has(row.group)) continue;
    const rawCount = Number.isFinite(row.count) ? Math.floor(row.count) : 0;
    if (rawCount <= 0) continue;

    // CMDR-1c ITEM 5: Accept escort rows without requiring a neighbour base.
    if (row.escort === true && row.group === 'fleet') {
      if (!row.fleetId) continue;
      const escortInfo = escortFleetMap.get(row.fleetId);
      if (!escortInfo) continue;
      const key = `escort::${escortInfo.fleetId}`;
      const existing = bucketByKey.get(key);
      if (existing) {
        existing.requestedRaw += rawCount;
      } else {
        bucketByKey.set(key, {
          key,
          sectorId: musterOrder.targetSectorId || primarySectorId,
          group: 'fleet',
          requestedRaw: rawCount,
          normalReady: escortInfo.normalReady,
          effectiveReady: escortInfo.normalReady,
          fleetId: escortInfo.fleetId,
          fleetName: escortInfo.fleetName,
          escort: true,
          escortRank: escortInfo.escortRank,
          orderIdx: i,
        });
      }
      continue;
    }

    if (!validSectorIds.has(row.sectorId)) continue;

    if (row.group === 'fleet') {
      if (!row.fleetId) continue;
      const fleetInfo = baseFleetMap.get(row.sectorId)?.get(row.fleetId);
      if (!fleetInfo) continue;
      const key = `${row.sectorId}::fleet::${fleetInfo.fleetId}`;
      const existing = bucketByKey.get(key);
      if (existing) {
        existing.requestedRaw += rawCount;
      } else {
        bucketByKey.set(key, {
          key,
          sectorId: row.sectorId,
          group: 'fleet',
          requestedRaw: rawCount,
          normalReady: fleetInfo.normalReady,
          effectiveReady: fleetInfo.normalReady,
          fleetId: fleetInfo.fleetId,
          fleetName: fleetInfo.fleetName,
          orderIdx: i,
        });
      }
    } else {
      const grpInfo = baseGroupReady.get(row.sectorId)?.[row.group];
      if (!grpInfo) continue;
      const effectiveReady = grpInfo.normalReady + grpInfo.spareReady;
      if (effectiveReady <= 0) continue;
      const key = `${row.sectorId}::${row.group}`;
      const existing = bucketByKey.get(key);
      if (existing) {
        existing.requestedRaw += rawCount;
      } else {
        bucketByKey.set(key, {
          key,
          sectorId: row.sectorId,
          group: row.group,
          requestedRaw: rawCount,
          normalReady: grpInfo.normalReady,
          effectiveReady,
          orderIdx: i,
        });
      }
    }
  }

  const orderRank = new Map<ForceCommitRowId, number>();
  effectiveFillOrder.forEach((rowId, idx) => orderRank.set(rowId, idx));
  const buckets = Array.from(bucketByKey.values()).sort((a, b) => {
    const ea = a.escort ? 0 : 1;
    const eb = b.escort ? 0 : 1;
    if (ea !== eb) return ea - eb;
    if (a.escort && b.escort) {
      const era = a.escortRank ?? 999;
      const erb = b.escortRank ?? 999;
      if (era !== erb) return era - erb;
      return a.orderIdx - b.orderIdx;
    }
    const ra = orderRank.get(a.group) ?? 999;
    const rb = orderRank.get(b.group) ?? 999;
    if (ra !== rb) return ra - rb;
    return a.orderIdx - b.orderIdx;
  });

  let remainingSlots = Math.max(
    0,
    Math.floor(battleCeiling) - Math.max(0, Math.floor(nonBaseCount))
  );
  const rows: BattleForceCommitRow[] = [];
  const specs: PlannedForceUnitSpec[] = [];
  let totalRequested = 0;
  let totalCommitted = 0;
  let escortCommitted = 0;

  for (const bucket of buckets) {
    const clampedReq = Math.min(bucket.requestedRaw, bucket.effectiveReady);
    if (clampedReq <= 0) continue;
    totalRequested += clampedReq;
    if (remainingSlots <= 0) continue;
    const take = Math.min(clampedReq, remainingSlots);
    if (take <= 0) continue;
    remainingSlots -= take;
    totalCommitted += take;
    if (bucket.escort) {
      escortCommitted += take;
    }

    const indices = bucket.escort
      ? Array.from({ length: take }, (_, idx) => idx)
      : pickRandomPoolIndices(bucket.effectiveReady, take, rng);
    const normalTake = Math.min(bucket.normalReady, take);
    const spareTake = Math.max(0, take - normalTake);

    rows.push({
      sectorId: bucket.sectorId,
      group: bucket.group,
      count: take,
      layer: 'commander',
      ...(spareTake > 0 ? { spareCount: spareTake } : {}),
      ...(bucket.fleetId ? { fleetId: bucket.fleetId } : {}),
      ...(bucket.fleetName ? { fleetName: bucket.fleetName } : {}),
      ...(bucket.escort ? { escort: true } : {}),
    });
    for (let i = 0; i < take; i++) {
      specs.push({
        sectorId: bucket.sectorId,
        group: bucket.group,
        layer: 'commander',
        poolIndex: indices[i] ?? i,
        ...(i >= normalTake ? { spare: true } : {}),
        ...(bucket.fleetId ? { fleetId: bucket.fleetId } : {}),
        ...(bucket.fleetName ? { fleetName: bucket.fleetName } : {}),
        ...(bucket.escort ? { escort: true } : {}),
      });
    }
  }

  return {
    hasCommittingBase: validRoles.length > 0,
    hasEscorts: escortCommitted > 0,
    committingSectorIds: validRoles.map((r) => r.sectorId),
    rows,
    specs,
    totalRequested,
    totalCommitted,
    stayedHome: Math.max(0, totalRequested - totalCommitted),
    effectiveFillOrder,
  };
}

export function planBattleForceCommit(params: {
  pilot: PilotAccount;
  sectorId: string;
  kind: BattleKind;
  sourceId?: string | null;
  allyNonBaseCount: number;
  enemyNonBaseCount?: number;
  adminConfig?: Partial<AdminConfig>;
  rng?: () => number;
  useAllySpares?: boolean;
  allyCeilingOverride?: number;
  skipEnemyCommit?: boolean;
  musterOrder?: MusterOrder | null;
  /** CMDR-1c: Include commander escort fleets on ally side (default true; false for auto-battles / Admin battle size override). */
  includeEscorts?: boolean;
  /** CMDR-1c: Optional exact escort GEAR count (0 = no escort). */
  escortCount?: number;
  /** CMDR-1e: Optional commander GEAR pick count (posted commander fleets at sectorId + escort if chỉ huy is there). */
  cmdrPick?: number;
  /** CMDR-1c: Rolled/known enemy size when enemy base does not commit, used by patrol/pirate/mission/event size rule. */
  enemySizeForCap?: number;
  /** CMDR-1c: Ally side size without escorts when no own base commits, used by patrol/pirate/mission/event size rule. */
  allyBaseSizeWithoutEscorts?: number;
}): BattleForceCommitPlan {
  const cfg = sanitizeForceCommitConfig(params.adminConfig?.forceCommit);
  const battleCeiling = getEffectiveBattleCeiling(params.adminConfig);
  const allyCeiling =
    typeof params.allyCeilingOverride === 'number' &&
    Number.isFinite(params.allyCeilingOverride)
      ? Math.max(0, Math.min(battleCeiling, Math.floor(params.allyCeilingOverride)))
      : battleCeiling;
  const rng = params.rng ?? Math.random;

  if (!cfg.switchOn) {
    const emptyOrder = [...cfg.fillOrder];
    return {
      active: false,
      battleCeiling,
      allyCeiling,
      ally: {
        hasCommittingBase: false,
        committingSectorIds: [],
        rows: [],
        specs: [],
        totalRequested: 0,
        totalCommitted: 0,
        stayedHome: 0,
        effectiveFillOrder: emptyOrder,
      },
      enemy: {
        hasCommittingBase: false,
        committingSectorIds: [],
        rows: [],
        specs: [],
        totalRequested: 0,
        totalCommitted: 0,
        stayedHome: 0,
        effectiveFillOrder: emptyOrder,
      },
    };
  }

  const bySide = resolveCommittingBasesBySide(
    params.pilot,
    params.sectorId,
    params.kind,
    params.sourceId,
    params.allyCeilingOverride !== undefined,
    params.adminConfig?.fleets
  );

  // Pick primary base for each side's fillOrder override:
  // if sectorId is in that side's roles use sectorId, else the first committing base on that side.
  const allyPrimary =
    bySide.ally.find((r) => r.sectorId === params.sectorId)?.sectorId ??
    bySide.ally[0]?.sectorId ??
    params.sectorId;
  const enemyPrimary =
    bySide.enemy.find((r) => r.sectorId === params.sectorId)?.sectorId ??
    bySide.enemy[0]?.sectorId ??
    params.sectorId;

  const musterCfg = sanitizeForceCommitMusterConfig(cfg.muster);
  const enemyNonBaseCount = Math.max(
    0,
    Math.floor(params.enemyNonBaseCount ?? 0)
  );
  const allyNonBaseSafe = Math.max(0, Math.floor(params.allyNonBaseCount));
  const makeSkippedEnemyPlan = (): ForceCommitSidePlan => ({
    hasCommittingBase: false,
    committingSectorIds: [],
    rows: [],
    specs: [],
    totalRequested: 0,
    totalCommitted: 0,
    stayedHome: 0,
    effectiveFillOrder: getEffectiveForceCommitFillOrder(
      params.pilot,
      enemyPrimary,
      cfg
    ),
  });

  // CMDR-1c / CMDR-1e: Resolve commander escort fleets (or explicit cmdrPick pool) for ally side.
  const hasAdminSizeOverride =
    params.adminConfig?.battleSizeOverride !== undefined &&
    params.adminConfig?.battleSizeOverride !== null;
  const includeEscorts =
    params.includeEscorts !== undefined
      ? params.includeEscorts
      : !hasAdminSizeOverride;
  const hasCmdrPick =
    typeof params.cmdrPick === 'number' && Number.isFinite(params.cmdrPick);

  let escortFleets: Fleet[] = [];
  let escortReadyTotal = 0;
  let manualEscortRequested: number | undefined;
  let excludeFleetIds: ReadonlySet<string> | undefined;

  if (hasCmdrPick) {
    // CMDR-1e ITEM 7 + P2-5 ITEM 0 + CMDR-SELF-1 ITEM 3: Posted commander fleets at sectorId + escort fleets (including self-run GEAR).
    const postedIds = new Set<string>();
    const fleetsCfg = sanitizeFleetsConfig(params.adminConfig?.fleets);
    const cmdrCfgPick = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
    let pickPoolReady = 0;
    if (fleetsCfg.switchOn && cmdrCfgPick.switchOn && params.pilot.fleets) {
      for (const f of params.pilot.fleets.ally) {
        if (!isCommanderFleet(f)) continue;
        if (isFleetWaitingInGatheringTaskForce(params.pilot, f)) continue;
        if (f.status === 'at_base' && f.locationId === params.sectorId) {
          postedIds.add(f.id);
          const selfRes = getFleetSelfRunReservedGear(params.pilot, f.id);
          const ready = Math.max(0, Math.floor(f.pool.ready)) + selfRes;
          if (ready > 0) {
            escortFleets.push(
              selfRes > 0 ? { ...f, pool: { ...f.pool, ready } } : f
            );
            pickPoolReady += ready;
          }
        }
      }
      if (
        includeEscorts ||
        getCommanderPosition(params.pilot, params.adminConfig) === params.sectorId
      ) {
        for (const ef of getEscortFleetsForBattle(params.pilot, fleetsCfg, {
          includeSelfRuns: true,
        })) {
          const selfRes = getFleetSelfRunReservedGear(params.pilot, ef.id);
          const ready = Math.max(0, Math.floor(ef.pool.ready)) + selfRes;
          if (ef.status === 'escort' && ready > 0 && !postedIds.has(ef.id)) {
            escortFleets.push(
              selfRes > 0 ? { ...ef, pool: { ...ef.pool, ready } } : ef
            );
            pickPoolReady += ready;
          }
        }
      }
    }
    excludeFleetIds = postedIds;
    escortReadyTotal = pickPoolReady;
    manualEscortRequested = Math.min(
      Math.max(0, Math.floor(params.cmdrPick!)),
      pickPoolReady
    );
  } else {
    const rawEscorts = includeEscorts
      ? getEscortFleetsForBattle(params.pilot, params.adminConfig?.fleets, {
          includeSelfRuns: true,
        })
      : [];
    escortFleets = rawEscorts.map((ef) => {
      const selfRes = getFleetSelfRunReservedGear(params.pilot, ef.id);
      const ready = Math.max(0, Math.floor(ef.pool.ready)) + selfRes;
      escortReadyTotal += ready;
      return selfRes > 0 ? { ...ef, pool: { ...ef.pool, ready } } : ef;
    });
    const hasManualEscort =
      typeof params.escortCount === 'number' && Number.isFinite(params.escortCount);
    manualEscortRequested = hasManualEscort
      ? Math.max(0, Math.floor(params.escortCount!))
      : undefined;
  }

  const escortsActive =
    (hasCmdrPick || includeEscorts) &&
    escortReadyTotal > 0 &&
    (manualEscortRequested === undefined || manualEscortRequested > 0);
  const cmdrCfg = sanitizeCommanderFleetsConfig(
    sanitizeFleetsConfig(params.adminConfig?.fleets).commander
  );
  const escortShareKey = resolveEscortShareKey(params.kind, params.sourceId);
  const escortSharePct = resolveCommanderEscortSharePct(
    params.pilot,
    escortShareKey,
    params.adminConfig?.fleets
  );
  const baseKeepHomePct = cmdrCfg.baseKeepHomePct;
  const applyManualEscortCapRaise = (baseCap: number): number => {
    if (!escortsActive || manualEscortRequested === undefined) return baseCap;
    const manualTake = Math.min(
      manualEscortRequested,
      escortReadyTotal,
      Math.max(0, battleCeiling - allyNonBaseSafe)
    );
    return Math.min(battleCeiling, Math.max(baseCap, allyNonBaseSafe + manualTake));
  };
  const allyEscortOpts = escortsActive
    ? {
        escortFleets,
        escortSharePct,
        baseKeepHomePct,
        ...(manualEscortRequested !== undefined
          ? { escortCount: manualEscortRequested }
          : {}),
        ...(excludeFleetIds ? { excludeFleetIds } : {}),
      }
    : {
        ...(excludeFleetIds ? { excludeFleetIds } : {}),
      };

  let effectiveAllyCeiling = allyCeiling;
  let effectiveEnemyCeiling = battleCeiling;
  let allyPlan: ForceCommitSidePlan;
  let enemyPlan: ForceCommitSidePlan;

  const hasActiveMuster =
    params.kind === 'assault' &&
    Boolean(params.musterOrder) &&
    params.musterOrder!.targetSectorId === params.sectorId;

  if (params.kind === 'assault') {
    // ITEM 2: Build defender (enemy) plan FIRST, then cap ally attacker plan (unless muster order is active)
    enemyPlan = params.skipEnemyCommit
      ? makeSkippedEnemyPlan()
      : buildSideCommitPlan(
          params.pilot,
          bySide.enemy,
          enemyPrimary,
          enemyNonBaseCount,
          battleCeiling,
          cfg,
          rng,
          {
            useSpares: true, // Enemy bases always use spares automatically
            adminConfig: params.adminConfig,
            faction: 'enemy',
          }
        );
    if (hasActiveMuster) {
      effectiveAllyCeiling = battleCeiling;
      allyPlan = buildMusterAllyPlan(
        params.pilot,
        bySide.ally,
        allyPrimary,
        params.allyNonBaseCount,
        battleCeiling,
        cfg,
        params.musterOrder!,
        rng,
        {
          useSpares: params.useAllySpares !== false,
          adminConfig: params.adminConfig,
          includeEscorts,
        }
      );
    } else {
      if (
        params.allyCeilingOverride === undefined &&
        !params.skipEnemyCommit &&
        (enemyPlan.hasCommittingBase || enemyNonBaseCount > 0)
      ) {
        const defenderCount = enemyNonBaseCount + enemyPlan.specs.length;
        effectiveAllyCeiling = getAssaultAttackerCap(
          params.pilot,
          params.sectorId,
          defenderCount,
          cfg,
          battleCeiling
        );
      }
      effectiveAllyCeiling = applyManualEscortCapRaise(effectiveAllyCeiling);
      allyPlan = buildSideCommitPlan(
        params.pilot,
        bySide.ally,
        allyPrimary,
        params.allyNonBaseCount,
        effectiveAllyCeiling,
        cfg,
        rng,
        {
          useSpares: params.useAllySpares !== false,
          adminConfig: params.adminConfig,
          faction: 'ally',
          ...allyEscortOpts,
        }
      );
    }
  } else if (params.kind === 'defend') {
    // ITEM 2: Build our defender plan FIRST (uncapped), then cap enemy attackers if applyToEnemyAttack is ON.
    // CMDR-1c ITEM 2: Enemy attacker cap uses defender count WITHOUT escorts so escorts never make enemy bring more.
    effectiveAllyCeiling = applyManualEscortCapRaise(effectiveAllyCeiling);
    allyPlan = buildSideCommitPlan(
      params.pilot,
      bySide.ally,
      allyPrimary,
      params.allyNonBaseCount,
      effectiveAllyCeiling,
      cfg,
      rng,
      {
        useSpares: params.useAllySpares !== false,
        adminConfig: params.adminConfig,
        faction: 'ally',
        ...allyEscortOpts,
      }
    );
    if (
      !params.skipEnemyCommit &&
      musterCfg.applyToEnemyAttack &&
      bySide.enemy.length > 0 &&
      bySide.enemy.every((r) => r.column === 'assault')
    ) {
      const baseSpecsWithoutEscorts = Math.min(
        Math.max(0, battleCeiling - allyNonBaseSafe),
        allyPlan.baseTotalRequested ?? allyPlan.specs.length
      );
      const defenderCount = Math.min(
        battleCeiling,
        allyNonBaseSafe + baseSpecsWithoutEscorts
      );
      effectiveEnemyCeiling = getAssaultAttackerCap(
        params.pilot,
        params.sectorId,
        defenderCount,
        cfg,
        battleCeiling
      );
    }
    enemyPlan = params.skipEnemyCommit
      ? makeSkippedEnemyPlan()
      : buildSideCommitPlan(
          params.pilot,
          bySide.enemy,
          enemyPrimary,
          enemyNonBaseCount,
          effectiveEnemyCeiling,
          cfg,
          rng,
          {
            useSpares: true,
            adminConfig: params.adminConfig,
            faction: 'enemy',
          }
        );
  } else {
    // patrol / pirate / mission / event
    if (!escortsActive) {
      // Exact existing order & RNG sequence when no escort fleet participates.
      allyPlan = buildSideCommitPlan(
        params.pilot,
        bySide.ally,
        allyPrimary,
        params.allyNonBaseCount,
        effectiveAllyCeiling,
        cfg,
        rng,
        {
          useSpares: params.useAllySpares !== false,
          adminConfig: params.adminConfig,
          faction: 'ally',
          ...(excludeFleetIds ? { excludeFleetIds } : {}),
        }
      );
      enemyPlan = params.skipEnemyCommit
        ? makeSkippedEnemyPlan()
        : buildSideCommitPlan(
            params.pilot,
            bySide.enemy,
            enemyPrimary,
            enemyNonBaseCount,
            battleCeiling,
            cfg,
            rng,
            {
              useSpares: true, // Enemy bases always use spares automatically
              adminConfig: params.adminConfig,
              faction: 'enemy',
            }
          );
    } else {
      // CMDR-1c ITEM 2: patrol/pirate/mission/event size does not grow:
      // Our size = min(existingCap, max(ourSizeWithoutEscorts, computeFixedSizeAllyCap(enemySize, fixedSizeAllyPct, ceiling))).
      const allyFillOrder = getEffectiveForceCommitFillOrder(
        params.pilot,
        allyPrimary,
        cfg
      );
      const preCollected =
        bySide.ally.length > 0
          ? collectBaseCandidateBuckets(
              params.pilot,
              bySide.ally,
              allyFillOrder,
              cfg,
              rng,
              {
                useSpares: params.useAllySpares !== false,
                adminConfig: params.adminConfig,
                faction: 'ally',
                ...(excludeFleetIds ? { excludeFleetIds } : {}),
              }
            )
          : { buckets: [], totalRequested: 0 };

      enemyPlan = params.skipEnemyCommit
        ? makeSkippedEnemyPlan()
        : buildSideCommitPlan(
            params.pilot,
            bySide.enemy,
            enemyPrimary,
            enemyNonBaseCount,
            battleCeiling,
            cfg,
            rng,
            {
              useSpares: true,
              adminConfig: params.adminConfig,
              faction: 'enemy',
            }
          );

      const resolvedEnemySize = enemyPlan.hasCommittingBase
        ? enemyNonBaseCount + enemyPlan.specs.length
        : Math.max(0, Math.floor(params.enemySizeForCap ?? 0));
      const existingCap = effectiveAllyCeiling;
      const ourSizeWithoutEscorts =
        bySide.ally.length > 0
          ? Math.min(existingCap, allyNonBaseSafe + preCollected.totalRequested)
          : Math.min(
              existingCap,
              Math.max(
                allyNonBaseSafe,
                Math.floor(params.allyBaseSizeWithoutEscorts ?? allyNonBaseSafe)
              )
            );
      const fixedAllyCap =
        resolvedEnemySize > 0
          ? computeFixedSizeAllyCap(
              resolvedEnemySize,
              cfg.fixedSizeAllyPct ?? 150,
              battleCeiling
            )
          : 0;
      effectiveAllyCeiling = Math.min(
        existingCap,
        Math.max(ourSizeWithoutEscorts, fixedAllyCap)
      );
      effectiveAllyCeiling = applyManualEscortCapRaise(effectiveAllyCeiling);

      allyPlan = buildSideCommitPlan(
        params.pilot,
        bySide.ally,
        allyPrimary,
        params.allyNonBaseCount,
        effectiveAllyCeiling,
        cfg,
        rng,
        {
          useSpares: params.useAllySpares !== false,
          adminConfig: params.adminConfig,
          faction: 'ally',
          ...allyEscortOpts,
          preCollected,
        }
      );
    }
  }

  return {
    active:
      allyPlan.hasCommittingBase ||
      Boolean(allyPlan.hasEscorts) ||
      enemyPlan.hasCommittingBase,
    battleCeiling,
    allyCeiling: effectiveAllyCeiling,
    enemyCeiling: effectiveEnemyCeiling,
    ally: allyPlan,
    enemy: enemyPlan,
  };
}

export interface ForceCommitSideView {
  hasCommittingBase: boolean;
  nonBaseCount: number;
  rows: BattleForceCommitRow[];
  totalRequested: number;
  totalInBattle: number;
  stayedHome: number;
  battleCeiling: number;
  stayedHomeTextVi: string;
  stayedHomeTextEn: string;
  effectiveFillOrder: ForceCommitRowId[];
}

export interface ForceCommitView {
  switchOn: boolean;
  sectorId: string;
  kind: BattleKind;
  battleCeiling: number;
  ally: ForceCommitSideView;
  enemy: ForceCommitSideView;
  effectiveFillOrder: ForceCommitRowId[];
  effectiveManagerAuto: Required<ForceCommitManagerAutoConfig>;
}

function getAllyNonBaseCountEstimate(pilot: PilotAccount): number {
  const savedWingmen = Array.isArray(pilot.squadFormation)
    ? pilot.squadFormation.filter((u) => !u.isPlayer).length
    : 0;
  const hired = pilot.hiredWingman ? 1 : 0;
  return 1 + savedWingmen + hired;
}

/**
 * Pure read helper for BR-13 ("Thế trận quân lực") + FORCE-FIX-1.
 * Returns both sides in full (UI applies intel filtering for enemy side).
 * When `sizeOverride` is provided, mirrors `createInitialBattleState` exactly:
 * - assault + override: no base forces on either side
 * - defend + override: ally fills up to battleCeiling, enemy fixed at clamped override
 * - fixed-size battle (patrol/pirate/mission/event + override): ally capped at
 *   min(battleCeiling, floor(enemySize * fixedSizeAllyPct / 100)), enemy fixed at clamped override
 */
export function getForceCommitView(
  pilot: PilotAccount,
  sectorId: string,
  kind: BattleKind,
  adminConfig?: Partial<AdminConfig>,
  sourceId?: string | null,
  sizeOverride?: number | null,
  escortCount?: number,
  cmdrPick?: number
): ForceCommitView {
  const cfg = sanitizeForceCommitConfig(adminConfig?.forceCommit);
  const battleCeiling = getEffectiveBattleCeiling(adminConfig);
  const allyNonBase = getAllyNonBaseCountEstimate(pilot);
  const cleanOverride =
    typeof sizeOverride === 'number' &&
    Number.isFinite(sizeOverride) &&
    sizeOverride > 0
      ? Math.max(1, Math.min(battleCeiling, Math.floor(sizeOverride)))
      : null;
  const hasAdminSizeOverride =
    adminConfig?.battleSizeOverride !== undefined &&
    adminConfig?.battleSizeOverride !== null;

  const effectiveFillOrder = getEffectiveForceCommitFillOrder(
    pilot,
    sectorId,
    cfg
  );
  const effectiveManagerAuto = getEffectiveForceCommitManagerAuto(
    pilot,
    sectorId,
    cfg
  );

  // Assault with explicit override: no base forces on either side (matches combatInit)
  if (cleanOverride !== null && kind === 'assault') {
    const emptySide = (nonBase: number): ForceCommitSideView => ({
      hasCommittingBase: false,
      nonBaseCount: nonBase,
      rows: [],
      totalRequested: 0,
      totalInBattle: nonBase,
      stayedHome: 0,
      battleCeiling: cleanOverride,
      stayedHomeTextVi: '',
      stayedHomeTextEn: '',
      effectiveFillOrder,
    });
    return {
      switchOn: cfg.switchOn,
      sectorId,
      kind,
      battleCeiling,
      ally: emptySide(cleanOverride),
      enemy: emptySide(cleanOverride),
      effectiveFillOrder,
      effectiveManagerAuto,
    };
  }

  const fixedSize = cleanOverride !== null && kind !== 'defend';
  const allyCap = fixedSize
    ? computeFixedSizeAllyCap(
        cleanOverride,
        cfg.fixedSizeAllyPct ?? 150,
        battleCeiling
      )
    : battleCeiling;

  const enemyNode = getMapNodeById(sectorId);
  const rolledFallback =
    cleanOverride === null && enemyNode
      ? rollBattleSize(
          {
            squadSize: enemyNode.squadSize ?? 4,
            sizeRange:
              adminConfig?.sectorSizeRanges?.[sectorId] ?? enemyNode.sizeRange,
          },
          battleCeiling,
          () => 0.5
        )
      : null;

  const plan = planBattleForceCommit({
    pilot,
    sectorId,
    kind,
    sourceId,
    allyNonBaseCount: allyNonBase,
    enemyNonBaseCount: 0,
    adminConfig,
    rng: () => 0.5,
    includeEscorts: !hasAdminSizeOverride,
    ...(escortCount !== undefined ? { escortCount } : {}),
    ...(cmdrPick !== undefined ? { cmdrPick } : {}),
    ...(fixedSize ? { allyCeilingOverride: allyCap } : {}),
    ...(cleanOverride !== null ? { skipEnemyCommit: true } : {}),
    enemySizeForCap: cleanOverride ?? rolledFallback?.enemies ?? 0,
    allyBaseSizeWithoutEscorts:
      cleanOverride ??
      (rolledFallback
        ? Math.min(
            battleCeiling,
            rolledFallback.allies + (pilot.hiredWingman ? 1 : 0)
          )
        : allyNonBase),
  });

  const makeSideView = (
    sidePlan: ForceCommitSidePlan,
    nonBaseCount: number,
    sideCap: number,
    fallbackTotal = 0
  ): ForceCommitSideView => {
    const hasCommitted =
      sidePlan.hasCommittingBase || Boolean(sidePlan.hasEscorts);
    const totalInBattle = hasCommitted
      ? Math.min(plan.battleCeiling, nonBaseCount + sidePlan.totalCommitted)
      : nonBaseCount > 0
      ? nonBaseCount
      : fallbackTotal;
    const stayedHome = sidePlan.stayedHome;
    return {
      hasCommittingBase: sidePlan.hasCommittingBase,
      nonBaseCount,
      rows: sidePlan.rows,
      totalRequested: sidePlan.totalRequested,
      totalInBattle:
        hasCommitted || fallbackTotal > 0 ? totalInBattle : 0,
      stayedHome,
      battleCeiling: sideCap,
      stayedHomeTextVi:
        stayedHome > 0
          ? `${stayedHome} GEAR ở nhà (đủ ${sideCap})`
          : '',
      stayedHomeTextEn:
        stayedHome > 0
          ? `${stayedHome} GEAR at home (at cap ${sideCap})`
          : '',
      effectiveFillOrder: sidePlan.effectiveFillOrder,
    };
  };
  const effectiveAllyCap = plan.allyCeiling ?? allyCap;
  const effectiveEnemyCap = plan.enemyCeiling ?? plan.battleCeiling;
  const allyView = makeSideView(plan.ally, allyNonBase, effectiveAllyCap);
  const enemyFallbackEstimate =
    !plan.enemy.hasCommittingBase && cleanOverride === null && rolledFallback
      ? rolledFallback.enemies
      : 0;
  const enemyView: ForceCommitSideView =
    cleanOverride !== null
      ? {
          hasCommittingBase: false,
          nonBaseCount: cleanOverride,
          rows: [],
          totalRequested: 0,
          totalInBattle: cleanOverride,
          stayedHome: 0,
          battleCeiling: cleanOverride,
          stayedHomeTextVi: '',
          stayedHomeTextEn: '',
          effectiveFillOrder: plan.enemy.effectiveFillOrder,
        }
      : makeSideView(plan.enemy, 0, effectiveEnemyCap, enemyFallbackEstimate);

  return {
    switchOn: cfg.switchOn,
    sectorId,
    kind,
    battleCeiling: fixedSize ? effectiveAllyCap : plan.battleCeiling,
    ally: allyView,
    enemy: enemyView,
    effectiveFillOrder,
    effectiveManagerAuto,
  };
}

export type MusterViewReason = 'not_assault' | 'switch_off' | 'no_forces';

export interface MusterViewRow {
  key: string;
  sectorId: string;
  group: ForceCommitRowId;
  fleetId?: string;
  fleetName?: string;
  /** CMDR-1c: True when this muster row represents a commander escort fleet. */
  escort?: boolean;
  ready: number;
  spareReady: number;
  suggested: number;
  defaultCount: number;
  fillRank: number;
}

export interface MusterView {
  ok: boolean;
  reason?: MusterViewReason;
  allyNonBase: number;
  battleCeiling: number;
  ruleCap: number;
  defaultTotal: number;
  maxTotal: number;
  rows: MusterViewRow[];
  enemyTotal: number;
  enemyByGroup: Record<ForceCommitRowId, number>;
}

function makeEmptyEnemyByGroup(): Record<ForceCommitRowId, number> {
  return {
    local: 0,
    garrison: 0,
    orbital: 0,
    patrol: 0,
    fleet: 0,
  };
}

export function getMusterView(
  pilot: PilotAccount,
  targetSectorId: string,
  adminConfig?: Partial<AdminConfig>
): MusterView {
  const cfg = sanitizeForceCommitConfig(adminConfig?.forceCommit);
  const musterCfg = sanitizeForceCommitMusterConfig(cfg.muster);
  const battleCeiling = getEffectiveBattleCeiling(adminConfig);
  const allyNonBase = getAllyNonBaseCountEstimate(pilot);
  const emptyEnemyByGroup = makeEmptyEnemyByGroup();

  const node = getMapNodeById(targetSectorId);
  const holderFaction = node ? getSectorFaction(pilot, targetSectorId) : null;
  const hasAdjacentAllied = node
    ? neighbours(targetSectorId).some(
        (nbId) => nbId !== targetSectorId && getSectorFaction(pilot, nbId) === 'allied'
      )
    : false;

  if (!node || holderFaction === 'allied' || !hasAdjacentAllied) {
    return {
      ok: false,
      reason: 'not_assault',
      allyNonBase,
      battleCeiling,
      ruleCap: battleCeiling,
      defaultTotal: Math.min(battleCeiling, allyNonBase),
      maxTotal: Math.min(battleCeiling, allyNonBase),
      rows: [],
      enemyTotal: 0,
      enemyByGroup: emptyEnemyByGroup,
    };
  }

  if (!cfg.switchOn || !musterCfg.dialogOn) {
    return {
      ok: false,
      reason: 'switch_off',
      allyNonBase,
      battleCeiling,
      ruleCap: battleCeiling,
      defaultTotal: Math.min(battleCeiling, allyNonBase),
      maxTotal: Math.min(battleCeiling, allyNonBase),
      rows: [],
      enemyTotal: 0,
      enemyByGroup: emptyEnemyByGroup,
    };
  }

  const bySide = resolveCommittingBasesBySide(
    pilot,
    targetSectorId,
    'assault',
    null,
    false,
    adminConfig?.fleets
  );
  const allyRoles = bySide.ally.filter((r) => r.column === 'assault');

  const plan = planBattleForceCommit({
    pilot,
    sectorId: targetSectorId,
    kind: 'assault',
    sourceId: null,
    allyNonBaseCount: allyNonBase,
    enemyNonBaseCount: 0,
    adminConfig,
    rng: () => 0.5,
    useAllySpares: true,
    includeEscorts: true,
  });

  const enemyByGroup = makeEmptyEnemyByGroup();
  for (const row of plan.enemy.rows) {
    enemyByGroup[row.group] = (enemyByGroup[row.group] ?? 0) + row.count;
  }
  const enemyTotal = plan.enemy.totalCommitted;
  const ruleCap = plan.allyCeiling ?? battleCeiling;

  const defaultByKey = new Map<string, number>();
  for (const row of plan.ally.rows) {
    const key = row.escort
      ? `escort::${row.fleetId ?? ''}`
      : row.group === 'fleet'
      ? `${row.sectorId}::fleet::${row.fleetId ?? ''}`
      : `${row.sectorId}::${row.group}`;
    defaultByKey.set(key, (defaultByKey.get(key) ?? 0) + row.count);
  }

  const currentDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const primaryFillOrder = plan.ally.effectiveFillOrder;
  const primaryRank = new Map<ForceCommitRowId, number>();
  primaryFillOrder.forEach((rowId, idx) => primaryRank.set(rowId, idx));

  interface CandidateRow {
    row: MusterViewRow;
    roleIdx: number;
    fleetIdx: number;
    escortIdx: number;
  }

  const candidates: CandidateRow[] = [];

  // CMDR-1c ITEM 5: Put one row per escort fleet at the TOP (key "escort::<fleetId>").
  const escortFleets = getEscortFleetsForBattle(pilot, adminConfig?.fleets);
  for (let escortIdx = 0; escortIdx < escortFleets.length; escortIdx++) {
    const fleet = escortFleets[escortIdx];
    const ready = Math.max(0, Math.floor(fleet.pool.ready));
    if (ready <= 0) continue;
    const key = `escort::${fleet.id}`;
    const defCount = defaultByKey.get(key) ?? 0;
    candidates.push({
      row: {
        key,
        sectorId: targetSectorId,
        group: 'fleet',
        fleetId: fleet.id,
        fleetName: fleet.name,
        escort: true,
        ready,
        spareReady: 0,
        suggested: defCount,
        defaultCount: defCount,
        fillRank: 0,
      },
      roleIdx: -1,
      fleetIdx: escortIdx,
      escortIdx,
    });
  }

  for (let roleIdx = 0; roleIdx < allyRoles.length; roleIdx++) {
    const role = allyRoles[roleIdx];
    const life = pilot.baseStates?.[role.sectorId]?.life;
    if (life) {
      const baseNode = getMapNodeById(role.sectorId);
      const spareAlloc = allocateSparesAcrossGroups(baseNode, life, currentDay, {
        baseLifeCfg: adminConfig?.baseLife,
        baseTypesCfg: adminConfig?.baseTypes,
        gearRecoveryCfg: adminConfig?.gearRecovery,
        fillOrder: primaryFillOrder,
      });

      for (const group of FORCE_COMMIT_GROUPS) {
        const ready = Math.max(
          0,
          Math.floor(getBaseGroupPool(life, group).ready)
        );
        const spareReady = spareAlloc ? spareAlloc.spareFlyingByGroup[group] : 0;
        const effectiveReady = ready + spareReady;
        if (effectiveReady <= 0) continue;

        const sourceFillPct = getEffectiveForceCommitFillPct(
          pilot,
          role.sectorId,
          group
        );
        const sourceCap =
          sourceFillPct > 0
            ? Math.floor((effectiveReady * sourceFillPct) / 100)
            : 0;
        const { pct } = getEffectiveForceCommitPct(
          pilot,
          role.sectorId,
          group,
          role.column,
          cfg
        );
        const suggested =
          sourceCap > 0 && pct > 0
            ? Math.min(sourceCap, Math.ceil((pct / 100) * effectiveReady))
            : 0;
        const key = `${role.sectorId}::${group}`;
        candidates.push({
          row: {
            key,
            sectorId: role.sectorId,
            group,
            ready,
            spareReady,
            suggested,
            defaultCount: defaultByKey.get(key) ?? 0,
            fillRank: 0,
          },
          roleIdx,
          fleetIdx: 0,
          escortIdx: -1,
        });
      }
    }

    const eligibleFleets = getEligibleFleetsForSector(
      pilot,
      'ally',
      role.sectorId,
      adminConfig?.fleets
    );
    for (let fleetIdx = 0; fleetIdx < eligibleFleets.length; fleetIdx++) {
      const fleet = eligibleFleets[fleetIdx];
      const ready = Math.max(0, Math.floor(fleet.pool.ready));
      if (ready <= 0) continue;
      const rawFleetPct = fleet.missionPct?.[role.column];
      const pct =
        typeof rawFleetPct === 'number' && Number.isFinite(rawFleetPct)
          ? Math.max(0, Math.min(100, Math.round(rawFleetPct)))
          : getEffectiveForceCommitPct(
              pilot,
              role.sectorId,
              'fleet',
              role.column,
              cfg
            ).pct;
      const suggested =
        pct > 0 ? Math.min(ready, Math.ceil((pct / 100) * ready)) : 0;
      const key = `${role.sectorId}::fleet::${fleet.id}`;
      candidates.push({
        row: {
          key,
          sectorId: role.sectorId,
          group: 'fleet',
          fleetId: fleet.id,
          fleetName: fleet.name,
          ready,
          spareReady: 0,
          suggested,
          defaultCount: defaultByKey.get(key) ?? 0,
          fillRank: 0,
        },
        roleIdx,
        fleetIdx,
        escortIdx: -1,
      });
    }
  }

  if (candidates.length === 0) {
    return {
      ok: false,
      reason: 'no_forces',
      allyNonBase,
      battleCeiling,
      ruleCap,
      defaultTotal: Math.min(battleCeiling, allyNonBase),
      maxTotal: Math.min(battleCeiling, allyNonBase),
      rows: [],
      enemyTotal,
      enemyByGroup,
    };
  }

  // Assign fillRank in the exact effective fill order (escort fleets first, then base groups/fleets)
  const inFillOrder = [...candidates].sort((a, b) => {
    const ea = a.row.escort ? 0 : 1;
    const eb = b.row.escort ? 0 : 1;
    if (ea !== eb) return ea - eb;
    if (a.row.escort && b.row.escort) {
      return a.escortIdx - b.escortIdx;
    }
    const ra = primaryRank.get(a.row.group) ?? 999;
    const rb = primaryRank.get(b.row.group) ?? 999;
    if (ra !== rb) return ra - rb;
    if (a.roleIdx !== b.roleIdx) return a.roleIdx - b.roleIdx;
    return a.fleetIdx - b.fleetIdx;
  });
  inFillOrder.forEach((c, idx) => {
    c.row.fillRank = idx;
  });

  // Group rows by base (neighbours sorted by name) then that base's effective fill order, with escort rows at the TOP
  const baseNameCache = new Map<string, string>();
  const baseOrderRankCache = new Map<string, Map<ForceCommitRowId, number>>();
  for (const role of allyRoles) {
    if (!baseNameCache.has(role.sectorId)) {
      baseNameCache.set(
        role.sectorId,
        getMapNodeById(role.sectorId)?.name ?? role.sectorId
      );
      const baseFillOrder = getEffectiveForceCommitFillOrder(
        pilot,
        role.sectorId,
        cfg
      );
      const rMap = new Map<ForceCommitRowId, number>();
      baseFillOrder.forEach((id, idx) => rMap.set(id, idx));
      baseOrderRankCache.set(role.sectorId, rMap);
    }
  }

  const displaySorted = [...candidates].sort((a, b) => {
    const ea = a.row.escort ? 0 : 1;
    const eb = b.row.escort ? 0 : 1;
    if (ea !== eb) return ea - eb;
    if (a.row.escort && b.row.escort) {
      return a.escortIdx - b.escortIdx;
    }
    if (a.row.sectorId !== b.row.sectorId) {
      const nameA = baseNameCache.get(a.row.sectorId) ?? a.row.sectorId;
      const nameB = baseNameCache.get(b.row.sectorId) ?? b.row.sectorId;
      const cmp = nameA.localeCompare(nameB, 'vi');
      if (cmp !== 0) return cmp;
      return a.row.sectorId.localeCompare(b.row.sectorId);
    }
    const rMap = baseOrderRankCache.get(a.row.sectorId);
    const ra = rMap?.get(a.row.group) ?? 999;
    const rb = rMap?.get(b.row.group) ?? 999;
    if (ra !== rb) return ra - rb;
    return a.fleetIdx - b.fleetIdx;
  });

  const rows = displaySorted.map((c) => c.row);
  let sumDefault = 0;
  let sumReady = 0;
  for (const r of rows) {
    sumDefault += r.defaultCount;
    sumReady += r.ready + r.spareReady;
  }

  return {
    ok: true,
    allyNonBase,
    battleCeiling,
    ruleCap,
    defaultTotal: allyNonBase + sumDefault,
    maxTotal: Math.min(battleCeiling, allyNonBase + sumReady),
    rows,
    enemyTotal,
    enemyByGroup,
  };
}

export function distributeMusterTotal(
  rows: readonly MusterViewRow[],
  total: number,
  allyNonBase: number,
  tickedKeys: ReadonlySet<string> | readonly string[]
): Record<string, number> {
  const tickedSet =
    tickedKeys instanceof Set ? tickedKeys : new Set<string>(tickedKeys);
  const out: Record<string, number> = {};
  const tickedRows: MusterViewRow[] = [];

  for (const row of rows) {
    out[row.key] = 0;
    if (tickedSet.has(row.key)) {
      tickedRows.push(row);
    }
  }

  tickedRows.sort((a, b) => {
    const ea = a.escort ? 0 : 1;
    const eb = b.escort ? 0 : 1;
    if (ea !== eb) return ea - eb;
    return a.fillRank - b.fillRank;
  });

  let maxTickedReady = 0;
  for (const row of tickedRows) {
    maxTickedReady +=
      Math.max(0, Math.floor(row.ready)) +
      Math.max(0, Math.floor(row.spareReady));
  }

  const safeNonBase = Math.max(0, Math.floor(allyNonBase));
  const rawNeed = Number.isFinite(total) ? Math.floor(total) - safeNonBase : 0;
  let remaining = Math.max(0, Math.min(maxTickedReady, rawNeed));

  // Pass 1: in fill order, give each ticked row up to suggested
  for (const row of tickedRows) {
    if (remaining <= 0) break;
    const cap =
      Math.max(0, Math.floor(row.ready)) +
      Math.max(0, Math.floor(row.spareReady));
    const sug = Math.max(0, Math.min(cap, Math.floor(row.suggested)));
    const give = Math.min(sug, remaining);
    out[row.key] = give;
    remaining -= give;
  }

  // Pass 2: in fill order, give the rest up to ready + spareReady
  for (const row of tickedRows) {
    if (remaining <= 0) break;
    const cap =
      Math.max(0, Math.floor(row.ready)) +
      Math.max(0, Math.floor(row.spareReady));
    const extraCap = Math.max(0, cap - out[row.key]);
    const give = Math.min(extraCap, remaining);
    out[row.key] += give;
    remaining -= give;
  }

  return out;
}

