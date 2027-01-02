import { getCachedConfig, setCachedConfig } from './configCache';
import { getActiveMap, getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseFaction,
  BaseLifeConfig,
  BaseLifeGarrisonState,
  CombatUnit,
  CommanderBaseHelpMode,
  CommanderEscortShareConfig,
  CommanderEscortShareKey,
  CommanderFinalGoal,
  CommanderFleetOrder,
  CommanderFleetsConfig,
  CommanderGearLoan,
  CommanderLoanPurpose,
  CommanderOpenRoadConfig,
  CommanderOrderKind,
  CommanderOrderPriorityConfig,
  CommanderPendingOrder,
  CommanderQueuedOrder,
  CommanderSelfFightConfig,
  CommanderUpkeepRecord,
  Fleet,
  FleetBattleRecord,
  FleetBattleType,
  FleetCommandState,
  FleetDetachedFrom,
  FleetFaction,
  FleetFlagshipConfig,
  FleetHireConfig,
  FleetKind,
  FleetLeaderTransit,
  FleetLogEntry,
  FleetLogKind,
  FleetRank,
  FleetRanksConfig,
  FleetRole,
  FleetSelfFightConfig,
  FleetSelfFightMode,
  FleetSelfFightStats,
  FleetSmartAutoState,
  FleetSmartReasonKey,
  FleetSpeedMultConfig,
  FleetStatus,
  FleetSupportConfig,
  FleetsConfig,
  ForceCommitColumnId,
  ForceCommitRow,
  Language,
  PilotAccount,
  PilotFleetsState,
  RegularForceKind,
  TaskForce,
  TaskForceAssignedBy,
  TaskForceMission,
  TaskForceOriginRecord,
  TaskForcePendingMember,
  TaskForceRouteRef,
  TaskForceStatus,
  TravelLeg,
  TravelOrderSource,
  TravelRoute,
  WorldNewsEntry,
} from '../types/game';
import { getEnemyNationName } from '../utils/battleDisplay';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getBaseSiege, getSiegePct } from './baseSiege';
import { getBaseLevel, getBaseMk } from './baseTypes';
import { getEnemyIntelLevel } from './enemyFaction';
import { getSectorFaction, neighbours } from './frontline';
import {
  computeEffectiveGearRepairDays,
  computeEffectivePilotRestDays,
  getGroupReadiness,
  recordDestroyedInPool,
  recoverPoolForDay,
  sanitizeGearRecoveryConfig,
  sanitizeRecoveryPool,
} from './gearRecovery';
import { getSupportRepairTimePct } from './nationBuffs';
import { computeRoute, sanitizeTravelLegs } from './travel';
import {
  autoAssignAdmiralForFleet,
  getFleetRecoveryAdmiralMods,
  getRallyDaysDeltaForFaction,
  isFleetMovementHiddenByAdmiral,
} from './admirals';
import {
  computeSecretaryTravelHours,
  getHighestActiveSecretaryForFleet,
  pruneOrphanSecretaries,
} from './secretaries';
import type { SecretaryLevelDef } from '../types/game';

export const FLEETS_MAX_NUM = 999_999_999;

export const DEFAULT_FLEET_NAME_POOL_VSS: readonly string[] = [
  'Phoenix',
  'Hope',
  'LightSpeed',
  'Rescue',
  'Vanguard',
  'Sniper',
  'Aegis',
  'Valkyrie',
  'Nova',
  'Tempest',
  'Guardian',
  'Comet',
  'Aurora',
  'Bastion',
];

export const DEFAULT_FLEET_NAME_POOL_ENEMY: readonly string[] = [
  'Abyss',
  'Eclipse',
  'Shade',
  'Reaper',
  'Hollow',
  'Wraith',
  'Vortex',
  'Obsidian',
  'Dread',
  'Phantom',
  'Ruin',
  'Scourge',
  'Onyx',
  'Blight',
];

export const DEFAULT_FLEET_FLAGSHIPS: readonly FleetFlagshipConfig[] = [
  {
    id: 'cruiser',
    nameVi: 'Tuần dương hạm',
    nameEn: 'Cruiser',
    gearCap: 20,
    hpPct: 0,
    defPct: 0,
    repairSpeedPct: 0,
    extraDaysPerHop: 0,
  },
  {
    id: 'battleship',
    nameVi: 'Thiết giáp hạm',
    nameEn: 'Battleship',
    gearCap: 20,
    hpPct: 10,
    defPct: 5,
    repairSpeedPct: 0,
    extraDaysPerHop: 1,
  },
  {
    id: 'carrier',
    nameVi: 'Tàu sân bay',
    nameEn: 'Carrier',
    gearCap: 30,
    hpPct: 0,
    defPct: -5,
    repairSpeedPct: 25,
    extraDaysPerHop: 0,
  },
];

export const DEFAULT_FLEET_MISSION_PCT: ForceCommitRow = {
  defend: 100,
  assault: 30,
  patrol: 30,
  pirate: 20,
};

export const DEFAULT_CAPITAL_ALLOC_BASE = 100_000_000;
export const DEFAULT_CAPITAL_ALLOC_PER_MK = 100_000;

export const DEFAULT_FLEET_HIRE_CONFIG: FleetHireConfig = {
  enabled: true,
  forceMult: {
    base: 1,
    national: 2,
    commander: 3,
  },
  aiHireEnabled: true,
  aiKeepFundPct: 30,
};

export const DEFAULT_FLEET_SPEED_MULT: FleetSpeedMultConfig = {
  base: 1,
  national: 2,
  commander: 4,
};

export const DEFAULT_COMMANDER_ESCORT_SHARE: CommanderEscortShareConfig = {
  defend: 50,
  assault: 50,
  patrol: 50,
  pirate: 50,
  mission: 50,
};

export const DEFAULT_COMMANDER_ORDER_PRIORITY: CommanderOrderPriorityConfig = {
  top: 1,
  emergencyDefend: 2,
  openRoad: 3,
  escort: 4,
  defend: 5,
  assault: 5,
  helpMission: 6,
  patrol: 7,
  pirate: 7,
  wait: 10,
};

export const DEFAULT_COMMANDER_OPEN_ROAD_CONFIG: CommanderOpenRoadConfig = {
  on: true,
  everyDays: 3,
  minReadyPct: 50,
  minWinPct: 40,
  help: true,
};

export const DEFAULT_COMMANDER_FLEETS_CONFIG: CommanderFleetsConfig = {
  switchOn: true,
  startFleets: 5,
  startGearPerFleet: 20,
  maxBase: 10,
  maxPerMk: 2,
  maxPer5Levels: 1,
  poolBase: 300_000,
  poolPerMk: 100_000,
  defaultMaxGear: 100,
  elite: {
    hpPct: 10,
    atkPct: 10,
    defPct: 10,
  },
  upkeepPerGearMonth: 300,
  upkeepNationPct: 30,
  nationMonthlyCapCr: 500_000,
  councilProposalDays: 7,
  councilProposalFactorPct: 50,
  escortMin: 5,
  joinDaysMin: 1,
  joinDaysMax: 3,
  escortSharePct: { ...DEFAULT_COMMANDER_ESCORT_SHARE },
  baseKeepHomePct: 30,
  helpMode: 'ask',
  helpDeadlineDays: 3,
  helpRetryDays: 30,
  orderPriority: { ...DEFAULT_COMMANDER_ORDER_PRIORITY },
  openRoad: { ...DEFAULT_COMMANDER_OPEN_ROAD_CONFIG },
  selfFight: { enabled: true, minReadyPct: 30 },
};

export const DEFAULT_COMMANDER_SELF_FIGHT_CONFIG: CommanderSelfFightConfig = {
  enabled: true,
  minReadyPct: 30,
};

export const DEFAULT_FLEET_SUPPORT_CONFIG: FleetSupportConfig = {
  powerPerGear: 10,
  commanderPowerPerGear: 12,
  lossWinPct: 10,
  lossLosePct: 30,
  helpMaxGear: null,
};

export const DEFAULT_FLEET_RANKS_CONFIG: FleetRanksConfig = {
  vicePer: 50,
  officerPer: 12,
  captainPct: 100,
  vicePct: 90,
  officerPct: 80,
};

export const DEFAULT_FLEETS_CONFIG: FleetsConfig = {
  switchOn: true,
  autoCommandOn: true,
  guardFleets: 2,
  fleetLogSize: 100,
  startFleets: 10,
  startGearPerFleet: 20,
  capitalPoolBase: 100,
  capitalPoolPerMk: 20,
  capitalAllocBase: DEFAULT_CAPITAL_ALLOC_BASE,
  capitalAllocPerMk: DEFAULT_CAPITAL_ALLOC_PER_MK,
  travelDaysPerHop: 3,
  flagshipChangeDays: 5,
  namePoolVss: [...DEFAULT_FLEET_NAME_POOL_VSS],
  namePoolEnemy: [...DEFAULT_FLEET_NAME_POOL_ENEMY],
  flagships: DEFAULT_FLEET_FLAGSHIPS.map((f) => ({ ...f })),
  hire: {
    enabled: DEFAULT_FLEET_HIRE_CONFIG.enabled,
    forceMult: { ...DEFAULT_FLEET_HIRE_CONFIG.forceMult },
    aiHireEnabled: DEFAULT_FLEET_HIRE_CONFIG.aiHireEnabled,
    aiKeepFundPct: DEFAULT_FLEET_HIRE_CONFIG.aiKeepFundPct,
  },
  commander: {
    ...DEFAULT_COMMANDER_FLEETS_CONFIG,
    elite: { ...DEFAULT_COMMANDER_FLEETS_CONFIG.elite },
    escortSharePct: { ...DEFAULT_COMMANDER_ESCORT_SHARE },
    orderPriority: { ...DEFAULT_COMMANDER_ORDER_PRIORITY },
    openRoad: { ...DEFAULT_COMMANDER_OPEN_ROAD_CONFIG },
    selfFight: { ...DEFAULT_COMMANDER_SELF_FIGHT_CONFIG },
  },
  speedMult: { ...DEFAULT_FLEET_SPEED_MULT },
  support: { ...DEFAULT_FLEET_SUPPORT_CONFIG },
  ranks: { ...DEFAULT_FLEET_RANKS_CONFIG },
};

const VALID_ROLES = new Set<FleetRole>([
  'defend',
  'assault',
  'patrol',
  'pirate',
  'reserve',
]);
const VALID_STATUSES = new Set<FleetStatus>([
  'capital',
  'moving',
  'at_base',
  'in_battle',
  'escort',
  'joining',
]);
const VALID_LOG_KINDS = new Set<FleetLogKind>([
  'order_cmd',
  'order_auto',
  'arrive',
  'battle',
]);

function clampInt(
  val: unknown,
  fallback: number,
  min = 0,
  max = FLEETS_MAX_NUM
): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

function clampSignedNum(
  val: unknown,
  fallback: number,
  min = -100,
  max = FLEETS_MAX_NUM
): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function clampPct(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(100, Math.round(val)));
}

function clampNonNegNum(
  val: unknown,
  fallback: number,
  max = FLEETS_MAX_NUM
): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(max, val));
}

export function cloneFleetHireConfig(
  cfg: FleetHireConfig = DEFAULT_FLEET_HIRE_CONFIG
): FleetHireConfig {
  return {
    enabled: cfg.enabled,
    forceMult: {
      base: cfg.forceMult.base,
      national: cfg.forceMult.national,
      commander: cfg.forceMult.commander,
    },
    aiHireEnabled: cfg.aiHireEnabled,
    aiKeepFundPct: cfg.aiKeepFundPct,
  };
}

export function sanitizeFleetHireConfig(
  raw?: Partial<FleetHireConfig> | null
): FleetHireConfig {
  const def = DEFAULT_FLEET_HIRE_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneFleetHireConfig(def);
  }
  const rawMult =
    raw.forceMult && typeof raw.forceMult === 'object'
      ? (raw.forceMult as unknown as Record<string, unknown>)
      : {};
  return {
    enabled: raw.enabled !== undefined ? Boolean(raw.enabled) : def.enabled,
    forceMult: {
      base: clampNonNegNum(rawMult.base, def.forceMult.base),
      national: clampNonNegNum(rawMult.national, def.forceMult.national),
      commander: clampNonNegNum(rawMult.commander, def.forceMult.commander),
    },
    aiHireEnabled:
      raw.aiHireEnabled !== undefined
        ? Boolean(raw.aiHireEnabled)
        : def.aiHireEnabled,
    aiKeepFundPct: clampPct(raw.aiKeepFundPct, def.aiKeepFundPct),
  };
}

export function cloneFleetSpeedMultConfig(
  cfg: FleetSpeedMultConfig = DEFAULT_FLEET_SPEED_MULT
): FleetSpeedMultConfig {
  return {
    base: cfg.base,
    national: cfg.national,
    commander: cfg.commander,
  };
}

export function sanitizeFleetSpeedMultConfig(
  raw?: Partial<FleetSpeedMultConfig> | null
): FleetSpeedMultConfig {
  const def = DEFAULT_FLEET_SPEED_MULT;
  if (!raw || typeof raw !== 'object') {
    return cloneFleetSpeedMultConfig(def);
  }
  const clampSpeed = (val: unknown, fallback: number): number => {
    if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
    return Math.max(1, Math.min(FLEETS_MAX_NUM, val));
  };
  return {
    base: clampSpeed(raw.base, def.base),
    national: clampSpeed(raw.national, def.national),
    commander: clampSpeed(raw.commander, def.commander),
  };
}

export function cloneCommanderEscortShareConfig(
  cfg: Partial<CommanderEscortShareConfig> | null | undefined = DEFAULT_COMMANDER_ESCORT_SHARE
): CommanderEscortShareConfig {
  const src = cfg ?? DEFAULT_COMMANDER_ESCORT_SHARE;
  return {
    defend: src.defend ?? DEFAULT_COMMANDER_ESCORT_SHARE.defend,
    assault: src.assault ?? DEFAULT_COMMANDER_ESCORT_SHARE.assault,
    patrol: src.patrol ?? DEFAULT_COMMANDER_ESCORT_SHARE.patrol,
    pirate: src.pirate ?? DEFAULT_COMMANDER_ESCORT_SHARE.pirate,
    mission: src.mission ?? DEFAULT_COMMANDER_ESCORT_SHARE.mission,
  };
}

export function sanitizeCommanderEscortShareConfig(
  raw?: Partial<CommanderEscortShareConfig> | null
): CommanderEscortShareConfig {
  const def = DEFAULT_COMMANDER_ESCORT_SHARE;
  if (!raw || typeof raw !== 'object') {
    return cloneCommanderEscortShareConfig(def);
  }
  return {
    defend: clampPct(raw.defend, def.defend),
    assault: clampPct(raw.assault, def.assault),
    patrol: clampPct(raw.patrol, def.patrol),
    pirate: clampPct(raw.pirate, def.pirate),
    mission: clampPct(raw.mission, def.mission),
  };
}

export function sanitizePilotCmdrEscortShare(
  raw: unknown
): Partial<CommanderEscortShareConfig> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const rec = raw as Record<string, unknown>;
  const keys: CommanderEscortShareKey[] = [
    'defend',
    'assault',
    'patrol',
    'pirate',
    'mission',
  ];
  const out: Partial<CommanderEscortShareConfig> = {};
  let hasAny = false;
  for (const key of keys) {
    const val = rec[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      out[key] = clampPct(val, DEFAULT_COMMANDER_ESCORT_SHARE[key]);
      hasAny = true;
    }
  }
  return hasAny ? out : undefined;
}

/**
 * CMDR-1c2 ITEM 2: Sanitizes optional per-save nation share (%) for commander fleet upkeep.
 * Returns integer 0-100 when valid, or undefined to fall back to config upkeepNationPct.
 */
export function sanitizePilotCmdrNationSharePct(
  raw: unknown
): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

/**
 * CMDR-1c2 ITEM 2: Effective national fund share (%) for monthly commander fleet upkeep.
 * Uses `pilot.cmdrNationSharePct` (0-100) when set, otherwise config `upkeepNationPct`.
 */
export function getEffectiveNationSharePct(
  pilot: Pick<PilotAccount, 'cmdrNationSharePct'>,
  cfg?:
    | Partial<AdminConfig>
    | Partial<FleetsConfig>
    | Partial<CommanderFleetsConfig>
    | null
): number {
  const sanitized = sanitizePilotCmdrNationSharePct(pilot.cmdrNationSharePct);
  if (sanitized !== undefined) return sanitized;
  if (cfg && typeof cfg === 'object') {
    if ('fleets' in cfg) {
      return sanitizeCommanderFleetsConfig(
        sanitizeFleetsConfig((cfg as Partial<AdminConfig>).fleets).commander
      ).upkeepNationPct;
    }
    if ('commander' in cfg) {
      return sanitizeCommanderFleetsConfig(
        (cfg as Partial<FleetsConfig>).commander
      ).upkeepNationPct;
    }
    if ('upkeepNationPct' in cfg) {
      return sanitizeCommanderFleetsConfig(
        cfg as Partial<CommanderFleetsConfig>
      ).upkeepNationPct;
    }
  }
  return DEFAULT_COMMANDER_FLEETS_CONFIG.upkeepNationPct;
}

export function cloneCommanderOrderPriorityConfig(
  cfg?: Partial<CommanderOrderPriorityConfig> | null
): CommanderOrderPriorityConfig {
  const def = DEFAULT_COMMANDER_ORDER_PRIORITY;
  return {
    top: cfg?.top ?? def.top,
    emergencyDefend: cfg?.emergencyDefend ?? def.emergencyDefend,
    openRoad: cfg?.openRoad ?? def.openRoad,
    escort: cfg?.escort ?? def.escort,
    defend: cfg?.defend ?? def.defend,
    assault: cfg?.assault ?? def.assault,
    helpMission: cfg?.helpMission ?? def.helpMission,
    patrol: cfg?.patrol ?? def.patrol,
    pirate: cfg?.pirate ?? def.pirate,
    wait: cfg?.wait ?? def.wait,
  };
}

export function sanitizeCommanderOrderPriorityConfig(
  raw?: Partial<CommanderOrderPriorityConfig> | null
): CommanderOrderPriorityConfig {
  const def = DEFAULT_COMMANDER_ORDER_PRIORITY;
  if (!raw || typeof raw !== 'object') {
    return cloneCommanderOrderPriorityConfig(def);
  }
  return {
    top: clampInt(raw.top, def.top, 1, 10),
    emergencyDefend: clampInt(raw.emergencyDefend, def.emergencyDefend, 1, 10),
    openRoad: clampInt(raw.openRoad, def.openRoad, 1, 10),
    escort: clampInt(raw.escort, def.escort, 1, 10),
    defend: clampInt(raw.defend, def.defend, 1, 10),
    assault: clampInt(raw.assault, def.assault, 1, 10),
    helpMission: clampInt(raw.helpMission, def.helpMission, 1, 10),
    patrol: clampInt(raw.patrol, def.patrol, 1, 10),
    pirate: clampInt(raw.pirate, def.pirate, 1, 10),
    wait: clampInt(raw.wait, def.wait, 1, 10),
  };
}

export function cloneCommanderOpenRoadConfig(
  cfg?: Partial<CommanderOpenRoadConfig> | null
): CommanderOpenRoadConfig {
  const def = DEFAULT_COMMANDER_OPEN_ROAD_CONFIG;
  return {
    on: cfg?.on ?? def.on,
    everyDays: cfg?.everyDays ?? def.everyDays,
    minReadyPct: cfg?.minReadyPct ?? def.minReadyPct,
    minWinPct: cfg?.minWinPct ?? def.minWinPct,
    help: cfg?.help ?? def.help,
  };
}

export function sanitizeCommanderOpenRoadConfig(
  raw?: Partial<CommanderOpenRoadConfig> | null
): CommanderOpenRoadConfig {
  const def = DEFAULT_COMMANDER_OPEN_ROAD_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneCommanderOpenRoadConfig(def);
  }
  return {
    on: raw.on !== undefined ? Boolean(raw.on) : def.on,
    everyDays: clampInt(raw.everyDays, def.everyDays, 1, FLEETS_MAX_NUM),
    minReadyPct: clampPct(raw.minReadyPct, def.minReadyPct),
    minWinPct: clampPct(raw.minWinPct, def.minWinPct),
    help: raw.help !== undefined ? Boolean(raw.help) : def.help,
  };
}

export function cloneCommanderSelfFightConfig(
  cfg?: Partial<CommanderSelfFightConfig> | null
): CommanderSelfFightConfig {
  const def = DEFAULT_COMMANDER_SELF_FIGHT_CONFIG;
  return {
    enabled: cfg?.enabled ?? def.enabled,
    minReadyPct: cfg?.minReadyPct ?? def.minReadyPct,
  };
}

export function sanitizeCommanderSelfFightConfig(
  raw?: Partial<CommanderSelfFightConfig> | null
): CommanderSelfFightConfig {
  const def = DEFAULT_COMMANDER_SELF_FIGHT_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneCommanderSelfFightConfig(def);
  }
  return {
    enabled: raw.enabled !== undefined ? Boolean(raw.enabled) : def.enabled,
    minReadyPct: clampPct(raw.minReadyPct, def.minReadyPct),
  };
}

export function cloneCommanderFleetsConfig(
  cfg: CommanderFleetsConfig = DEFAULT_COMMANDER_FLEETS_CONFIG
): CommanderFleetsConfig {
  return {
    switchOn: cfg.switchOn,
    startFleets: cfg.startFleets,
    startGearPerFleet: cfg.startGearPerFleet,
    maxBase: cfg.maxBase,
    maxPerMk: cfg.maxPerMk,
    maxPer5Levels: cfg.maxPer5Levels,
    poolBase: cfg.poolBase,
    poolPerMk: cfg.poolPerMk,
    defaultMaxGear: cfg.defaultMaxGear,
    elite: {
      hpPct: cfg.elite.hpPct,
      atkPct: cfg.elite.atkPct,
      defPct: cfg.elite.defPct,
    },
    upkeepPerGearMonth: cfg.upkeepPerGearMonth,
    upkeepNationPct:
      cfg.upkeepNationPct ?? DEFAULT_COMMANDER_FLEETS_CONFIG.upkeepNationPct,
    nationMonthlyCapCr:
      cfg.nationMonthlyCapCr ??
      DEFAULT_COMMANDER_FLEETS_CONFIG.nationMonthlyCapCr,
    councilProposalDays:
      cfg.councilProposalDays ??
      DEFAULT_COMMANDER_FLEETS_CONFIG.councilProposalDays,
    councilProposalFactorPct:
      cfg.councilProposalFactorPct ??
      DEFAULT_COMMANDER_FLEETS_CONFIG.councilProposalFactorPct,
    escortMin: cfg.escortMin ?? DEFAULT_COMMANDER_FLEETS_CONFIG.escortMin,
    joinDaysMin: cfg.joinDaysMin ?? DEFAULT_COMMANDER_FLEETS_CONFIG.joinDaysMin,
    joinDaysMax: cfg.joinDaysMax ?? DEFAULT_COMMANDER_FLEETS_CONFIG.joinDaysMax,
    escortSharePct: cloneCommanderEscortShareConfig(cfg.escortSharePct),
    baseKeepHomePct:
      cfg.baseKeepHomePct ?? DEFAULT_COMMANDER_FLEETS_CONFIG.baseKeepHomePct,
    helpMode: cfg.helpMode ?? DEFAULT_COMMANDER_FLEETS_CONFIG.helpMode ?? 'ask',
    helpDeadlineDays:
      cfg.helpDeadlineDays ??
      DEFAULT_COMMANDER_FLEETS_CONFIG.helpDeadlineDays ??
      3,
    helpRetryDays:
      cfg.helpRetryDays ?? DEFAULT_COMMANDER_FLEETS_CONFIG.helpRetryDays ?? 30,
    orderPriority: cloneCommanderOrderPriorityConfig(cfg.orderPriority),
    openRoad: cloneCommanderOpenRoadConfig(cfg.openRoad),
    selfFight: cloneCommanderSelfFightConfig(cfg.selfFight),
  };
}

const VALID_CMDR_HELP_MODES: ReadonlySet<CommanderBaseHelpMode> = new Set([
  'ask',
  'auto',
  'never',
]);

const VALID_CMDR_LOAN_PURPOSES: ReadonlySet<CommanderLoanPurpose> = new Set([
  'mission',
  'defend',
  'patrol',
  'pirate',
  'all',
]);

export function sanitizeCommanderBaseHelpMode(
  raw: unknown,
  fallback: CommanderBaseHelpMode = 'ask'
): CommanderBaseHelpMode {
  return typeof raw === 'string' &&
    VALID_CMDR_HELP_MODES.has(raw as CommanderBaseHelpMode)
    ? (raw as CommanderBaseHelpMode)
    : fallback;
}

export function sanitizeCommanderLoans(
  raw: unknown,
  allyFleets?: readonly Fleet[] | null
): CommanderGearLoan[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const cmdrIds =
    Array.isArray(allyFleets) && allyFleets.length > 0
      ? new Set(allyFleets.filter((f) => isCommanderFleet(f)).map((f) => f.id))
      : null;
  const out: CommanderGearLoan[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const fleetId = typeof obj.fleetId === 'string' ? obj.fleetId.trim() : '';
    const sectorId =
      typeof obj.sectorId === 'string' ? obj.sectorId.trim() : '';
    const purpose = obj.purpose as CommanderLoanPurpose;
    if (!fleetId || !sectorId || !VALID_CMDR_LOAN_PURPOSES.has(purpose)) {
      continue;
    }
    if (cmdrIds && !cmdrIds.has(fleetId)) continue;
    let gearMax: number | null = null;
    if (obj.gearMax === null || obj.gearMax === undefined) {
      gearMax = null;
    } else if (
      typeof obj.gearMax === 'number' &&
      Number.isFinite(obj.gearMax) &&
      Math.floor(obj.gearMax) >= 1
    ) {
      gearMax = Math.min(FLEETS_MAX_NUM, Math.floor(obj.gearMax));
    } else {
      continue;
    }
    let untilDay: number | null = null;
    if (obj.untilDay === null || obj.untilDay === undefined) {
      untilDay = null;
    } else if (
      typeof obj.untilDay === 'number' &&
      Number.isFinite(obj.untilDay)
    ) {
      untilDay = Math.max(0, Math.floor(obj.untilDay));
    }
    const missionRef =
      typeof obj.missionRef === 'string' && obj.missionRef.trim().length > 0
        ? obj.missionRef.trim()
        : undefined;
    out.push({
      fleetId,
      sectorId,
      purpose,
      gearMax,
      untilDay,
      ...(missionRef !== undefined ? { missionRef } : {}),
    });
  }
  return out.length > 0 ? out : undefined;
}

/**
 * CMDR-1d2: Ends all active commander loans for `fleetId` (e.g. when moved, recalled,
 * or joining escort from another base) and appends one fleetLog line if any were ended.
 */
/**
 * CMDR-1f ITEM 6: A standing loan has no missionRef and no untilDay expiry.
 */
export function isStandingCommanderLoan(
  loan: Pick<CommanderGearLoan, 'missionRef' | 'untilDay'> | null | undefined
): boolean {
  if (!loan) return false;
  const noMissionRef =
    loan.missionRef === undefined ||
    loan.missionRef === null ||
    (typeof loan.missionRef === 'string' && loan.missionRef.trim().length === 0);
  const noUntilDay = loan.untilDay === null || loan.untilDay === undefined;
  return noMissionRef && noUntilDay;
}

/**
 * CMDR-1f ITEM 6: Returns true when `sectorId` still has at least one standing commander loan.
 */
export function hasStandingLoanForBase(
  pilot: Pick<PilotAccount, 'cmdrLoans'>,
  sectorId: string
): boolean {
  const loans = pilot.cmdrLoans;
  if (!Array.isArray(loans) || loans.length === 0) return false;
  return loans.some((l) => l.sectorId === sectorId && isStandingCommanderLoan(l));
}

const VALID_TF_ROLES: ReadonlySet<FleetRole> = new Set([
  'assault',
  'defend',
  'patrol',
  'pirate',
  'reserve',
]);

/**
 * CMDR-1g ITEM 1: Sanitizes optional `pilot.taskForces` on save/load (save version stays 16).
 */
export function sanitizeTaskForces(
  raw: unknown,
  allyFleets?: readonly Fleet[] | null
): TaskForce[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const validFleetIds =
    Array.isArray(allyFleets) && allyFleets.length > 0
      ? new Set(allyFleets.filter((f) => isCommanderFleet(f)).map((f) => f.id))
      : null;
  const seenIds = new Set<string>();
  const out: TaskForce[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id.trim() : '';
    const mission: TaskForceMission | undefined =
      obj.mission === 'border' || obj.mission === 'trade'
        ? obj.mission
        : undefined;
    const targetSectorId =
      typeof obj.targetSectorId === 'string' ? obj.targetSectorId.trim() : '';
    if (!id || seenIds.has(id)) continue;
    if (!mission && !targetSectorId) continue;

    const assignedBy: TaskForceAssignedBy | undefined =
      obj.assignedBy === 'auto' || obj.assignedBy === 'commander'
        ? obj.assignedBy
        : undefined;

    let assignedBases: string[] | undefined;
    if (Array.isArray(obj.assignedBases)) {
      const seenB = new Set<string>();
      const cleanB: string[] = [];
      for (const b of obj.assignedBases) {
        if (typeof b !== 'string') continue;
        const clean = b.trim();
        if (!clean || seenB.has(clean)) continue;
        seenB.add(clean);
        cleanB.push(clean);
      }
      if (cleanB.length > 0) assignedBases = cleanB;
    }

    let assignedRoutes: TaskForceRouteRef[] | undefined;
    if (Array.isArray(obj.assignedRoutes)) {
      const seenR = new Set<string>();
      const cleanR: TaskForceRouteRef[] = [];
      for (const r of obj.assignedRoutes) {
        if (!r || typeof r !== 'object') continue;
        const rec = r as Record<string, unknown>;
        const a = typeof rec.a === 'string' ? rec.a.trim() : '';
        const b = typeof rec.b === 'string' ? rec.b.trim() : '';
        if (!a || !b || a === b) continue;
        const key = a < b ? `${a}|${b}` : `${b}|${a}`;
        if (seenR.has(key)) continue;
        seenR.add(key);
        cleanR.push({ a, b });
      }
      if (cleanR.length > 0) assignedRoutes = cleanR;
    }

    let lostListedLogged: string[] | undefined;
    if (Array.isArray(obj.lostListedLogged)) {
      const seenL = new Set<string>();
      const cleanL: string[] = [];
      for (const l of obj.lostListedLogged) {
        if (typeof l !== 'string') continue;
        const clean = l.trim();
        if (!clean || seenL.has(clean)) continue;
        seenL.add(clean);
        cleanL.push(clean);
      }
      if (cleanL.length > 0) lostListedLogged = cleanL;
    }

    let memberRestReturnByFleetId: Record<string, string> | undefined;
    if (
      obj.memberRestReturnByFleetId &&
      typeof obj.memberRestReturnByFleetId === 'object'
    ) {
      const cleanRest: Record<string, string> = {};
      for (const [fid, sid] of Object.entries(
        obj.memberRestReturnByFleetId as Record<string, unknown>
      )) {
        if (typeof sid !== 'string') continue;
        const cleanSid = sid.trim();
        if (!fid || !cleanSid) continue;
        if (validFleetIds && !validFleetIds.has(fid)) continue;
        cleanRest[fid] = cleanSid;
      }
      if (Object.keys(cleanRest).length > 0) {
        memberRestReturnByFleetId = cleanRest;
      }
    }

    const rawName = typeof obj.name === 'string' ? obj.name.trim() : '';
    const name = rawName.length > 0 ? rawName.slice(0, 48) : id;
    const role: FleetRole =
      typeof obj.role === 'string' && VALID_TF_ROLES.has(obj.role as FleetRole)
        ? (obj.role as FleetRole)
        : 'defend';
    const days =
      typeof obj.days === 'number' && Number.isFinite(obj.days) && obj.days >= 1
        ? Math.floor(obj.days)
        : null;
    const leaderId =
      typeof obj.leaderId === 'string' && obj.leaderId.trim().length > 0
        ? obj.leaderId.trim()
        : null;
    const engageEarly = obj.engageEarly === true;
    const createdDay =
      typeof obj.createdDay === 'number' && Number.isFinite(obj.createdDay)
        ? Math.max(0, Math.floor(obj.createdDay))
        : 0;
    const status: TaskForceStatus =
      obj.status === 'active' ? 'active' : 'gathering';
    const activeDay =
      typeof obj.activeDay === 'number' && Number.isFinite(obj.activeDay)
        ? Math.max(0, Math.floor(obj.activeDay))
        : undefined;

    const memberFleetIds: string[] = [];
    const seenMembers = new Set<string>();
    if (Array.isArray(obj.memberFleetIds)) {
      for (const m of obj.memberFleetIds) {
        if (typeof m !== 'string') continue;
        const cleanM = m.trim();
        if (!cleanM || seenMembers.has(cleanM)) continue;
        if (validFleetIds && !validFleetIds.has(cleanM)) continue;
        seenMembers.add(cleanM);
        memberFleetIds.push(cleanM);
      }
    }

    let originByFleetId: Record<string, TaskForceOriginRecord> | undefined;
    if (obj.originByFleetId && typeof obj.originByFleetId === 'object') {
      const cleanOrigins: Record<string, TaskForceOriginRecord> = {};
      for (const [fid, rec] of Object.entries(
        obj.originByFleetId as Record<string, unknown>
      )) {
        if (!rec || typeof rec !== 'object') continue;
        const r = rec as Record<string, unknown>;
        const sectorId =
          typeof r.sectorId === 'string' ? r.sectorId.trim() : '';
        if (!sectorId) continue;
        const origStatus: 'capital' | 'at_base' | 'escort' =
          r.status === 'escort'
            ? 'escort'
            : r.status === 'capital'
              ? 'capital'
              : 'at_base';
        const origRole: FleetRole =
          typeof r.role === 'string' && VALID_TF_ROLES.has(r.role as FleetRole)
            ? (r.role as FleetRole)
            : 'reserve';
        cleanOrigins[fid] = { sectorId, status: origStatus, role: origRole };
      }
      if (Object.keys(cleanOrigins).length > 0) {
        originByFleetId = cleanOrigins;
      }
    }

    let pendingMembers: TaskForcePendingMember[] | undefined;
    if (Array.isArray(obj.pendingMembers)) {
      const cleanPending: TaskForcePendingMember[] = [];
      const seenPending = new Set<string>();
      for (const pm of obj.pendingMembers) {
        if (!pm || typeof pm !== 'object') continue;
        const p = pm as Record<string, unknown>;
        const sourceFleetId =
          typeof p.sourceFleetId === 'string' ? p.sourceFleetId.trim() : '';
        const gear =
          typeof p.gear === 'number' && Number.isFinite(p.gear)
            ? Math.floor(p.gear)
            : 0;
        if (!sourceFleetId || gear < 1 || seenPending.has(sourceFleetId)) continue;
        if (validFleetIds && !validFleetIds.has(sourceFleetId)) continue;
        seenPending.add(sourceFleetId);
        const pLeaderId =
          typeof p.leaderId === 'string' && p.leaderId.trim().length > 0
            ? p.leaderId.trim()
            : null;
        cleanPending.push({
          sourceFleetId,
          gear,
          wholeFleet: p.wholeFleet === true,
          ...(pLeaderId !== null ? { leaderId: pLeaderId } : {}),
        });
      }
      if (cleanPending.length > 0) {
        pendingMembers = cleanPending;
      }
    }

    if (memberFleetIds.length === 0 && (!pendingMembers || pendingMembers.length === 0)) {
      continue;
    }

    seenIds.add(id);
    out.push({
      id,
      name,
      targetSectorId,
      role,
      days,
      leaderId,
      memberFleetIds,
      engageEarly,
      createdDay,
      status,
      ...(activeDay !== undefined ? { activeDay } : {}),
      ...(originByFleetId !== undefined ? { originByFleetId } : {}),
      ...(pendingMembers !== undefined ? { pendingMembers } : {}),
      ...(mission !== undefined ? { mission } : {}),
      ...(assignedBases !== undefined ? { assignedBases } : {}),
      ...(assignedRoutes !== undefined ? { assignedRoutes } : {}),
      ...(assignedBy !== undefined ? { assignedBy } : {}),
      ...(lostListedLogged !== undefined ? { lostListedLogged } : {}),
      ...(memberRestReturnByFleetId !== undefined
        ? { memberRestReturnByFleetId }
        : {}),
    });
  }

  return out.length > 0 ? out : undefined;
}

/**
 * CMDR-1g ITEM 3: Returns true when `fleet` belongs to a gathering task force
 * with `engageEarly === false`, so it waits and does NOT join battles or defence.
 */
export function isFleetWaitingInGatheringTaskForce(
  pilot: { taskForces?: readonly TaskForce[] } | null | undefined,
  fleet: Pick<Fleet, 'id' | 'taskForceId'> | null | undefined
): boolean {
  if (!fleet?.taskForceId || !pilot?.taskForces || pilot.taskForces.length === 0) {
    return false;
  }
  const tf = pilot.taskForces.find((g) => g.id === fleet.taskForceId);
  if (!tf) return false;
  return tf.status === 'gathering' && !tf.engageEarly;
}

/**
 * CMDR-1f ITEM 6: Repairs any base whose `cmdrHelp` is `'auto'` without a standing loan
 * back to `'ask'` (covers old saves and post-loan-removal state).
 */
export function repairOrphanAutoHelpBases(pilot: PilotAccount): PilotAccount {
  const baseStates = pilot.baseStates;
  if (!baseStates || typeof baseStates !== 'object') return pilot;
  let changed = false;
  const nextBaseStates: PilotAccount['baseStates'] = { ...baseStates };
  for (const [secId, bs] of Object.entries(baseStates)) {
    if (bs?.cmdrHelp === 'auto' && !hasStandingLoanForBase(pilot, secId)) {
      nextBaseStates[secId] = { ...bs, cmdrHelp: 'ask' };
      changed = true;
    }
  }
  return changed ? { ...pilot, baseStates: nextBaseStates } : pilot;
}

export function endCommanderLoansForFleet(
  pilot: PilotAccount,
  fleetId: string,
  currentDay: number,
  reason: 'move' | 'recall' | 'join_escort',
  logSize: number = DEFAULT_FLEETS_CONFIG.fleetLogSize
): PilotAccount {
  const existing = pilot.cmdrLoans;
  if (!Array.isArray(existing) || existing.length === 0) return pilot;
  const removedLoans = existing.filter((l) => l.fleetId === fleetId);
  const remaining = existing.filter((l) => l.fleetId !== fleetId);
  const removed = removedLoans.length;
  if (removed <= 0) return pilot;

  const fleet = pilot.fleets?.ally?.find((f) => f.id === fleetId);
  const fleetName = fleet?.name ?? fleetId;
  const reasonVi =
    reason === 'recall'
      ? 'được triệu hồi'
      : reason === 'join_escort'
        ? 'gia nhập nhóm hộ vệ'
        : 'di chuyển';
  const reasonEn =
    reason === 'recall'
      ? 'recalled'
      : reason === 'join_escort'
        ? 'joined escort'
        : 'moved';

  const logEntry: FleetLogEntry = {
    day: Math.max(0, Math.floor(currentDay || 0)),
    faction: 'ally',
    fleetId,
    kind: 'order_cmd',
    params: {
      fleetName,
      endedLoans: removed,
      reason,
    },
    textVi: `${fleetName} ${reasonVi}: kết thúc ${removed} lệnh cho mượn GEAR`,
    textEn: `${fleetName} ${reasonEn}: ended ${removed} GEAR loan(s)`,
  };

  // CMDR-1f ITEM 6: Any affected base with cmdrHelp === 'auto' and no remaining standing loan reverts to 'ask'.
  const affectedSectors = new Set(removedLoans.map((l) => l.sectorId));
  let nextBaseStates = pilot.baseStates;
  let baseStatesChanged = false;
  for (const secId of affectedSectors) {
    const bs = nextBaseStates?.[secId];
    if (
      bs?.cmdrHelp === 'auto' &&
      !remaining.some((l) => l.sectorId === secId && isStandingCommanderLoan(l))
    ) {
      if (!baseStatesChanged) {
        nextBaseStates = { ...pilot.baseStates };
        baseStatesChanged = true;
      }
      nextBaseStates[secId] = { ...bs, cmdrHelp: 'ask' };
    }
  }

  const nextPilot: PilotAccount = {
    ...pilot,
    ...(baseStatesChanged ? { baseStates: nextBaseStates } : {}),
    fleetLog: appendFleetLog(pilot.fleetLog, [logEntry], logSize),
  };
  if (remaining.length > 0) {
    nextPilot.cmdrLoans = remaining;
  } else {
    delete nextPilot.cmdrLoans;
  }
  return nextPilot;
}

const commanderFleetsConfigCache = new WeakMap<object, CommanderFleetsConfig>();

export function sanitizeCommanderFleetsConfig(
  raw?: Partial<CommanderFleetsConfig> | null
): CommanderFleetsConfig {
  const def = DEFAULT_COMMANDER_FLEETS_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneCommanderFleetsConfig(def);
  }
  const cached = getCachedConfig(commanderFleetsConfigCache, raw);
  if (cached) return cached;
  const rawElite =
    raw.elite && typeof raw.elite === 'object'
      ? (raw.elite as unknown as Record<string, unknown>)
      : {};
  const joinDaysMin = clampInt(raw.joinDaysMin, def.joinDaysMin, 1, FLEETS_MAX_NUM);
  const joinDaysMax = Math.max(
    joinDaysMin,
    clampInt(raw.joinDaysMax, def.joinDaysMax, 1, FLEETS_MAX_NUM)
  );
  // Saves keep the whole config, so the first default pool (3.000 + 1.000 per MK) is raised here
  const oldPool = raw.poolBase === 3000 && raw.poolPerMk === 1000;
  return setCachedConfig(commanderFleetsConfigCache, raw, {
    switchOn: raw.switchOn !== undefined ? Boolean(raw.switchOn) : def.switchOn,
    startFleets: clampInt(raw.startFleets, def.startFleets, 0, FLEETS_MAX_NUM),
    startGearPerFleet: clampInt(
      raw.startGearPerFleet,
      def.startGearPerFleet,
      0,
      FLEETS_MAX_NUM
    ),
    maxBase: clampInt(raw.maxBase, def.maxBase, 0, FLEETS_MAX_NUM),
    maxPerMk: clampInt(raw.maxPerMk, def.maxPerMk, 0, FLEETS_MAX_NUM),
    maxPer5Levels: clampInt(
      raw.maxPer5Levels,
      def.maxPer5Levels,
      0,
      FLEETS_MAX_NUM
    ),
    poolBase: oldPool
      ? def.poolBase
      : clampInt(raw.poolBase, def.poolBase, 0, FLEETS_MAX_NUM),
    poolPerMk: oldPool
      ? def.poolPerMk
      : clampInt(raw.poolPerMk, def.poolPerMk, 0, FLEETS_MAX_NUM),
    defaultMaxGear: clampInt(
      raw.defaultMaxGear,
      def.defaultMaxGear,
      0,
      FLEETS_MAX_NUM
    ),
    elite: {
      hpPct: clampPct(rawElite.hpPct, def.elite.hpPct),
      atkPct: clampPct(rawElite.atkPct, def.elite.atkPct),
      defPct: clampPct(rawElite.defPct, def.elite.defPct),
    },
    upkeepPerGearMonth: clampInt(
      raw.upkeepPerGearMonth,
      def.upkeepPerGearMonth,
      0,
      FLEETS_MAX_NUM
    ),
    upkeepNationPct: clampPct(raw.upkeepNationPct, def.upkeepNationPct),
    nationMonthlyCapCr: clampInt(
      raw.nationMonthlyCapCr,
      def.nationMonthlyCapCr,
      0,
      FLEETS_MAX_NUM
    ),
    councilProposalDays: clampInt(
      raw.councilProposalDays,
      def.councilProposalDays,
      1,
      FLEETS_MAX_NUM
    ),
    councilProposalFactorPct: clampPct(
      raw.councilProposalFactorPct,
      def.councilProposalFactorPct
    ),
    escortMin: clampInt(raw.escortMin, def.escortMin, 0, FLEETS_MAX_NUM),
    joinDaysMin,
    joinDaysMax,
    escortSharePct: sanitizeCommanderEscortShareConfig(raw.escortSharePct),
    baseKeepHomePct: clampPct(raw.baseKeepHomePct, def.baseKeepHomePct),
    helpMode: sanitizeCommanderBaseHelpMode(
      raw.helpMode,
      def.helpMode ?? 'ask'
    ),
    helpDeadlineDays: clampInt(
      raw.helpDeadlineDays,
      def.helpDeadlineDays ?? 3,
      1,
      FLEETS_MAX_NUM
    ),
    helpRetryDays: clampInt(
      raw.helpRetryDays,
      def.helpRetryDays ?? 30,
      0,
      FLEETS_MAX_NUM
    ),
    orderPriority: sanitizeCommanderOrderPriorityConfig(raw.orderPriority),
    openRoad: sanitizeCommanderOpenRoadConfig(raw.openRoad),
    selfFight: sanitizeCommanderSelfFightConfig(raw.selfFight),
  });
}

/**
 * CMDR-SELF-1 ITEM 3: Returns ready GEAR of `fleetId` currently locked inside
 * unfinished self-fight auto runs (`run.selfFleetId === fleetId`).
 */
export function getFleetSelfRunReservedGear(
  pilot: PilotAccount,
  fleetId: string
): number {
  const runs = pilot.autoRuns;
  if (!Array.isArray(runs) || runs.length === 0 || !fleetId) return 0;
  let total = 0;
  for (const run of runs) {
    if (run.selfFleetId !== fleetId) continue;
    if (run.faction !== 'allied') continue;
    if (run.round >= run.rounds) continue;
    for (const fg of run.fleetGroups ?? []) {
      if (fg.fleetId === fleetId) {
        total += Math.max(0, Math.floor(fg.count));
      }
    }
  }
  return total;
}

/**
 * CMDR-1c ITEM 1: Returns ally commander escort fleets with `status === 'escort'`
 * and `ready > 0`, ordered by `pilot.cmdrEscortOrder` (then list order).
 */
export function getEscortFleetsForBattle(
  pilot: PilotAccount,
  rawFleetsCfg?: Partial<FleetsConfig> | null,
  opts?: { includeSelfRuns?: boolean }
): Fleet[] {
  const fleetsCfg = sanitizeFleetsConfig(rawFleetsCfg);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  if (!fleetsCfg.switchOn || !cmdrCfg.switchOn) return [];
  const allyList = pilot.fleets?.ally ?? [];
  const includeSelf = opts?.includeSelfRuns === true;
  const eligible = allyList.filter((f) => {
    if (!isCommanderFleet(f) || f.status !== 'escort') return false;
    const ready = Math.max(0, Math.floor(f.pool.ready));
    if (ready > 0) return true;
    return includeSelf && getFleetSelfRunReservedGear(pilot, f.id) > 0;
  });
  if (eligible.length <= 1) return eligible;
  const order = Array.isArray(pilot.cmdrEscortOrder) ? pilot.cmdrEscortOrder : [];
  if (order.length === 0) return eligible;
  const rankById = new Map<string, number>();
  for (let i = 0; i < order.length; i++) {
    if (!rankById.has(order[i])) {
      rankById.set(order[i], i);
    }
  }
  return [...eligible].sort((a, b) => {
    const ra = rankById.get(a.id);
    const rb = rankById.get(b.id);
    if (ra !== undefined && rb !== undefined) return ra - rb;
    if (ra !== undefined) return -1;
    if (rb !== undefined) return 1;
    return 0;
  });
}

/**
 * CMDR-1c ITEM 2b: Resolves the effective escort share (%) for a battle kind,
 * preferring per-save `pilot.cmdrEscortShare` over config `fleets.commander.escortSharePct`.
 */
export function resolveCommanderEscortSharePct(
  pilot: PilotAccount,
  key: CommanderEscortShareKey,
  rawFleetsCfg?: Partial<FleetsConfig> | null
): number {
  const cmdrCfg = sanitizeCommanderFleetsConfig(
    sanitizeFleetsConfig(rawFleetsCfg).commander
  );
  const pilotVal = pilot.cmdrEscortShare?.[key];
  if (typeof pilotVal === 'number' && Number.isFinite(pilotVal)) {
    return clampPct(pilotVal, cmdrCfg.escortSharePct[key]);
  }
  return cmdrCfg.escortSharePct[key];
}

export function cloneFleetSupportConfig(
  cfg: FleetSupportConfig = DEFAULT_FLEET_SUPPORT_CONFIG
): FleetSupportConfig {
  return {
    powerPerGear: cfg.powerPerGear,
    commanderPowerPerGear: cfg.commanderPowerPerGear,
    lossWinPct: cfg.lossWinPct,
    lossLosePct: cfg.lossLosePct,
    helpMaxGear: cfg.helpMaxGear ?? null,
  };
}

export function sanitizeFleetSupportConfig(
  raw?: Partial<FleetSupportConfig> | null
): FleetSupportConfig {
  const def = DEFAULT_FLEET_SUPPORT_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneFleetSupportConfig(def);
  }
  const helpMaxGear =
    raw.helpMaxGear === null || raw.helpMaxGear === undefined
      ? null
      : typeof raw.helpMaxGear === 'number' &&
          Number.isFinite(raw.helpMaxGear) &&
          raw.helpMaxGear >= 0
        ? Math.min(FLEETS_MAX_NUM, Math.floor(raw.helpMaxGear))
        : null;
  return {
    powerPerGear: clampInt(raw.powerPerGear, def.powerPerGear, 0, FLEETS_MAX_NUM),
    commanderPowerPerGear: clampInt(
      raw.commanderPowerPerGear,
      def.commanderPowerPerGear,
      0,
      FLEETS_MAX_NUM
    ),
    lossWinPct: clampPct(raw.lossWinPct, def.lossWinPct),
    lossLosePct: clampPct(raw.lossLosePct, def.lossLosePct),
    helpMaxGear,
  };
}

export function cloneFleetRanksConfig(
  cfg: FleetRanksConfig = DEFAULT_FLEET_RANKS_CONFIG
): FleetRanksConfig {
  return {
    vicePer: cfg.vicePer,
    officerPer: cfg.officerPer,
    captainPct: cfg.captainPct,
    vicePct: cfg.vicePct,
    officerPct: cfg.officerPct,
  };
}

export function sanitizeFleetRanksConfig(
  raw?: Partial<FleetRanksConfig> | null
): FleetRanksConfig {
  const def = DEFAULT_FLEET_RANKS_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneFleetRanksConfig(def);
  }
  return {
    vicePer: clampInt(raw.vicePer, def.vicePer, 1, FLEETS_MAX_NUM),
    officerPer: clampInt(raw.officerPer, def.officerPer, 1, FLEETS_MAX_NUM),
    captainPct: clampInt(raw.captainPct, def.captainPct, 0, 500),
    vicePct: clampInt(raw.vicePct, def.vicePct, 0, 500),
    officerPct: clampInt(raw.officerPct, def.officerPct, 0, 500),
  };
}

export function cloneFleetsConfig(
  cfg: FleetsConfig = DEFAULT_FLEETS_CONFIG
): FleetsConfig {
  return {
    switchOn: cfg.switchOn,
    autoCommandOn: cfg.autoCommandOn,
    guardFleets: cfg.guardFleets,
    fleetLogSize: cfg.fleetLogSize,
    startFleets: cfg.startFleets,
    startGearPerFleet: cfg.startGearPerFleet,
    capitalPoolBase: cfg.capitalPoolBase,
    capitalPoolPerMk: cfg.capitalPoolPerMk,
    capitalAllocBase: cfg.capitalAllocBase ?? DEFAULT_CAPITAL_ALLOC_BASE,
    capitalAllocPerMk: cfg.capitalAllocPerMk ?? DEFAULT_CAPITAL_ALLOC_PER_MK,
    travelDaysPerHop: cfg.travelDaysPerHop,
    flagshipChangeDays: cfg.flagshipChangeDays,
    namePoolVss: [...cfg.namePoolVss],
    namePoolEnemy: [...cfg.namePoolEnemy],
    flagships: cfg.flagships.map((f) => ({ ...f })),
    hire: cloneFleetHireConfig(cfg.hire ?? DEFAULT_FLEET_HIRE_CONFIG),
    commander: cloneCommanderFleetsConfig(
      cfg.commander ?? DEFAULT_COMMANDER_FLEETS_CONFIG
    ),
    speedMult: cloneFleetSpeedMultConfig(
      cfg.speedMult ?? DEFAULT_FLEET_SPEED_MULT
    ),
    support: cloneFleetSupportConfig(
      cfg.support ?? DEFAULT_FLEET_SUPPORT_CONFIG
    ),
    ranks: cloneFleetRanksConfig(cfg.ranks ?? DEFAULT_FLEET_RANKS_CONFIG),
  };
}

const fleetsConfigCache = new WeakMap<object, FleetsConfig>();

export function sanitizeFleetsConfig(
  raw?: Partial<FleetsConfig> | null
): FleetsConfig {
  const def = DEFAULT_FLEETS_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneFleetsConfig(def);
  }
  const cached = getCachedConfig(fleetsConfigCache, raw);
  if (cached) return cached;

  const sanitizeNamePool = (arr: unknown, fallback: readonly string[]): string[] => {
    if (!Array.isArray(arr)) return [...fallback];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of arr) {
      if (typeof item !== 'string') continue;
      const clean = item.trim();
      if (!clean || seen.has(clean.toLowerCase())) continue;
      seen.add(clean.toLowerCase());
      out.push(clean);
    }
    return out.length > 0 ? out : [...fallback];
  };

  let flagships: FleetFlagshipConfig[];
  if (Array.isArray(raw.flagships) && raw.flagships.length > 0) {
    const seen = new Set<string>();
    flagships = [];
    for (const row of raw.flagships) {
      if (!row || typeof row !== 'object') continue;
      const id = typeof row.id === 'string' ? row.id.trim() : '';
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const base = DEFAULT_FLEET_FLAGSHIPS.find((d) => d.id === id);
      flagships.push({
        id,
        nameVi:
          typeof row.nameVi === 'string' && row.nameVi.trim().length > 0
            ? row.nameVi.trim()
            : base?.nameVi ?? id,
        ...(typeof row.nameEn === 'string' && row.nameEn.trim().length > 0
          ? { nameEn: row.nameEn.trim() }
          : base?.nameEn
          ? { nameEn: base.nameEn }
          : {}),
        gearCap: clampInt(row.gearCap, base?.gearCap ?? 20, 1),
        hpPct: clampSignedNum(row.hpPct, base?.hpPct ?? 0, -90, 999),
        defPct: clampSignedNum(row.defPct, base?.defPct ?? 0, -90, 999),
        repairSpeedPct: clampSignedNum(
          row.repairSpeedPct,
          base?.repairSpeedPct ?? 0,
          -90,
          100
        ),
        extraDaysPerHop: clampInt(row.extraDaysPerHop, base?.extraDaysPerHop ?? 0, 0),
      });
    }
    if (flagships.length === 0) {
      flagships = DEFAULT_FLEET_FLAGSHIPS.map((f) => ({ ...f }));
    }
  } else {
    flagships = DEFAULT_FLEET_FLAGSHIPS.map((f) => ({ ...f }));
  }

  return setCachedConfig(fleetsConfigCache, raw, {
    switchOn: raw.switchOn !== undefined ? Boolean(raw.switchOn) : def.switchOn,
    autoCommandOn:
      raw.autoCommandOn !== undefined
        ? Boolean(raw.autoCommandOn)
        : def.autoCommandOn,
    guardFleets: clampInt(raw.guardFleets, def.guardFleets, 0),
    fleetLogSize: clampInt(raw.fleetLogSize, def.fleetLogSize, 0),
    startFleets: clampInt(raw.startFleets, def.startFleets, 0),
    startGearPerFleet: clampInt(raw.startGearPerFleet, def.startGearPerFleet, 0),
    capitalPoolBase: clampInt(raw.capitalPoolBase, def.capitalPoolBase, 0),
    capitalPoolPerMk: clampInt(raw.capitalPoolPerMk, def.capitalPoolPerMk, 0),
    capitalAllocBase: clampInt(
      raw.capitalAllocBase,
      DEFAULT_CAPITAL_ALLOC_BASE,
      0,
      Number.MAX_SAFE_INTEGER
    ),
    capitalAllocPerMk: clampInt(
      raw.capitalAllocPerMk,
      DEFAULT_CAPITAL_ALLOC_PER_MK,
      0,
      Number.MAX_SAFE_INTEGER
    ),
    travelDaysPerHop: clampInt(raw.travelDaysPerHop, def.travelDaysPerHop, 0),
    flagshipChangeDays: clampInt(raw.flagshipChangeDays, def.flagshipChangeDays, 0),
    namePoolVss: sanitizeNamePool(raw.namePoolVss, def.namePoolVss),
    namePoolEnemy: sanitizeNamePool(raw.namePoolEnemy, def.namePoolEnemy),
    flagships,
    hire: sanitizeFleetHireConfig(raw.hire),
    commander: sanitizeCommanderFleetsConfig(raw.commander),
    speedMult: sanitizeFleetSpeedMultConfig(raw.speedMult),
    support: sanitizeFleetSupportConfig(raw.support),
    ranks: sanitizeFleetRanksConfig(raw.ranks),
  });
}

/**
 * Shared regular GEAR price rule across all regular forces (FLEET-HIRE-1):
 * price = garrison.recruitCost (default 1,500) * fleets.hire.forceMult[force]
 * (base = 1,500, national = 3,000, commander = 4,500).
 */
export function getRegularGearPrice(
  force: RegularForceKind,
  cfg?:
    | Partial<AdminConfig>
    | {
        fleets?: Partial<FleetsConfig> | null;
        baseLife?: Partial<BaseLifeConfig> | null;
      }
    | null
): number {
  const baseLifeCfg = sanitizeBaseLifeConfig(cfg?.baseLife);
  const fleetsCfg = sanitizeFleetsConfig(cfg?.fleets);
  const hireCfg = sanitizeFleetHireConfig(fleetsCfg.hire);
  const basePrice = Math.max(0, baseLifeCfg.garrison.recruitCost);
  const mult = hireCfg.forceMult[force] ?? 1;
  return Math.max(0, Math.round(basePrice * mult));
}

export function getFleetRoleLabel(role: FleetRole, lang: Language = 'vi'): string {
  return lang === 'en' ? ROLE_LABEL_EN[role] : ROLE_LABEL_VI[role];
}

export function getFleetSectorDisplayName(
  sectorId: string,
  _lang: Language = 'vi'
): string {
  const node = getMapNodeById(sectorId);
  if (!node) return sectorId;
  return node.name;
}

export const FLEET_BATTLE_LOG_MAX_SIZE = 500;

export const VALID_FLEET_BATTLE_TYPES: ReadonlySet<FleetBattleType> = new Set([
  'defend',
  'attack',
  'patrol',
  'pirate',
  'escort',
  'open_road',
  'other',
]);

export function sanitizeFleetBattleType(raw: unknown): FleetBattleType {
  return typeof raw === 'string' &&
    VALID_FLEET_BATTLE_TYPES.has(raw as FleetBattleType)
    ? (raw as FleetBattleType)
    : 'other';
}

export function isFleetBattleOutcomeEntry(
  entry: FleetLogEntry | null | undefined
): boolean {
  if (!entry || entry.kind !== 'battle') return false;
  if (entry.battle) return true;
  if (entry.faction !== 'ally') return false;
  const phase = entry.params?.logPhase;
  if (phase === 'support' || phase === 'losses') return false;
  return true;
}

export function trimFleetLog(
  entries: readonly FleetLogEntry[],
  otherMaxSize: number = DEFAULT_FLEETS_CONFIG.fleetLogSize,
  battleMaxSize: number = FLEET_BATTLE_LOG_MAX_SIZE
): FleetLogEntry[] {
  const safeOtherCap = Math.max(0, Math.floor(otherMaxSize));
  const safeBattleCap = Math.max(0, Math.floor(battleMaxSize));
  const battleIndices: number[] = [];
  const otherIndices: number[] = [];
  for (let i = 0; i < entries.length; i++) {
    if (isFleetBattleOutcomeEntry(entries[i])) {
      battleIndices.push(i);
    } else {
      otherIndices.push(i);
    }
  }
  const keep = new Set<number>();
  if (safeBattleCap > 0) {
    const start = Math.max(0, battleIndices.length - safeBattleCap);
    for (let i = start; i < battleIndices.length; i++) {
      keep.add(battleIndices[i]);
    }
  }
  if (safeOtherCap > 0) {
    const start = Math.max(0, otherIndices.length - safeOtherCap);
    for (let i = start; i < otherIndices.length; i++) {
      keep.add(otherIndices[i]);
    }
  }
  if (keep.size === entries.length) return [...entries];
  if (keep.size === 0) return [];
  const kept: FleetLogEntry[] = [];
  for (let i = 0; i < entries.length; i++) {
    if (keep.has(i)) kept.push(entries[i]);
  }
  return kept;
}

export function resolveFleetTaskForceMeta(
  pilot: PilotAccount | null | undefined,
  fleetId: string
): { taskForceId?: string; taskForceName?: string } {
  if (!pilot || !fleetId) return {};
  const list = pilot.taskForces ?? [];
  if (list.length === 0) return {};
  const direct = list.find((tf) => tf.memberFleetIds.includes(fleetId));
  if (direct && direct.name.trim().length > 0) {
    return { taskForceId: direct.id, taskForceName: direct.name.trim() };
  }
  const fleet = pilot.fleets?.ally.find((f) => f.id === fleetId);
  const parentId = fleet?.detachedFrom?.fleetId;
  if (parentId) {
    const viaParent = list.find((tf) => tf.memberFleetIds.includes(parentId));
    if (viaParent && viaParent.name.trim().length > 0) {
      return { taskForceId: viaParent.id, taskForceName: viaParent.name.trim() };
    }
  }
  return {};
}

function distributeIntegerByWeights(
  total: number,
  weights: readonly number[]
): number[] {
  const n = weights.length;
  if (n === 0) return [];
  const safeTotal = Math.max(0, Math.round(Number.isFinite(total) ? total : 0));
  if (n === 1) return [safeTotal];
  if (safeTotal === 0) return new Array(n).fill(0);

  const safeWeights = weights.map((w) =>
    Number.isFinite(w) && w > 0 ? w : 1
  );
  const weightSum = safeWeights.reduce((acc, w) => acc + w, 0);
  const exact = safeWeights.map((w) => (safeTotal * w) / weightSum);
  const floors = exact.map((v) => Math.floor(v));
  let remainder = safeTotal - floors.reduce((acc, v) => acc + v, 0);

  if (remainder > 0) {
    const order = exact
      .map((v, idx) => ({ idx, frac: v - floors[idx] }))
      .sort((a, b) => b.frac - a.frac || a.idx - b.idx);
    for (let i = 0; i < remainder && i < order.length; i++) {
      floors[order[i].idx] += 1;
    }
  }
  return floors;
}

export function splitCommanderRewardsByWeight<
  T extends { fleetId: string; weight: number },
>(
  items: readonly T[],
  totals: { cr: number; wp: number; exp: number }
): Array<T & { cr: number; wp: number; exp: number }> {
  if (items.length === 0) return [];
  const weights = items.map((it) => Math.max(1, it.weight));
  const crs = distributeIntegerByWeights(totals.cr, weights);
  const wps = distributeIntegerByWeights(totals.wp, weights);
  const exps = distributeIntegerByWeights(totals.exp, weights);
  return items.map((it, idx) => ({
    ...it,
    cr: crs[idx] ?? 0,
    wp: wps[idx] ?? 0,
    exp: exps[idx] ?? 0,
  }));
}

function sanitizeFleetBattleRecord(
  raw: unknown,
  fallbackDay: number,
  fallbackFleetId: string
): FleetBattleRecord | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const fleetId =
    typeof obj.fleetId === 'string' && obj.fleetId.trim().length > 0
      ? obj.fleetId.trim()
      : fallbackFleetId;
  if (!fleetId) return undefined;
  const fleetName =
    typeof obj.fleetName === 'string' && obj.fleetName.trim().length > 0
      ? obj.fleetName.trim()
      : fleetId;
  const day =
    typeof obj.day === 'number' && Number.isFinite(obj.day)
      ? Math.max(0, Math.floor(obj.day))
      : fallbackDay;
  const baseId = typeof obj.baseId === 'string' ? obj.baseId.trim() : '';
  const battleType = sanitizeFleetBattleType(obj.battleType);
  const won = Boolean(obj.won);
  const cr =
    typeof obj.cr === 'number' && Number.isFinite(obj.cr)
      ? Math.max(0, Math.round(obj.cr))
      : 0;
  const wp =
    typeof obj.wp === 'number' && Number.isFinite(obj.wp)
      ? Math.max(0, Math.round(obj.wp))
      : 0;
  const exp =
    typeof obj.exp === 'number' && Number.isFinite(obj.exp)
      ? Math.max(0, Math.round(obj.exp))
      : 0;
  const taskForceId =
    typeof obj.taskForceId === 'string' && obj.taskForceId.trim().length > 0
      ? obj.taskForceId.trim()
      : undefined;
  const taskForceName =
    typeof obj.taskForceName === 'string' && obj.taskForceName.trim().length > 0
      ? obj.taskForceName.trim()
      : undefined;
  return {
    day,
    fleetId,
    fleetName,
    ...(taskForceId ? { taskForceId } : {}),
    ...(taskForceName ? { taskForceName } : {}),
    baseId,
    battleType,
    won,
    cr,
    wp,
    exp,
  };
}

export function appendFleetLog(
  existing: readonly FleetLogEntry[] | undefined,
  additions: readonly FleetLogEntry[],
  maxSize: number = DEFAULT_FLEETS_CONFIG.fleetLogSize
): FleetLogEntry[] {
  const combined = [...(existing ?? []), ...additions];
  return trimFleetLog(combined, maxSize, FLEET_BATTLE_LOG_MAX_SIZE);
}

export function sanitizePilotFleetLog(
  raw: unknown,
  maxSize: number = DEFAULT_FLEETS_CONFIG.fleetLogSize
): FleetLogEntry[] | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (!Array.isArray(raw)) return [];
  const clean: FleetLogEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const faction: FleetFaction | null =
      obj.faction === 'ally' || obj.faction === 'enemy' ? obj.faction : null;
    const kind =
      typeof obj.kind === 'string' && VALID_LOG_KINDS.has(obj.kind as FleetLogKind)
        ? (obj.kind as FleetLogKind)
        : null;
    const fleetId = typeof obj.fleetId === 'string' ? obj.fleetId.trim() : '';
    if (!faction || !kind || !fleetId) continue;
    const day =
      typeof obj.day === 'number' && Number.isFinite(obj.day)
        ? Math.max(0, Math.floor(obj.day))
        : 0;
    const params: Record<string, string | number | boolean> = {};
    if (obj.params && typeof obj.params === 'object' && !Array.isArray(obj.params)) {
      for (const [k, v] of Object.entries(obj.params as Record<string, unknown>)) {
        if (
          typeof v === 'string' ||
          (typeof v === 'number' && Number.isFinite(v)) ||
          typeof v === 'boolean'
        ) {
          params[k] = v;
        }
      }
    }
    const battle = sanitizeFleetBattleRecord(obj.battle, day, fleetId);
    clean.push({
      day,
      faction,
      fleetId,
      kind,
      params,
      ...(typeof obj.textVi === 'string' && obj.textVi.length > 0
        ? { textVi: obj.textVi }
        : {}),
      ...(typeof obj.textEn === 'string' && obj.textEn.length > 0
        ? { textEn: obj.textEn }
        : {}),
      ...(battle ? { battle } : {}),
    });
  }
  return trimFleetLog(clean, maxSize, FLEET_BATTLE_LOG_MAX_SIZE);
}

export function getFlagshipConfig(
  flagshipId: string | null | undefined,
  cfg?: Partial<FleetsConfig> | null
): FleetFlagshipConfig {
  const safe = sanitizeFleetsConfig(cfg);
  return (
    safe.flagships.find((f) => f.id === flagshipId) ??
    safe.flagships[0] ??
    DEFAULT_FLEET_FLAGSHIPS[0]
  );
}

export function isCommanderFleet(
  fleet: Pick<Fleet, 'kind' | 'faction'> | null | undefined
): boolean {
  return Boolean(fleet && fleet.faction === 'ally' && fleet.kind === 'commander');
}

export function getNationalFleets(list: readonly Fleet[] | undefined): Fleet[] {
  if (!Array.isArray(list)) return [];
  return list.filter((f) => !isCommanderFleet(f));
}

export function getCommanderFleets(list: readonly Fleet[] | undefined): Fleet[] {
  if (!Array.isArray(list)) return [];
  return list.filter((f) => isCommanderFleet(f));
}

/**
 * CMDR-1a / CMDR-1f effective GEAR cap for a fleet:
 * - maxGear defined -> max(0, maxGear + (flagship.gearCap - firstFlagship.gearCap))
 * - maxGear undefined -> max(100, current GEAR) + (flagship.gearCap - firstFlagship.gearCap)
 *   (e.g. cruiser 100, carrier +10 = 110).
 */
export function getFleetGearCap(
  fleet: Pick<Fleet, 'flagship' | 'maxGear'> & { pool?: Fleet['pool'] },
  rawCfg?: Partial<FleetsConfig> | null
): number {
  const safe = sanitizeFleetsConfig(rawCfg);
  const fs = getFlagshipConfig(fleet.flagship, safe);
  const firstCap =
    safe.flagships[0]?.gearCap ?? DEFAULT_FLEET_FLAGSHIPS[0].gearCap;
  const baseMaxGear =
    fleet.maxGear !== undefined
      ? Math.floor(fleet.maxGear)
      : Math.max(100, fleet.pool ? fleetTotalGear({ pool: fleet.pool }) : 100);
  return Math.max(0, baseMaxGear + (fs.gearCap - firstCap));
}

export interface NationalGearSummary {
  /** In no fleet yet, kept at the capital. */
  reserve: number;
  /** Ready in a national fleet that is neither moving nor fighting. */
  free: number;
  moving: number;
  fighting: number;
  repairing: number;
  /** reserve + free: what the nation can hand out right now. */
  available: number;
  total: number;
}

/** GEAR the nation itself has. VSS Commander fleets belong to the commander and are left out. */
export function getNationalGearSummary(
  pilot: Pick<PilotAccount, 'fleets'> | null | undefined
): NationalGearSummary {
  const reserve = Math.max(0, Math.floor(pilot?.fleets?.reserve?.ally ?? 0));
  let free = 0;
  let moving = 0;
  let fighting = 0;
  let repairing = 0;
  for (const fleet of pilot?.fleets?.ally ?? []) {
    if (isCommanderFleet(fleet)) continue;
    const ready = Math.max(0, Math.floor(fleet.pool.ready));
    repairing += fleet.pool.damagedUntil.length;
    if (fleet.status === 'in_battle') fighting += ready;
    else if (fleet.status === 'moving' || fleet.status === 'joining') moving += ready;
    else free += ready;
  }
  const available = reserve + free;
  return {
    reserve,
    free,
    moving,
    fighting,
    repairing,
    available,
    total: available + moving + fighting + repairing,
  };
}

export function getFleetShortName(name: string): string {
  const clean = name.trim();
  const stripped = clean.replace(/^(VSS|Void|CMDR)-/i, '').trim();
  return stripped.length > 0 ? stripped : clean;
}

export function formatFleetNamePrefix(faction: FleetFaction): string {
  return faction === 'ally' ? 'VSS-' : 'Void-';
}

export function fleetTotalGear(fleet: Pick<Fleet, 'pool'>): number {
  return (
    Math.max(0, Math.floor(fleet.pool.ready)) +
    (Array.isArray(fleet.pool.damagedUntil) ? fleet.pool.damagedUntil.length : 0)
  );
}

// ---------------------------------------------------------------------------
// CMDR-1f ITEM 2 — Fleet command rank seats & reserve reconciliation
// ---------------------------------------------------------------------------

export interface FleetCommandSeatInfo {
  currentGear: number;
  viceSeats: number;
  officerSeats: number;
  seatedCaptain: number;
  seatedVices: number;
  seatedOfficers: number;
  seatedLeaders: number;
  /** Display-only "Lính" = max(0, currentGear - seatedLeaders). */
  soldiers: number;
}

export function getFleetCommandSeatCounts(
  currentGear: number,
  rawRanks?: Partial<FleetRanksConfig> | null
): { viceSeats: number; officerSeats: number } {
  const ranks = sanitizeFleetRanksConfig(rawRanks);
  const safeCurrent = Math.max(0, Math.floor(currentGear));
  // Leaders may never outnumber members: totalLeaders <= floor(current / 2).
  // Captain holds 1 seat, so remaining non-captain leader seats = max(0, floor(current / 2) - 1).
  const maxNonCaptain = Math.max(0, Math.floor(safeCurrent / 2) - 1);
  const rawVices = Math.max(1, Math.floor(safeCurrent / ranks.vicePer));
  const viceSeats = Math.min(rawVices, maxNonCaptain);
  const rawOfficers = Math.floor(safeCurrent / ranks.officerPer);
  const officerSeats = Math.min(rawOfficers, Math.max(0, maxNonCaptain - viceSeats));
  return { viceSeats, officerSeats };
}

export function getFleetCommandSeatInfo(
  fleet: Pick<Fleet, 'pool' | 'admiralId' | 'command'>,
  rawRanks?: Partial<FleetRanksConfig> | null
): FleetCommandSeatInfo {
  const currentGear = fleetTotalGear(fleet);
  const { viceSeats, officerSeats } = getFleetCommandSeatCounts(currentGear, rawRanks);
  const seatedCaptain = fleet.admiralId ? 1 : 0;
  const seatedVices = (fleet.command?.vices ?? [])
    .slice(0, viceSeats)
    .filter((id): id is string => typeof id === 'string' && id.length > 0).length;
  const seatedOfficers = (fleet.command?.officers ?? [])
    .slice(0, officerSeats)
    .filter((id): id is string => typeof id === 'string' && id.length > 0).length;
  const seatedLeaders = seatedCaptain + seatedVices + seatedOfficers;
  return {
    currentGear,
    viceSeats,
    officerSeats,
    seatedCaptain,
    seatedVices,
    seatedOfficers,
    seatedLeaders,
    soldiers: Math.max(0, currentGear - seatedLeaders),
  };
}

/**
 * Reconciles `fleet.command` seats against current GEAR count.
 * - If `fleet.command` is undefined, returns the fleet untouched (backwards-compatible).
 * - If seats shrink, extra seated vices/officers move to `command.reserve` (never deleted).
 */
export function reconcileFleetCommandSeats(
  fleet: Fleet,
  rawRanks?: Partial<FleetRanksConfig> | null
): Fleet {
  if (!fleet.command) return fleet;
  const { viceSeats, officerSeats } = getFleetCommandSeatCounts(
    fleetTotalGear(fleet),
    rawRanks
  );
  const prevVices = Array.isArray(fleet.command.vices) ? fleet.command.vices : [];
  const prevOfficers = Array.isArray(fleet.command.officers)
    ? fleet.command.officers
    : [];
  const nextReserve: string[] = [];
  const seenReserve = new Set<string>();
  const pushReserve = (id: string | null | undefined) => {
    if (typeof id !== 'string') return;
    const clean = id.trim();
    if (!clean || seenReserve.has(clean)) return;
    seenReserve.add(clean);
    nextReserve.push(clean);
  };
  for (const r of fleet.command.reserve ?? []) {
    pushReserve(r);
  }

  const nextVices: (string | null)[] = [];
  for (let i = 0; i < viceSeats; i++) {
    nextVices.push(prevVices[i] ?? null);
  }
  for (let i = viceSeats; i < prevVices.length; i++) {
    if (prevVices[i]) pushReserve(prevVices[i]);
  }

  const nextOfficers: (string | null)[] = [];
  for (let i = 0; i < officerSeats; i++) {
    nextOfficers.push(prevOfficers[i] ?? null);
  }
  for (let i = officerSeats; i < prevOfficers.length; i++) {
    if (prevOfficers[i]) pushReserve(prevOfficers[i]);
  }

  const nextCommand: FleetCommandState = {
    vices: nextVices,
    officers: nextOfficers,
    reserve: nextReserve,
    ...(fleet.command.transit && fleet.command.transit.length > 0
      ? { transit: fleet.command.transit.map((t) => ({ ...t })) }
      : {}),
  };
  return {
    ...fleet,
    command: nextCommand,
  };
}

/**
 * Checks whether `admiralId` is currently in transfer transit ("đang điều chuyển") on `fleet`.
 */
export function isFleetLeaderInTransit(
  fleet: Pick<Fleet, 'command'> | null | undefined,
  admiralId: string | null | undefined,
  currentDay?: number
): boolean {
  if (!admiralId || !fleet?.command?.transit || fleet.command.transit.length === 0) {
    return false;
  }
  const entry = fleet.command.transit.find((t) => t.admiralId === admiralId);
  if (!entry) return false;
  if (typeof currentDay === 'number' && Number.isFinite(currentDay)) {
    return Math.floor(currentDay) < entry.arriveDay;
  }
  return true;
}

export type DetachmentDailyTickHook = (
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
) => PilotAccount;

interface DetachmentHookHolder {
  (hook: DetachmentDailyTickHook | null): void;
  _hook?: DetachmentDailyTickHook | null;
}

export function registerDetachmentDailyTickHook(
  hook: DetachmentDailyTickHook | null
): void {
  (registerDetachmentDailyTickHook as DetachmentHookHolder)._hook = hook;
}

function getDetachmentDailyTickHook(): DetachmentDailyTickHook | null {
  return (registerDetachmentDailyTickHook as DetachmentHookHolder)._hook ?? null;
}

/** CMDR-1g ITEM 3/5: Hook registered by `taskForces.ts` so daily fleet ticks step gathering/active/expiry without circular imports. */
export type TaskForceDailyTickHook = (
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
) => PilotAccount;

interface TaskForceHookHolder {
  (hook: TaskForceDailyTickHook | null): void;
  _hook?: TaskForceDailyTickHook | null;
}

export function registerTaskForceDailyTickHook(
  hook: TaskForceDailyTickHook | null
): void {
  (registerTaskForceDailyTickHook as TaskForceHookHolder)._hook = hook;
}

function getTaskForceDailyTickHook(): TaskForceDailyTickHook | null {
  return (registerTaskForceDailyTickHook as TaskForceHookHolder)._hook ?? null;
}

export function getCapitalSectorIdForFaction(
  pilot: Pick<PilotAccount, 'baseStates'> | null | undefined,
  faction: FleetFaction
): string | null {
  const targetBaseFaction: BaseFaction = faction === 'ally' ? 'allied' : 'hostile';
  const nodes = getMapNodes();
  const capitals = nodes.filter((n) => n.baseType === 'capital');
  const heldCapital = capitals.find((c) => {
    const f = pilot?.baseStates?.[c.id]?.faction ?? c.initialFaction;
    return f === targetBaseFaction;
  });
  if (heldCapital) return heldCapital.id;
  const initialCapital = capitals.find((c) => c.initialFaction === targetBaseFaction);
  return initialCapital?.id ?? capitals[0]?.id ?? nodes[0]?.id ?? null;
}

export function getCapitalMkForFaction(
  pilot: Pick<PilotAccount, 'baseStates'> | null | undefined,
  faction: FleetFaction
): number {
  const capitalId = getCapitalSectorIdForFaction(pilot, faction);
  if (!capitalId) return 0;
  return getBaseMk(pilot?.baseStates?.[capitalId]?.life);
}

export function getCapitalLevelForFaction(
  pilot: Pick<PilotAccount, 'baseStates'> | null | undefined,
  faction: FleetFaction
): number {
  const capitalId = getCapitalSectorIdForFaction(pilot, faction);
  if (!capitalId) return 0;
  return getBaseLevel(pilot?.baseStates?.[capitalId]?.life);
}

/**
 * Real reserve GEAR pool granted by the capital (today's rule: capitalPoolBase + capitalPoolPerMk * MK).
 * Start fleets draw from this, the rest stays in reserve, and MK growth grants only the delta.
 */
export function getCapitalPoolCap(
  pilot: Pick<PilotAccount, 'baseStates'> | null | undefined,
  faction: FleetFaction,
  cfg?: Partial<FleetsConfig> | null
): number {
  const safe = sanitizeFleetsConfig(cfg);
  const mk = getCapitalMkForFaction(pilot, faction);
  return Math.max(0, safe.capitalPoolBase + safe.capitalPoolPerMk * mk);
}

/**
 * CAPITAL-1a allocation ceiling: max total GEAR a faction's fleets + reserve may hold.
 * Checked on growth/allocation/transfers, NEVER turned into free reserve GEAR.
 */
export function getCapitalAllocCeiling(
  pilot: Pick<PilotAccount, 'baseStates'> | null | undefined,
  faction: FleetFaction,
  cfg?: Partial<FleetsConfig> | null
): number {
  const safe = sanitizeFleetsConfig(cfg);
  const mk = getCapitalMkForFaction(pilot, faction);
  const base = safe.capitalAllocBase ?? DEFAULT_CAPITAL_ALLOC_BASE;
  const perMk = safe.capitalAllocPerMk ?? DEFAULT_CAPITAL_ALLOC_PER_MK;
  return Math.max(0, base + perMk * mk);
}

export function pickUniqueFleetName(
  faction: FleetFaction,
  usedNames: Set<string>,
  cfg: FleetsConfig,
  rng: () => number,
  preferredRaw?: string,
  prefixOverride?: string
): string {
  const prefix = prefixOverride ?? formatFleetNamePrefix(faction);
  if (preferredRaw && preferredRaw.trim().length > 0) {
    const trimmed = preferredRaw.trim();
    const hasPrefix = prefixOverride
      ? trimmed.toLowerCase().startsWith(prefixOverride.toLowerCase())
      : /^(VSS|Void)-/i.test(trimmed);
    const withPrefix = hasPrefix ? trimmed : `${prefix}${trimmed}`;
    if (!usedNames.has(withPrefix.toLowerCase())) {
      usedNames.add(withPrefix.toLowerCase());
      return withPrefix;
    }
  }
  const pool = faction === 'ally' ? cfg.namePoolVss : cfg.namePoolEnemy;
  const candidates = pool
    .map((n) => `${prefix}${n}`)
    .filter((full) => !usedNames.has(full.toLowerCase()));
  if (candidates.length > 0) {
    const idx = Math.min(
      candidates.length - 1,
      Math.max(0, Math.floor(rng() * candidates.length))
    );
    const chosen = candidates[idx];
    usedNames.add(chosen.toLowerCase());
    return chosen;
  }
  const baseName = pool[0] ?? 'Fleet';
  let suffix = 2;
  while (suffix < 10_000) {
    const candidate = `${prefix}${baseName}-${suffix}`;
    if (!usedNames.has(candidate.toLowerCase())) {
      usedNames.add(candidate.toLowerCase());
      return candidate;
    }
    suffix += 1;
  }
  return `${prefix}${baseName}-${Date.now()}`;
}

function buildStartingCommanderFleets(
  capitalId: string,
  usedNames: Set<string>,
  existingIds: Set<string>,
  cfg: FleetsConfig,
  rng: () => number
): Fleet[] {
  const cmdrCfg = sanitizeCommanderFleetsConfig(cfg.commander);
  if (!cmdrCfg.switchOn || cmdrCfg.startFleets <= 0) return [];
  const defaultFlagship = cfg.flagships[0]?.id ?? 'cruiser';
  const gearPerFleet = Math.max(0, Math.floor(cmdrCfg.startGearPerFleet));
  const defaultMaxGear = Math.max(0, Math.floor(cmdrCfg.defaultMaxGear));
  const out: Fleet[] = [];

  for (let i = 0; i < cmdrCfg.startFleets; i++) {
    let idx = i + 1;
    while (existingIds.has(`fleet_cmdr_${idx}`)) {
      idx += 1;
    }
    const id = `fleet_cmdr_${idx}`;
    existingIds.add(id);
    const name = pickUniqueFleetName('ally', usedNames, cfg, rng, undefined, 'CMDR-');
    out.push({
      id,
      name,
      faction: 'ally',
      kind: 'commander',
      maxGear: defaultMaxGear,
      flagship: defaultFlagship,
      role: 'reserve',
      status: 'capital',
      locationId: capitalId,
      pool: {
        ready: gearPerFleet,
        damagedUntil: [],
        restUntil: [],
      },
      missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
      autoOrders: false,
      admiralId: null,
    });
  }
  return out;
}

export function createInitialPilotFleets(
  pilot: Pick<PilotAccount, 'baseStates'> | null | undefined,
  rawCfg?: Partial<FleetsConfig> | null,
  rng: () => number = Math.random
): PilotFleetsState {
  const cfg = sanitizeFleetsConfig(rawCfg);
  const cmdrCfg = sanitizeCommanderFleetsConfig(cfg.commander);
  const defaultFlagship = cfg.flagships[0]?.id ?? 'cruiser';

  const buildFaction = (
    faction: FleetFaction
  ): {
    fleets: Fleet[];
    reserve: number;
    cap: number;
    capitalId: string;
    usedNames: Set<string>;
    existingIds: Set<string>;
  } => {
    const capitalId = getCapitalSectorIdForFaction(pilot, faction) ?? '';
    const allocCeiling = getCapitalAllocCeiling(pilot, faction, cfg);
    const usedNames = new Set<string>();
    const existingIds = new Set<string>();
    const fleets: Fleet[] = [];
    let remainingCeiling = allocCeiling;
    let totalInFleets = 0;

    for (let i = 0; i < cfg.startFleets; i++) {
      const gearHere = Math.min(
        remainingCeiling,
        Math.max(0, cfg.startGearPerFleet)
      );
      remainingCeiling = Math.max(0, remainingCeiling - gearHere);
      totalInFleets += gearHere;
      const name = pickUniqueFleetName(faction, usedNames, cfg, rng);
      const id = `fleet_${faction}_${i + 1}`;
      existingIds.add(id);
      fleets.push({
        id,
        name,
        faction,
        maxGear: Math.max(100, gearHere),
        flagship: defaultFlagship,
        role: 'reserve',
        status: 'capital',
        locationId: capitalId,
        pool: {
          ready: gearHere,
          damagedUntil: [],
          restUntil: [],
        },
        missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
        autoOrders: true,
        admiralId: null,
      });
    }

    return { fleets, reserve: 0, cap: totalInFleets, capitalId, usedNames, existingIds };
  };

  const allyInit = buildFaction('ally');
  const enemyInit = buildFaction('enemy');

  const cmdrFleets = cmdrCfg.switchOn
    ? buildStartingCommanderFleets(
        allyInit.capitalId,
        allyInit.usedNames,
        allyInit.existingIds,
        cfg,
        rng
      )
    : [];

  return {
    ally: [...allyInit.fleets, ...cmdrFleets],
    enemy: enemyInit.fleets,
    reserve: {
      ally: allyInit.reserve,
      enemy: enemyInit.reserve,
    },
    lastPoolCap: {
      ally: allyInit.cap,
      enemy: enemyInit.cap,
    },
    ...(cmdrCfg.switchOn
      ? { commanderInit: true, lastCmdrUpkeepMonth: 0 }
      : {}),
  };
}

function sanitizeSingleFleet(
  raw: unknown,
  faction: FleetFaction,
  fallbackLocationId: string,
  cfg: FleetsConfig
): Fleet | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const id =
    typeof obj.id === 'string' && obj.id.trim().length > 0
      ? obj.id.trim()
      : `fleet_${faction}_${Math.random().toString(36).slice(2, 8)}`;
  const name =
    typeof obj.name === 'string' && obj.name.trim().length > 0
      ? obj.name.trim()
      : `${formatFleetNamePrefix(faction)}Fleet`;
  const flagship =
    typeof obj.flagship === 'string' &&
    cfg.flagships.some((f) => f.id === obj.flagship)
      ? obj.flagship
      : cfg.flagships[0]?.id ?? 'cruiser';
  const role: FleetRole = VALID_ROLES.has(obj.role as FleetRole)
    ? (obj.role as FleetRole)
    : 'reserve';
  const status: FleetStatus = VALID_STATUSES.has(obj.status as FleetStatus)
    ? (obj.status as FleetStatus)
    : 'capital';
  const locationId =
    status === 'escort'
      ? ''
      : typeof obj.locationId === 'string' && obj.locationId.trim().length > 0
        ? obj.locationId.trim()
        : fallbackLocationId;
  const targetId =
    typeof obj.targetId === 'string' && obj.targetId.trim().length > 0
      ? obj.targetId.trim()
      : undefined;
  const etaDay =
    typeof obj.etaDay === 'number' && Number.isFinite(obj.etaDay)
      ? Math.max(0, Math.floor(obj.etaDay))
      : undefined;
  const rawPct =
    obj.missionPct && typeof obj.missionPct === 'object'
      ? (obj.missionPct as Partial<ForceCommitRow>)
      : undefined;
  const missionPct: ForceCommitRow = {
    defend: clampPct(rawPct?.defend, DEFAULT_FLEET_MISSION_PCT.defend),
    assault: clampPct(rawPct?.assault, DEFAULT_FLEET_MISSION_PCT.assault),
    patrol: clampPct(rawPct?.patrol, DEFAULT_FLEET_MISSION_PCT.patrol),
    pirate: clampPct(rawPct?.pirate, DEFAULT_FLEET_MISSION_PCT.pirate),
  };
  const kind: FleetKind | undefined =
    faction === 'ally' &&
    (obj.kind === 'commander' || obj.kind === 'national')
      ? obj.kind
      : undefined;
  const pool = sanitizeRecoveryPool(obj.pool);
  const currentTotalGear = fleetTotalGear({ pool });
  const rawMaxGear =
    typeof obj.maxGear === 'number' &&
    Number.isFinite(obj.maxGear) &&
    obj.maxGear >= 0
      ? Math.min(FLEETS_MAX_NUM, Math.floor(obj.maxGear))
      : undefined;
  // CMDR-1f ITEM 1: Old & new national fleets get maxGear = max(100, current GEAR).
  const maxGear =
    kind !== 'commander'
      ? rawMaxGear !== undefined
        ? Math.max(rawMaxGear, currentTotalGear)
        : Math.max(100, currentTotalGear)
      : rawMaxGear;
  const helpMaxGear: number | null | undefined =
    obj.helpMaxGear === null
      ? null
      : typeof obj.helpMaxGear === 'number' &&
          Number.isFinite(obj.helpMaxGear) &&
          obj.helpMaxGear >= 0
        ? Math.min(FLEETS_MAX_NUM, Math.floor(obj.helpMaxGear))
        : undefined;
  const autoOrders =
    obj.autoOrders !== undefined
      ? Boolean(obj.autoOrders)
      : kind === 'commander'
        ? false
        : true;
  const admiralId =
    typeof obj.admiralId === 'string' && obj.admiralId.trim().length > 0
      ? obj.admiralId.trim()
      : null;
  const flagshipChangeUntil =
    typeof obj.flagshipChangeUntil === 'number' &&
    Number.isFinite(obj.flagshipChangeUntil)
      ? Math.max(0, Math.floor(obj.flagshipChangeUntil))
      : undefined;
  const pendingFlagship =
    typeof obj.pendingFlagship === 'string' &&
    cfg.flagships.some((f) => f.id === obj.pendingFlagship)
      ? obj.pendingFlagship
      : undefined;
  const preBattleStatus =
    obj.preBattleStatus === 'capital' ||
    obj.preBattleStatus === 'at_base' ||
    obj.preBattleStatus === 'escort'
      ? obj.preBattleStatus
      : undefined;
  const route = sanitizeTravelLegs(obj.route);
  const currentLegIndex =
    route &&
    typeof obj.currentLegIndex === 'number' &&
    Number.isFinite(obj.currentLegIndex)
      ? Math.max(0, Math.min(route.length - 1, Math.floor(obj.currentLegIndex)))
      : undefined;
  const legStartDay =
    typeof obj.legStartDay === 'number' && Number.isFinite(obj.legStartDay)
      ? Math.max(0, Math.floor(obj.legStartDay))
      : undefined;
  const moveStartDay =
    typeof obj.moveStartDay === 'number' && Number.isFinite(obj.moveStartDay)
      ? Math.max(0, Math.floor(obj.moveStartDay))
      : undefined;
  const orderedBy: TravelOrderSource | undefined =
    obj.orderedBy === 'commander' || obj.orderedBy === 'auto'
      ? obj.orderedBy
      : undefined;
  const recallHomeAfterLeg = obj.recallHomeAfterLeg === true ? true : undefined;
  const gearLevelBonus =
    typeof obj.gearLevelBonus === 'number' &&
    Number.isFinite(obj.gearLevelBonus) &&
    obj.gearLevelBonus > 0
      ? Math.floor(obj.gearLevelBonus)
      : undefined;
  const isCmdr = faction === 'ally' && kind === 'commander';
  const currentOrder = isCmdr
    ? sanitizeCommanderFleetOrder(obj.currentOrder)
    : undefined;
  const pendingOrder = isCmdr
    ? sanitizeCommanderQueuedOrder(obj.pendingOrder)
    : undefined;
  const blockedBy =
    isCmdr && typeof obj.blockedBy === 'string' && obj.blockedBy.trim().length > 0
      ? obj.blockedBy.trim()
      : undefined;
  const finalGoal = isCmdr
    ? sanitizeCommanderQueuedOrder(obj.finalGoal)
    : undefined;
  const openRoadOff =
    isCmdr && obj.openRoadOff === true ? true : undefined;
  const lastOpenRoadAttackDay =
    isCmdr &&
    typeof obj.lastOpenRoadAttackDay === 'number' &&
    Number.isFinite(obj.lastOpenRoadAttackDay)
      ? Math.max(0, Math.floor(obj.lastOpenRoadAttackDay))
      : undefined;
  const command = sanitizeFleetCommandState(obj.command);
  const detachedFrom = sanitizeFleetDetachedFrom(obj.detachedFrom);
  const taskForceId =
    isCmdr && typeof obj.taskForceId === 'string' && obj.taskForceId.trim().length > 0
      ? obj.taskForceId.trim()
      : undefined;
  const selfFight = isCmdr
    ? sanitizeFleetSelfFightConfig(obj.selfFight)
    : undefined;
  const smartAuto = isCmdr
    ? sanitizeFleetSmartAutoState(obj.smartAuto)
    : undefined;
  const selfStats = isCmdr
    ? sanitizeFleetSelfFightStats(obj.selfStats)
    : undefined;
  const lastSelfPatrolDay =
    isCmdr &&
    typeof obj.lastSelfPatrolDay === 'number' &&
    Number.isFinite(obj.lastSelfPatrolDay)
      ? Math.max(0, Math.floor(obj.lastSelfPatrolDay))
      : undefined;
  const travelTotalHours =
    typeof obj.travelTotalHours === 'number' &&
    Number.isFinite(obj.travelTotalHours) &&
    obj.travelTotalHours > 0
      ? obj.travelTotalHours
      : undefined;
  const travelSavedHours =
    typeof obj.travelSavedHours === 'number' &&
    Number.isFinite(obj.travelSavedHours) &&
    obj.travelSavedHours >= 0
      ? obj.travelSavedHours
      : undefined;
  const travelStartWorldDay =
    typeof obj.travelStartWorldDay === 'number' &&
    Number.isFinite(obj.travelStartWorldDay) &&
    obj.travelStartWorldDay >= 0
      ? obj.travelStartWorldDay
      : undefined;
  const etaWorldDay =
    typeof obj.etaWorldDay === 'number' &&
    Number.isFinite(obj.etaWorldDay) &&
    obj.etaWorldDay >= 0
      ? obj.etaWorldDay
      : undefined;

  const builtFleet: Fleet = {
    id,
    name,
    faction,
    ...(kind !== undefined ? { kind } : {}),
    ...(maxGear !== undefined ? { maxGear } : {}),
    ...(helpMaxGear !== undefined ? { helpMaxGear } : {}),
    flagship,
    role,
    status,
    locationId,
    ...(gearLevelBonus !== undefined ? { gearLevelBonus } : {}),
    ...(targetId !== undefined ? { targetId } : {}),
    ...(etaDay !== undefined ? { etaDay } : {}),
    ...(route !== undefined ? { route } : {}),
    ...(currentLegIndex !== undefined ? { currentLegIndex } : {}),
    ...(legStartDay !== undefined ? { legStartDay } : {}),
    ...(moveStartDay !== undefined ? { moveStartDay } : {}),
    ...(orderedBy !== undefined ? { orderedBy } : {}),
    ...(recallHomeAfterLeg !== undefined ? { recallHomeAfterLeg } : {}),
    pool,
    missionPct,
    autoOrders,
    admiralId,
    ...(flagshipChangeUntil !== undefined ? { flagshipChangeUntil } : {}),
    ...(pendingFlagship !== undefined ? { pendingFlagship } : {}),
    ...(preBattleStatus !== undefined ? { preBattleStatus } : {}),
    ...(currentOrder !== undefined ? { currentOrder } : {}),
    ...(pendingOrder !== undefined ? { pendingOrder } : {}),
    ...(blockedBy !== undefined ? { blockedBy } : {}),
    ...(finalGoal !== undefined ? { finalGoal } : {}),
    ...(openRoadOff !== undefined ? { openRoadOff } : {}),
    ...(lastOpenRoadAttackDay !== undefined ? { lastOpenRoadAttackDay } : {}),
    ...(command !== undefined ? { command } : {}),
    ...(detachedFrom !== undefined ? { detachedFrom } : {}),
    ...(taskForceId !== undefined ? { taskForceId } : {}),
    ...(selfFight !== undefined ? { selfFight } : {}),
    ...(smartAuto !== undefined ? { smartAuto } : {}),
    ...(selfStats !== undefined ? { selfStats } : {}),
    ...(lastSelfPatrolDay !== undefined ? { lastSelfPatrolDay } : {}),
    ...(travelTotalHours !== undefined ? { travelTotalHours } : {}),
    ...(travelSavedHours !== undefined ? { travelSavedHours } : {}),
    ...(travelStartWorldDay !== undefined ? { travelStartWorldDay } : {}),
    ...(etaWorldDay !== undefined ? { etaWorldDay } : {}),
  };
  return builtFleet.command
    ? reconcileFleetCommandSeats(builtFleet, cfg.ranks)
    : builtFleet;
}

const VALID_SELF_FIGHT_MODES: ReadonlySet<FleetSelfFightMode> = new Set([
  'smart',
  'here',
  'base',
  'commander',
]);

const VALID_SMART_REASON_KEYS: ReadonlySet<FleetSmartReasonKey> = new Set([
  'under_attack',
  'cmdr_help',
  'route_raid',
  'frontier_pressure',
  'route_reduced',
  'frontier_quiet',
  'rest_safe',
  'return_after_rest',
  'attack_adjacent',
  'hold_under_attack',
]);

export function sanitizeFleetSmartAutoState(
  raw: unknown
): FleetSmartAutoState | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const targetSectorId =
    typeof obj.targetSectorId === 'string' && obj.targetSectorId.trim().length > 0
      ? obj.targetSectorId.trim()
      : undefined;
  const reasonKey =
    typeof obj.reasonKey === 'string' &&
    VALID_SMART_REASON_KEYS.has(obj.reasonKey as FleetSmartReasonKey)
      ? (obj.reasonKey as FleetSmartReasonKey)
      : undefined;
  const reasonVi =
    typeof obj.reasonVi === 'string' && obj.reasonVi.trim().length > 0
      ? obj.reasonVi.trim()
      : undefined;
  const reasonEn =
    typeof obj.reasonEn === 'string' && obj.reasonEn.trim().length > 0
      ? obj.reasonEn.trim()
      : undefined;
  const priority =
    typeof obj.priority === 'number' && Number.isFinite(obj.priority)
      ? Math.max(1, Math.min(10, Math.floor(obj.priority)))
      : undefined;
  const resting = obj.resting === true ? true : undefined;
  const returnSectorId =
    typeof obj.returnSectorId === 'string' && obj.returnSectorId.trim().length > 0
      ? obj.returnSectorId.trim()
      : undefined;
  const updatedDay =
    typeof obj.updatedDay === 'number' && Number.isFinite(obj.updatedDay)
      ? Math.max(0, Math.floor(obj.updatedDay))
      : undefined;
  if (
    targetSectorId === undefined &&
    reasonKey === undefined &&
    reasonVi === undefined &&
    reasonEn === undefined &&
    priority === undefined &&
    resting === undefined &&
    returnSectorId === undefined &&
    updatedDay === undefined
  ) {
    return undefined;
  }
  return {
    ...(targetSectorId !== undefined ? { targetSectorId } : {}),
    ...(reasonKey !== undefined ? { reasonKey } : {}),
    ...(reasonVi !== undefined ? { reasonVi } : {}),
    ...(reasonEn !== undefined ? { reasonEn } : {}),
    ...(priority !== undefined ? { priority } : {}),
    ...(resting !== undefined ? { resting } : {}),
    ...(returnSectorId !== undefined ? { returnSectorId } : {}),
    ...(updatedDay !== undefined ? { updatedDay } : {}),
  };
}

export function sanitizeFleetSelfFightConfig(
  raw: unknown
): FleetSelfFightConfig | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const mode: FleetSelfFightMode =
    typeof obj.mode === 'string' &&
    VALID_SELF_FIGHT_MODES.has(obj.mode as FleetSelfFightMode)
      ? (obj.mode as FleetSelfFightMode)
      : 'smart';
  const off = obj.off === true ? true : undefined;
  const sectorId =
    mode === 'base' &&
    typeof obj.sectorId === 'string' &&
    obj.sectorId.trim().length > 0
      ? obj.sectorId.trim()
      : undefined;
  return {
    ...(off ? { off: true } : {}),
    mode,
    ...(sectorId !== undefined ? { sectorId } : {}),
  };
}

export function sanitizeFleetSelfFightStats(
  raw: unknown
): FleetSelfFightStats | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const month =
    typeof obj.month === 'number' && Number.isFinite(obj.month)
      ? Math.max(1, Math.floor(obj.month))
      : null;
  if (month === null) return undefined;
  const cr =
    typeof obj.cr === 'number' && Number.isFinite(obj.cr)
      ? Math.max(0, Math.round(obj.cr))
      : 0;
  const wp =
    typeof obj.wp === 'number' && Number.isFinite(obj.wp)
      ? Math.max(0, Math.round(obj.wp))
      : 0;
  const exp =
    typeof obj.exp === 'number' && Number.isFinite(obj.exp)
      ? Math.max(0, Math.round(obj.exp))
      : 0;
  const battles =
    typeof obj.battles === 'number' && Number.isFinite(obj.battles)
      ? Math.max(0, Math.floor(obj.battles))
      : 0;
  return { month, cr, wp, exp, battles };
}

const VALID_FLEET_RANKS: ReadonlySet<FleetRank> = new Set([
  'captain',
  'vice',
  'officer',
]);

function sanitizeFleetCommandState(raw: unknown): FleetCommandState | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const cleanSeatList = (val: unknown): (string | null)[] => {
    if (!Array.isArray(val)) return [];
    return val.map((item) =>
      typeof item === 'string' && item.trim().length > 0 ? item.trim() : null
    );
  };
  const vices = cleanSeatList(obj.vices);
  const officers = cleanSeatList(obj.officers);
  const reserve: string[] = [];
  const seenReserve = new Set<string>();
  if (Array.isArray(obj.reserve)) {
    for (const item of obj.reserve) {
      if (typeof item !== 'string') continue;
      const clean = item.trim();
      if (!clean || seenReserve.has(clean)) continue;
      seenReserve.add(clean);
      reserve.push(clean);
    }
  }
  let transit: FleetLeaderTransit[] | undefined;
  if (Array.isArray(obj.transit)) {
    const cleanedTransit: FleetLeaderTransit[] = [];
    const seenTransit = new Set<string>();
    for (const item of obj.transit) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const t = item as Record<string, unknown>;
      const admId =
        typeof t.admiralId === 'string' && t.admiralId.trim().length > 0
          ? t.admiralId.trim()
          : '';
      if (!admId || seenTransit.has(admId)) continue;
      if (typeof t.arriveDay !== 'number' || !Number.isFinite(t.arriveDay)) {
        continue;
      }
      seenTransit.add(admId);
      cleanedTransit.push({
        admiralId: admId,
        arriveDay: Math.max(0, Math.floor(t.arriveDay)),
        ...(typeof t.fromSectorId === 'string' && t.fromSectorId.trim().length > 0
          ? { fromSectorId: t.fromSectorId.trim() }
          : {}),
        ...(typeof t.toSectorId === 'string' && t.toSectorId.trim().length > 0
          ? { toSectorId: t.toSectorId.trim() }
          : {}),
      });
    }
    if (cleanedTransit.length > 0) {
      transit = cleanedTransit;
    }
  }
  return {
    vices,
    officers,
    reserve,
    ...(transit ? { transit } : {}),
  };
}

function sanitizeFleetDetachedFrom(raw: unknown): FleetDetachedFrom | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const fleetId =
    typeof obj.fleetId === 'string' && obj.fleetId.trim().length > 0
      ? obj.fleetId.trim()
      : '';
  if (!fleetId) return undefined;
  const returnDay =
    obj.returnDay === null || obj.returnDay === undefined
      ? null
      : typeof obj.returnDay === 'number' && Number.isFinite(obj.returnDay)
        ? Math.max(0, Math.floor(obj.returnDay))
        : null;
  const leaderRank: FleetRank =
    typeof obj.leaderRank === 'string' &&
    VALID_FLEET_RANKS.has(obj.leaderRank as FleetRank)
      ? (obj.leaderRank as FleetRank)
      : 'officer';
  const originSeat =
    typeof obj.originSeat === 'number' &&
    Number.isFinite(obj.originSeat) &&
    obj.originSeat >= 0
      ? Math.floor(obj.originSeat)
      : undefined;
  const returning = obj.returning === true ? true : undefined;
  return {
    fleetId,
    returnDay,
    leaderRank,
    ...(originSeat !== undefined ? { originSeat } : {}),
    ...(returning ? { returning: true } : {}),
  };
}

const VALID_COMMANDER_ORDER_KINDS: ReadonlySet<CommanderOrderKind> = new Set([
  'top',
  'emergencyDefend',
  'openRoad',
  'escort',
  'defend',
  'assault',
  'helpMission',
  'patrol',
  'pirate',
  'wait',
]);

const VALID_COMMANDER_QUEUED_ACTIONS: ReadonlySet<CommanderQueuedOrder['action']> =
  new Set(['move', 'recall', 'joinEscort', 'leaveEscort']);

function sanitizeCommanderFleetOrder(raw: unknown): CommanderFleetOrder | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.kind !== 'string' ||
    !VALID_COMMANDER_ORDER_KINDS.has(obj.kind as CommanderOrderKind)
  ) {
    return undefined;
  }
  const kind = obj.kind as CommanderOrderKind;
  const priority = clampInt(
    obj.priority,
    DEFAULT_COMMANDER_ORDER_PRIORITY[kind],
    1,
    10
  );
  const day = clampInt(obj.day, 0, 0, FLEETS_MAX_NUM);
  return { kind, priority, day };
}

function sanitizeCommanderQueuedOrder(
  raw: unknown
): CommanderQueuedOrder | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.action !== 'string' ||
    !VALID_COMMANDER_QUEUED_ACTIONS.has(
      obj.action as CommanderQueuedOrder['action']
    )
  ) {
    return undefined;
  }
  if (
    typeof obj.kind !== 'string' ||
    !VALID_COMMANDER_ORDER_KINDS.has(obj.kind as CommanderOrderKind)
  ) {
    return undefined;
  }
  const action = obj.action as CommanderQueuedOrder['action'];
  const kind = obj.kind as CommanderOrderKind;
  const priority = clampInt(
    obj.priority,
    DEFAULT_COMMANDER_ORDER_PRIORITY[kind],
    1,
    10
  );
  const day = clampInt(obj.day, 0, 0, FLEETS_MAX_NUM);
  const targetId =
    typeof obj.targetId === 'string' && obj.targetId.trim().length > 0
      ? obj.targetId.trim()
      : undefined;
  const role =
    typeof obj.role === 'string' && VALID_ROLES.has(obj.role as FleetRole)
      ? (obj.role as FleetRole)
      : undefined;
  return {
    action,
    kind,
    priority,
    day,
    ...(targetId !== undefined ? { targetId } : {}),
    ...(role !== undefined ? { role } : {}),
  };
}

export function sanitizePilotFleets(
  raw: unknown,
  pilot?: Pick<PilotAccount, 'baseStates'> | null,
  rawCfg?: Partial<FleetsConfig> | null,
  rng: () => number = Math.random
): PilotFleetsState {
  const cfg = sanitizeFleetsConfig(rawCfg);
  const cmdrCfg = sanitizeCommanderFleetsConfig(cfg.commander);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createInitialPilotFleets(pilot, cfg, rng);
  }
  const obj = raw as Record<string, unknown>;
  const allyCapital = getCapitalSectorIdForFaction(pilot, 'ally') ?? '';
  const enemyCapital = getCapitalSectorIdForFaction(pilot, 'enemy') ?? '';
  const sanitizedAlly = Array.isArray(obj.ally)
    ? obj.ally
        .map((f) => sanitizeSingleFleet(f, 'ally', allyCapital, cfg))
        .filter((f): f is Fleet => f !== null)
    : [];
  const enemyList = Array.isArray(obj.enemy)
    ? obj.enemy
        .map((f) => sanitizeSingleFleet(f, 'enemy', enemyCapital, cfg))
        .filter((f): f is Fleet => f !== null)
    : [];

  let commanderInit =
    obj.commanderInit === true || sanitizedAlly.some((f) => isCommanderFleet(f));
  let allyList = sanitizedAlly;
  if (!commanderInit && cmdrCfg.switchOn) {
    const usedNames = new Set(sanitizedAlly.map((f) => f.name.toLowerCase()));
    const existingIds = new Set(sanitizedAlly.map((f) => f.id));
    const granted = buildStartingCommanderFleets(
      allyCapital,
      usedNames,
      existingIds,
      cfg,
      rng
    );
    allyList = [...sanitizedAlly, ...granted];
    commanderInit = true;
  }

  const rawReserve =
    obj.reserve && typeof obj.reserve === 'object'
      ? (obj.reserve as Record<string, unknown>)
      : {};
  const allyInFleets = getNationalFleets(allyList).reduce(
    (s, f) => s + fleetTotalGear(f),
    0
  );
  const enemyInFleets = enemyList.reduce((s, f) => s + fleetTotalGear(f), 0);
  const allyReserve = clampInt(rawReserve.ally, 0, 0);
  const enemyReserve = clampInt(rawReserve.enemy, 0, 0);

  const rawLastCap =
    obj.lastPoolCap && typeof obj.lastPoolCap === 'object'
      ? (obj.lastPoolCap as Record<string, unknown>)
      : {};
  const lastAllyCap = clampInt(
    rawLastCap.ally,
    allyInFleets + allyReserve,
    0
  );
  const lastEnemyCap = clampInt(
    rawLastCap.enemy,
    enemyInFleets + enemyReserve,
    0
  );

  const rawLastAiHire =
    obj.lastAiHireMonth && typeof obj.lastAiHireMonth === 'object'
      ? (obj.lastAiHireMonth as Record<string, unknown>)
      : null;
  const lastAiHireAlly =
    rawLastAiHire &&
    typeof rawLastAiHire.ally === 'number' &&
    Number.isFinite(rawLastAiHire.ally)
      ? Math.max(0, Math.floor(rawLastAiHire.ally))
      : undefined;
  const lastAiHireEnemy =
    rawLastAiHire &&
    typeof rawLastAiHire.enemy === 'number' &&
    Number.isFinite(rawLastAiHire.enemy)
      ? Math.max(0, Math.floor(rawLastAiHire.enemy))
      : undefined;
  const lastAiHireMonth =
    lastAiHireAlly !== undefined || lastAiHireEnemy !== undefined
      ? {
          ...(lastAiHireAlly !== undefined ? { ally: lastAiHireAlly } : {}),
          ...(lastAiHireEnemy !== undefined ? { enemy: lastAiHireEnemy } : {}),
        }
      : undefined;
  const lastCmdrUpkeepMonth =
    typeof obj.lastCmdrUpkeepMonth === 'number' &&
    Number.isFinite(obj.lastCmdrUpkeepMonth) &&
    obj.lastCmdrUpkeepMonth >= 0
      ? Math.floor(obj.lastCmdrUpkeepMonth)
      : undefined;
  const lastCmdrUpkeep = sanitizeCommanderUpkeepRecord(obj.lastCmdrUpkeep);

  return {
    ally: allyList,
    enemy: enemyList,
    reserve: {
      ally: allyReserve,
      enemy: enemyReserve,
    },
    lastPoolCap: {
      ally: lastAllyCap,
      enemy: lastEnemyCap,
    },
    ...(lastAiHireMonth !== undefined ? { lastAiHireMonth } : {}),
    ...(commanderInit ? { commanderInit: true } : {}),
    ...(lastCmdrUpkeepMonth !== undefined ? { lastCmdrUpkeepMonth } : {}),
    ...(lastCmdrUpkeep !== undefined ? { lastCmdrUpkeep } : {}),
  };
}

/**
 * CMDR-1c2 ITEM 3: Sanitizes optional `pilot.fleets.lastCmdrUpkeep` record on save load.
 */
export function sanitizeCommanderUpkeepRecord(
  raw: unknown
): CommanderUpkeepRecord | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const day =
    typeof obj.day === 'number' && Number.isFinite(obj.day) && obj.day >= 0
      ? Math.floor(obj.day)
      : null;
  const cost =
    typeof obj.cost === 'number' && Number.isFinite(obj.cost) && obj.cost >= 0
      ? Math.round(obj.cost)
      : null;
  if (day === null || cost === null) return undefined;
  const nonNegInt = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0;
  return {
    day,
    cost,
    nationPaid: nonNegInt(obj.nationPaid),
    walletPaid: nonNegInt(obj.walletPaid),
    nationInPlace: nonNegInt(obj.nationInPlace),
    debtAdded: nonNegInt(obj.debtAdded),
    fundShort: Boolean(obj.fundShort),
    capHit: Boolean(obj.capHit),
  };
}

/**
 * Ensures `pilot.fleets` exists.
 * FLEET-HIRE-1: Capital MK growth no longer grants free reserve GEAR;
 * old saves keep whatever reserve and lastPoolCap they already have.
 */
export function syncCapitalFleetPoolForCapGrowth(
  pilot: PilotAccount,
  rawCfg?: Partial<FleetsConfig> | null,
  rng: () => number = Math.random
): PilotAccount {
  if (pilot.fleets) return pilot;
  const cfg = sanitizeFleetsConfig(rawCfg);
  return {
    ...pilot,
    fleets: createInitialPilotFleets(pilot, cfg, rng),
  };
}

// ---------------------------------------------------------------------------
// ITEM 2: Travel Helper & Fleet Actions
// ---------------------------------------------------------------------------

/**
 * Simple BFS hop count from `fromSectorId` to `targetSectorId` through own bases (not captured).
 * Returns `null` if unreachable or if target is not owned by the faction.
 */
export function computeFleetTravelHops(
  pilot: PilotAccount,
  faction: FleetFaction,
  fromSectorId: string,
  targetSectorId: string
): number | null {
  const ownBaseFaction: BaseFaction = faction === 'ally' ? 'allied' : 'hostile';
  if (getSectorFaction(pilot, targetSectorId) !== ownBaseFaction) {
    return null;
  }
  if (fromSectorId === targetSectorId) return 0;

  const visited = new Set<string>([fromSectorId]);
  const queue: Array<{ id: string; dist: number }> = [{ id: fromSectorId, dist: 0 }];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const nb of neighbours(cur.id)) {
      if (visited.has(nb)) continue;
      if (getSectorFaction(pilot, nb) !== ownBaseFaction) continue;
      if (nb === targetSectorId) {
        return cur.dist + 1;
      }
      visited.add(nb);
      queue.push({ id: nb, dist: cur.dist + 1 });
    }
  }
  return null;
}

export function computeFleetTravelDays(
  hops: number,
  flagshipId: string,
  rawCfg?: Partial<FleetsConfig> | null
): number {
  const cfg = sanitizeFleetsConfig(rawCfg);
  const fs = getFlagshipConfig(flagshipId, cfg);
  const safeHops = Math.max(0, Math.floor(hops));
  return safeHops * Math.max(0, cfg.travelDaysPerHop + fs.extraDaysPerHop);
}

export interface FleetActionResult {
  ok: boolean;
  reason?: string;
  pilot: PilotAccount;
  fleet?: Fleet;
  /** CMDR-1e: Base id & display name when an order is queued behind a higher-priority order. */
  queuedBaseId?: string;
  queuedBaseName?: string;
  /** CMDR-1e: Blocking base id when a cut-off commander fleet switches to openRoad. */
  blockedBy?: string;
}

export interface CommanderPickOptions {
  max: number;
  posted: number;
  escort: number;
}

/**
 * CMDR-1d2 / CMDR-1e: Returns how many commander GEAR the chỉ huy may pick for a
 * single base job or manual battle at `sectorId`:
 * - `posted`: commander fleets posted at `sectorId` (`status === 'at_base'`)
 * - `escort`: escort fleets ONLY when `getCommanderPosition(pilot)` is `sectorId`
 */
export function getCommanderPickOptions(
  pilot: PilotAccount,
  sectorId: string,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: { includeSelfRuns?: boolean }
): CommanderPickOptions {
  if (!pilot.fleets || !sectorId) return { max: 0, posted: 0, escort: 0 };
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  if (!fleetsCfg.switchOn) return { max: 0, posted: 0, escort: 0 };
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  if (!cmdrCfg.switchOn) return { max: 0, posted: 0, escort: 0 };
  const includeSelf = opts?.includeSelfRuns !== false;

  let posted = 0;
  for (const f of pilot.fleets.ally) {
    if (!isCommanderFleet(f)) continue;
    if (isFleetWaitingInGatheringTaskForce(pilot, f)) continue;
    if (f.status === 'at_base' && f.locationId === sectorId) {
      posted +=
        Math.max(0, Math.floor(f.pool.ready)) +
        (includeSelf ? getFleetSelfRunReservedGear(pilot, f.id) : 0);
    }
  }

  let escort = 0;
  if (getCommanderPosition(pilot, adminConfig) === sectorId) {
    for (const f of getEscortFleetsForBattle(pilot, fleetsCfg, {
      includeSelfRuns: includeSelf,
    })) {
      if (f.status === 'escort') {
        escort +=
          Math.max(0, Math.floor(f.pool.ready)) +
          (includeSelf ? getFleetSelfRunReservedGear(pilot, f.id) : 0);
      }
    }
  }

  return { max: posted + escort, posted, escort };
}

export function roleToCommanderOrderKind(
  role: FleetRole,
  isCapitalWait = false
): CommanderOrderKind {
  if (isCapitalWait || role === 'reserve') return 'wait';
  if (role === 'defend') return 'defend';
  if (role === 'assault') return 'assault';
  if (role === 'patrol') return 'patrol';
  if (role === 'pirate') return 'pirate';
  return 'wait';
}

export function getCommanderOrderPriorityMap(
  adminConfig?: Partial<AdminConfig> | null
): CommanderOrderPriorityConfig {
  const cmdrCfg = sanitizeCommanderFleetsConfig(adminConfig?.fleets?.commander);
  return sanitizeCommanderOrderPriorityConfig(cmdrCfg.orderPriority);
}

export function isBaseUnderAttackOrBesieged(
  pilot: PilotAccount,
  sectorId: string,
  adminConfig?: Partial<AdminConfig> | null
): boolean {
  if (!sectorId) return false;
  const baseState = pilot.baseStates?.[sectorId];
  if (baseState?.underAttack) return true;
  const node = getMapNodeById(sectorId);
  if (!node) return false;
  const siege = getBaseSiege(
    baseState,
    node.baseType,
    adminConfig?.baseSiege,
    adminConfig?.baseLife,
    adminConfig?.baseTypes,
    node.baseTypeVariant
  );
  const pct = getSiegePct(siege);
  const avgPct = Math.round((pct.shieldPct + pct.hpPct) / 2);
  const threshold = clampPct(
    baseState?.forceCommit?.managerAuto?.besiegedAvgPct ??
      adminConfig?.forceCommit?.managerAuto?.besiegedAvgPct,
    70
  );
  return avgPct < threshold;
}

export interface EffectiveCommanderPriority {
  priority: number;
  kind: CommanderOrderKind;
  emergencyElevated: boolean;
  baseId?: string;
}

/**
 * CMDR-1e ITEM 1: Computes effective priority (1..10, 1 = highest) of a commander fleet.
 * While posted at an allied base that is under attack or besieged below the managerAuto
 * threshold, effective priority is elevated to at least `orderPriority.emergencyDefend` (2).
 */
export function getEffectiveCommanderFleetPriority(
  pilot: PilotAccount,
  fleet: Fleet,
  adminConfig?: Partial<AdminConfig> | null
): EffectiveCommanderPriority {
  const prioMap = getCommanderOrderPriorityMap(adminConfig);
  const hasExplicitOrder = fleet.currentOrder !== undefined;
  let kind: CommanderOrderKind = fleet.currentOrder?.kind ?? 'wait';
  let basePrio: number;
  if (hasExplicitOrder && fleet.currentOrder) {
    basePrio = clampInt(fleet.currentOrder.priority, prioMap[kind], 1, 10);
  } else if (fleet.status === 'escort' || fleet.status === 'joining') {
    kind = 'escort';
    basePrio = prioMap.escort;
  } else {
    // Legacy/idle fleet without explicit currentOrder defaults to wait (10) unless elevated.
    kind = 'wait';
    basePrio = prioMap.wait;
  }

  let emergencyElevated = false;
  let baseId: string | undefined;
  if (
    (fleet.status === 'at_base' || fleet.status === 'capital') &&
    fleet.locationId &&
    getSectorFaction(pilot, fleet.locationId) === 'allied' &&
    isBaseUnderAttackOrBesieged(pilot, fleet.locationId, adminConfig)
  ) {
    baseId = fleet.locationId;
    if (prioMap.emergencyDefend < basePrio) {
      basePrio = prioMap.emergencyDefend;
      kind = 'emergencyDefend';
      emergencyElevated = true;
    }
  }

  return {
    priority: basePrio,
    kind,
    emergencyElevated,
    ...(baseId ? { baseId } : {}),
  };
}

/**
 * CMDR-1e ITEM 2: BFS shortest map path (ignoring faction) between two sector IDs.
 */
export function findShortestMapPath(
  fromId: string,
  toId: string
): string[] | null {
  if (!fromId || !toId) return null;
  if (!getMapNodeById(fromId) || !getMapNodeById(toId)) return null;
  if (fromId === toId) return [fromId];
  const visited = new Set<string>([fromId]);
  const parent = new Map<string, string>();
  const queue: string[] = [fromId];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const adj = [...neighbours(cur)].sort();
    for (const next of adj) {
      if (visited.has(next)) continue;
      visited.add(next);
      parent.set(next, cur);
      if (next === toId) {
        const path: string[] = [toId];
        let step: string | undefined = cur;
        while (step !== undefined) {
          path.push(step);
          step = parent.get(step);
        }
        path.reverse();
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}

function computeMapHopDistancesFrom(targetId: string): Map<string, number> {
  const dist = new Map<string, number>();
  if (!targetId || !getMapNodeById(targetId)) return dist;
  dist.set(targetId, 0);
  const queue: string[] = [targetId];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const d = dist.get(cur)!;
    for (const nb of neighbours(cur)) {
      if (!dist.has(nb)) {
        dist.set(nb, d + 1);
        queue.push(nb);
      }
    }
  }
  return dist;
}

export interface BlockedRoadPlan {
  blockBaseId: string;
  blockedBy: string;
  route: TravelRoute;
  hopsToGoal: number;
}

/**
 * CMDR-1e ITEM 2: Finds the closest reachable allied base (by map hops to `goalSectorId`)
 * and the first non-allied base (`blockedBy`) on the shortest map path from that base to `goalSectorId`.
 */
export function findBlockedRoadPlan(
  pilot: PilotAccount,
  fromSectorId: string,
  goalSectorId: string,
  fleet: Fleet,
  adminConfig?: Partial<AdminConfig> | null
): BlockedRoadPlan | null {
  if (!fromSectorId || !goalSectorId) return null;
  if (!getMapNodeById(fromSectorId) || !getMapNodeById(goalSectorId)) {
    return null;
  }
  const distToGoal = computeMapHopDistancesFrom(goalSectorId);
  if (!distToGoal.has(fromSectorId)) return null;

  const alliedCandidates = getMapNodes()
    .filter(
      (n) =>
        getSectorFaction(pilot, n.id) === 'allied' && distToGoal.has(n.id)
    )
    .map((n) => ({ id: n.id, hops: distToGoal.get(n.id)! }))
    .sort((a, b) => {
      if (a.hops !== b.hops) return a.hops - b.hops;
      if (a.id === fromSectorId && b.id !== fromSectorId) return -1;
      if (b.id === fromSectorId && a.id !== fromSectorId) return 1;
      return a.id.localeCompare(b.id);
    });

  for (const cand of alliedCandidates) {
    const route = computeRoute(
      pilot,
      'ally',
      fromSectorId,
      cand.id,
      fleet,
      adminConfig
    );
    if (!route) continue;
    const shortestPath = findShortestMapPath(cand.id, goalSectorId);
    if (!shortestPath || shortestPath.length < 2) continue;
    const blockedBy = shortestPath
      .slice(1)
      .find((id) => getSectorFaction(pilot, id) !== 'allied');
    if (!blockedBy) continue;
    return {
      blockBaseId: cand.id,
      blockedBy,
      route,
      hopsToGoal: cand.hops,
    };
  }
  return null;
}

/**
 * CMDR-1e ITEM 3: Toggles per-fleet automatic open-road attack switch (`fleet.openRoadOff`).
 */
export function setCommanderFleetOpenRoadOff(
  pilot: PilotAccount,
  fleetId: string,
  off: boolean,
  rawCfg?: Partial<FleetsConfig> | null
): FleetActionResult {
  const cfg = sanitizeFleetsConfig(rawCfg);
  const synced = syncCapitalFleetPoolForCapGrowth(pilot, cfg);
  const found = findFleetInState(synced.fleets!, fleetId);
  if (!found) return { ok: false, reason: 'not_found', pilot: synced };
  if (found.faction !== 'ally' || !isCommanderFleet(found.fleet)) {
    return { ok: false, reason: 'wrong_kind', pilot: synced };
  }
  const upd = updateFleetInPilot(synced, 'ally', fleetId, (f) => ({
    ...f,
    openRoadOff: off ? true : undefined,
  }));
  return { ok: true, pilot: upd.pilot, fleet: upd.fleet };
}

function findFleetInState(
  fleets: PilotFleetsState,
  fleetId: string
): { faction: FleetFaction; index: number; fleet: Fleet } | null {
  const allyIdx = fleets.ally.findIndex((f) => f.id === fleetId);
  if (allyIdx >= 0) return { faction: 'ally', index: allyIdx, fleet: fleets.ally[allyIdx] };
  const enemyIdx = fleets.enemy.findIndex((f) => f.id === fleetId);
  if (enemyIdx >= 0) return { faction: 'enemy', index: enemyIdx, fleet: fleets.enemy[enemyIdx] };
  return null;
}

function updateFleetInPilot(
  pilot: PilotAccount,
  faction: FleetFaction,
  fleetId: string,
  updater: (f: Fleet) => Fleet
): { pilot: PilotAccount; fleet: Fleet | undefined } {
  const state = pilot.fleets;
  if (!state) return { pilot, fleet: undefined };
  let updated: Fleet | undefined;
  const list = state[faction].map((f) => {
    if (f.id !== fleetId) return f;
    updated = updater(f);
    return updated;
  });
  if (!updated) return { pilot, fleet: undefined };
  return {
    pilot: {
      ...pilot,
      fleets: {
        ...state,
        [faction]: list,
      },
    },
    fleet: updated,
  };
}

export function createFleet(
  pilot: PilotAccount,
  faction: FleetFaction,
  opts: {
    name?: string;
    flagship?: string;
    gearFromReserve?: number;
    adminConfig?: Partial<AdminConfig> | null;
    autoAssignAdmiral?: boolean;
  } = {},
  rawCfg?: Partial<FleetsConfig> | null,
  rng: () => number = Math.random
): FleetActionResult {
  const cfg = sanitizeFleetsConfig(rawCfg);
  const synced = syncCapitalFleetPoolForCapGrowth(pilot, cfg, rng);
  const fleetsState = synced.fleets!;
  const capitalId = getCapitalSectorIdForFaction(synced, faction);
  if (!capitalId) {
    return { ok: false, reason: 'no_capital', pilot: synced };
  }
  const fs = getFlagshipConfig(opts.flagship, cfg);
  const wantGear = clampInt(opts.gearFromReserve, 0, 0);
  if (wantGear > fleetsState.reserve[faction]) {
    return { ok: false, reason: 'insufficient_reserve', pilot: synced };
  }
  const baseMaxGear = Math.max(100, wantGear);
  const effectiveCap = getFleetGearCap({ flagship: fs.id, maxGear: 100 }, cfg);
  if (wantGear > effectiveCap) {
    return { ok: false, reason: 'exceeds_flagship_cap', pilot: synced };
  }
  const totalFactionGear =
    getNationalFleets(fleetsState[faction]).reduce(
      (s, f) => s + fleetTotalGear(f),
      0
    ) + fleetsState.reserve[faction];
  if (wantGear > 0 && totalFactionGear > getCapitalAllocCeiling(synced, faction, cfg)) {
    return { ok: false, reason: 'exceeds_alloc_ceiling', pilot: synced };
  }

  const usedNames = new Set(
    fleetsState[faction].map((f) => f.name.toLowerCase())
  );
  const name = pickUniqueFleetName(faction, usedNames, cfg, rng, opts.name);
  const newFleet: Fleet = {
    id: `fleet_${faction}_${Date.now().toString(36)}_${Math.floor(rng() * 10000)}`,
    name,
    faction,
    maxGear: Math.max(100, Math.min(baseMaxGear, 100)),
    flagship: fs.id,
    role: 'reserve',
    status: 'capital',
    locationId: capitalId,
    pool: {
      ready: wantGear,
      damagedUntil: [],
      restUntil: [],
    },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: true,
    admiralId: null,
  };

  let nextPilot: PilotAccount = {
    ...synced,
    fleets: {
      ...fleetsState,
      [faction]: [...fleetsState[faction], newFleet],
      reserve: {
        ...fleetsState.reserve,
        [faction]: fleetsState.reserve[faction] - wantGear,
      },
    },
  };
  let finalFleet = newFleet;

  // BR-20 ITEM 3: Auto-assign an admiral on fleet creation (free legendary first, else recruit)
  if (opts.autoAssignAdmiral !== false) {
    const autoRes = autoAssignAdmiralForFleet(
      nextPilot,
      newFleet.id,
      opts.adminConfig,
      { rng }
    );
    if (autoRes.ok) {
      nextPilot = autoRes.pilot;
      finalFleet =
        nextPilot.fleets?.[faction].find((f) => f.id === newFleet.id) ?? newFleet;
    }
  }

  return {
    ok: true,
    fleet: finalFleet,
    pilot: nextPilot,
  };
}

export function moveGear(
  pilot: PilotAccount,
  faction: FleetFaction,
  from: 'reserve' | string,
  to: 'reserve' | string,
  amount: number,
  rawCfg?: Partial<FleetsConfig> | null
): FleetActionResult {
  const cfg = sanitizeFleetsConfig(rawCfg);
  const synced = syncCapitalFleetPoolForCapGrowth(pilot, cfg);
  const fleetsState = synced.fleets!;
  const n = Math.floor(amount);
  if (!Number.isFinite(n) || n <= 0) {
    return { ok: false, reason: 'invalid_amount', pilot: synced };
  }
  if (from === to) {
    return { ok: false, reason: 'same_endpoint', pilot: synced };
  }

  let nextReserve = fleetsState.reserve[faction];
  const nextList = fleetsState[faction].map((f) => ({
    ...f,
    pool: {
      ready: f.pool.ready,
      damagedUntil: [...f.pool.damagedUntil],
      restUntil: [...(f.pool.restUntil ?? f.pool.damagedUntil)],
    },
  }));

  const fromFleet =
    from === 'reserve' ? null : nextList.find((f) => f.id === from) ?? null;
  const toFleet =
    to === 'reserve' ? null : nextList.find((f) => f.id === to) ?? null;

  if (from !== 'reserve' && !fromFleet) {
    return { ok: false, reason: 'source_not_found', pilot: synced };
  }
  if (to !== 'reserve' && !toFleet) {
    return { ok: false, reason: 'target_not_found', pilot: synced };
  }
  if (
    fromFleet &&
    (fromFleet.status === 'moving' ||
      fromFleet.status === 'in_battle' ||
      fromFleet.status === 'joining')
  ) {
    return { ok: false, reason: 'source_busy', pilot: synced };
  }
  if (
    toFleet &&
    (toFleet.status === 'moving' ||
      toFleet.status === 'in_battle' ||
      toFleet.status === 'joining')
  ) {
    return { ok: false, reason: 'target_busy', pilot: synced };
  }

  const fromIsCmdr = fromFleet ? isCommanderFleet(fromFleet) : false;
  const toIsCmdr = toFleet ? isCommanderFleet(toFleet) : false;
  if (fromIsCmdr || toIsCmdr) {
    if (!fromIsCmdr || !toIsCmdr) {
      return { ok: false, reason: 'wrong_kind', pilot: synced };
    }
  }

  if (from === 'reserve') {
    if (nextReserve < n) {
      return { ok: false, reason: 'insufficient_reserve', pilot: synced };
    }
  } else if (fromFleet!.pool.ready < n) {
    return { ok: false, reason: 'insufficient_ready_gear', pilot: synced };
  }

  if (toFleet) {
    const cap = getFleetGearCap(toFleet, cfg);
    const totalAfter = fleetTotalGear(toFleet) + n;
    if (totalAfter > cap) {
      return { ok: false, reason: 'exceeds_flagship_cap', pilot: synced };
    }
  }
  if (!fromIsCmdr && !toIsCmdr) {
    const totalFactionGear =
      getNationalFleets(fleetsState[faction]).reduce(
        (s, f) => s + fleetTotalGear(f),
        0
      ) + fleetsState.reserve[faction];
    if (totalFactionGear > getCapitalAllocCeiling(synced, faction, cfg)) {
      return { ok: false, reason: 'exceeds_alloc_ceiling', pilot: synced };
    }
  }

  if (from === 'reserve') {
    nextReserve -= n;
  } else {
    fromFleet!.pool.ready -= n;
  }
  if (to === 'reserve') {
    nextReserve += n;
  } else {
    toFleet!.pool.ready += n;
  }

  // CMDR-1f ITEM 2: Reconcile command seats after GEAR count changes (extra leaders -> reserve).
  const reconciledList = nextList.map((f) =>
    f.command ? reconcileFleetCommandSeats(f, cfg.ranks) : f
  );

  return {
    ok: true,
    fleet:
      (toFleet
        ? reconciledList.find((f) => f.id === toFleet.id)
        : fromFleet
          ? reconciledList.find((f) => f.id === fromFleet.id)
          : undefined) ?? undefined,
    pilot: {
      ...synced,
      fleets: {
        ...fleetsState,
        [faction]: reconciledList,
        reserve: {
          ...fleetsState.reserve,
          [faction]: nextReserve,
        },
      },
    },
  };
}

export function renameFleet(
  pilot: PilotAccount,
  fleetId: string,
  newName: string
): FleetActionResult {
  const synced = syncCapitalFleetPoolForCapGrowth(pilot);
  const found = findFleetInState(synced.fleets!, fleetId);
  if (!found) return { ok: false, reason: 'not_found', pilot: synced };
  const clean = newName.trim();
  if (!clean) return { ok: false, reason: 'empty_name', pilot: synced };
  const duplicate = synced.fleets![found.faction].some(
    (f) => f.id !== fleetId && f.name.toLowerCase() === clean.toLowerCase()
  );
  if (duplicate) return { ok: false, reason: 'duplicate_name', pilot: synced };

  const res = updateFleetInPilot(synced, found.faction, fleetId, (f) => ({
    ...f,
    name: clean,
  }));
  return { ok: true, pilot: res.pilot, fleet: res.fleet };
}

export interface FleetOrderOptions {
  source?: 'commander' | 'auto';
  reasonVi?: string;
  reasonEn?: string;
  reasonKey?: string;
  logSize?: number;
  adminConfig?: Partial<AdminConfig> | null;
  /** CMDR-1e: Explicit priority 1..10 (1 = highest) chosen by the chỉ huy. */
  priority?: number;
  /** CMDR-1e: Explicit commander order kind override. */
  orderKind?: CommanderOrderKind;
  /** CMDR-1e internal: Bypass priority check (e.g. leaveEscort or daily queue drain). */
  bypassPriorityCheck?: boolean;
  /** CMDR-1e internal: Disable blocked-road fallback when caller handles routing directly. */
  skipBlockedFallback?: boolean;
  /** CMDR-1e internal: Preserve original action when building finalGoal/pendingOrder. */
  orderAction?: CommanderQueuedOrder['action'];
  /** SEC-ALL: Explicit highest secretary override (used by task force dispatch so all member fleets share TF highest secretary). */
  secretaryOverride?: SecretaryLevelDef | null;
}

function makeOrderLogEntry(
  day: number,
  faction: FleetFaction,
  fleet: Fleet,
  targetSectorId: string,
  role: FleetRole,
  opts?: FleetOrderOptions
): FleetLogEntry {
  const isAuto = opts?.source === 'auto';
  const baseVi = getFleetSectorDisplayName(targetSectorId, 'vi');
  const baseEn = getFleetSectorDisplayName(targetSectorId, 'en');
  const roleVi = getFleetRoleLabel(role, 'vi');
  const roleEn = getFleetRoleLabel(role, 'en');
  if (isAuto) {
    const reasonVi = opts?.reasonVi ?? 'Chủ trương quốc gia';
    const reasonEn = opts?.reasonEn ?? 'National posture';
    return {
      day,
      faction,
      fleetId: fleet.id,
      kind: 'order_auto',
      params: {
        fleetName: fleet.name,
        sectorId: targetSectorId,
        baseNameVi: baseVi,
        baseNameEn: baseEn,
        role,
        reasonVi,
        reasonEn,
        ...(opts?.reasonKey ? { reasonKey: opts.reasonKey } : {}),
      },
      textVi: `Bộ Tư lệnh tự điều ${fleet.name} → ${baseVi} (${roleVi}): ${reasonVi}`,
      textEn: `High Command ordered ${fleet.name} → ${baseEn} (${roleEn}): ${reasonEn}`,
    };
  }
  return {
    day,
    faction,
    fleetId: fleet.id,
    kind: 'order_cmd',
    params: {
      fleetName: fleet.name,
      sectorId: targetSectorId,
      baseNameVi: baseVi,
      baseNameEn: baseEn,
      role,
    },
    textVi: `Lệnh chỉ huy: ${fleet.name} → ${baseVi} (${roleVi})`,
    textEn: `Commander order: ${fleet.name} → ${baseEn} (${roleEn})`,
  };
}

export function setRole(
  pilot: PilotAccount,
  fleetId: string,
  role: FleetRole,
  currentDay?: number,
  rawCfg?: Partial<FleetsConfig> | null,
  opts?: FleetOrderOptions
): FleetActionResult {
  const cfg = sanitizeFleetsConfig(rawCfg);
  const synced = syncCapitalFleetPoolForCapGrowth(pilot, cfg);
  const found = findFleetInState(synced.fleets!, fleetId);
  if (!found) return { ok: false, reason: 'not_found', pilot: synced };
  if (!VALID_ROLES.has(role)) return { ok: false, reason: 'invalid_role', pilot: synced };

  const isAuto = opts?.source === 'auto';
  const today = Math.max(
    0,
    Math.floor(currentDay ?? synced.worldClock?.worldDay ?? 0)
  );
  const logEntry = makeOrderLogEntry(
    today,
    found.faction,
    found.fleet,
    found.fleet.targetId ?? found.fleet.locationId,
    role,
    opts
  );
  const res = updateFleetInPilot(synced, found.faction, fleetId, (f) => ({
    ...f,
    role,
    ...(isAuto ? {} : { autoOrders: false }),
  }));
  const nextPilot: PilotAccount = {
    ...res.pilot,
    fleetLog: appendFleetLog(
      res.pilot.fleetLog,
      [logEntry],
      opts?.logSize ?? cfg.fleetLogSize
    ),
  };
  return { ok: true, pilot: nextPilot, fleet: res.fleet };
}

export function setMissionPct(
  pilot: PilotAccount,
  fleetId: string,
  patch: Partial<ForceCommitRow>,
  currentDay?: number,
  rawCfg?: Partial<FleetsConfig> | null
): FleetActionResult {
  const cfg = sanitizeFleetsConfig(rawCfg);
  const synced = syncCapitalFleetPoolForCapGrowth(pilot, cfg);
  const found = findFleetInState(synced.fleets!, fleetId);
  if (!found) return { ok: false, reason: 'not_found', pilot: synced };

  const nextPct: ForceCommitRow = {
    defend: clampPct(patch.defend, found.fleet.missionPct.defend),
    assault: clampPct(patch.assault, found.fleet.missionPct.assault),
    patrol: clampPct(patch.patrol, found.fleet.missionPct.patrol),
    pirate: clampPct(patch.pirate, found.fleet.missionPct.pirate),
  };
  const today = Math.max(
    0,
    Math.floor(currentDay ?? synced.worldClock?.worldDay ?? 0)
  );
  const summaryVi = `Thủ ${nextPct.defend}% / Công ${nextPct.assault}% / Tuần tra ${nextPct.patrol}% / Cướp ${nextPct.pirate}%`;
  const summaryEn = `Def ${nextPct.defend}% / Atk ${nextPct.assault}% / Pat ${nextPct.patrol}% / Pir ${nextPct.pirate}%`;
  const logEntry: FleetLogEntry = {
    day: today,
    faction: found.faction,
    fleetId: found.fleet.id,
    kind: 'order_cmd',
    params: {
      action: 'mission_pct',
      fleetName: found.fleet.name,
      defend: nextPct.defend,
      assault: nextPct.assault,
      patrol: nextPct.patrol,
      pirate: nextPct.pirate,
    },
    textVi: `Lệnh chỉ huy: ${found.fleet.name} chỉnh tỉ lệ tham chiến (${summaryVi})`,
    textEn: `Commander order: ${found.fleet.name} updated commit % (${summaryEn})`,
  };

  const res = updateFleetInPilot(synced, found.faction, fleetId, (f) => ({
    ...f,
    missionPct: nextPct,
  }));
  const nextPilot: PilotAccount = {
    ...res.pilot,
    fleetLog: appendFleetLog(res.pilot.fleetLog, [logEntry], cfg.fleetLogSize),
  };
  return { ok: true, pilot: nextPilot, fleet: res.fleet };
}

export function setAutoOrders(
  pilot: PilotAccount,
  fleetId: string,
  autoOrders: boolean
): FleetActionResult {
  const synced = syncCapitalFleetPoolForCapGrowth(pilot);
  const found = findFleetInState(synced.fleets!, fleetId);
  if (!found) return { ok: false, reason: 'not_found', pilot: synced };

  const res = updateFleetInPilot(synced, found.faction, fleetId, (f) => ({
    ...f,
    autoOrders: Boolean(autoOrders),
  }));
  return { ok: true, pilot: res.pilot, fleet: res.fleet };
}

/**
 * Changes flagship of a fleet. ONLY allowed while the fleet is at its capital.
 * Takes `flagshipChangeDays` (default 5); fleet stays at capital meanwhile.
 */
export function changeFlagship(
  pilot: PilotAccount,
  fleetId: string,
  newFlagshipId: string,
  currentDay?: number,
  rawCfg?: Partial<FleetsConfig> | null
): FleetActionResult {
  const cfg = sanitizeFleetsConfig(rawCfg);
  const synced = syncCapitalFleetPoolForCapGrowth(pilot, cfg);
  const found = findFleetInState(synced.fleets!, fleetId);
  if (!found) return { ok: false, reason: 'not_found', pilot: synced };
  const fleet = found.fleet;
  const capitalId = getCapitalSectorIdForFaction(synced, found.faction);
  if (fleet.status !== 'capital' || (capitalId && fleet.locationId !== capitalId)) {
    return { ok: false, reason: 'must_be_at_capital', pilot: synced };
  }
  const targetFs = cfg.flagships.find((f) => f.id === newFlagshipId);
  if (!targetFs) {
    return { ok: false, reason: 'invalid_flagship', pilot: synced };
  }
  if (fleet.flagship === targetFs.id && !fleet.pendingFlagship) {
    return { ok: false, reason: 'same_flagship', pilot: synced };
  }

  const today = Math.max(
    0,
    Math.floor(currentDay ?? synced.worldClock?.worldDay ?? 0)
  );
  const days = Math.max(0, Math.floor(cfg.flagshipChangeDays));
  if (days === 0) {
    const res = updateFleetInPilot(synced, found.faction, fleetId, (f) => ({
      ...f,
      flagship: targetFs.id,
      flagshipChangeUntil: undefined,
      pendingFlagship: undefined,
    }));
    return { ok: true, pilot: res.pilot, fleet: res.fleet };
  }

  const res = updateFleetInPilot(synced, found.faction, fleetId, (f) => ({
    ...f,
    status: 'capital',
    pendingFlagship: targetFs.id,
    flagshipChangeUntil: today + days,
  }));
  return { ok: true, pilot: res.pilot, fleet: res.fleet };
}

/**
 * Orders a fleet to move to `targetSectorId` with `role` using BR-19 smart routing
 * (`computeRoute` over flight, transit-station, gate, and sub-gate edges).
 * Moving fleets cannot fight and cannot be intercepted.
 */
export function orderMove(
  pilot: PilotAccount,
  fleetId: string,
  targetSectorId: string,
  role: FleetRole,
  currentDay?: number,
  rawCfg?: Partial<FleetsConfig> | null,
  opts?: FleetOrderOptions
): FleetActionResult {
  const cfg = sanitizeFleetsConfig(rawCfg);
  const synced = syncCapitalFleetPoolForCapGrowth(pilot, cfg);
  const found = findFleetInState(synced.fleets!, fleetId);
  if (!found) return { ok: false, reason: 'not_found', pilot: synced };
  const fleet = found.fleet;
  if (fleet.status === 'in_battle') {
    return { ok: false, reason: 'in_battle', pilot: synced };
  }
  if (fleet.status === 'joining') {
    return { ok: false, reason: 'joining', pilot: synced };
  }
  if (fleet.status === 'escort') {
    return { ok: false, reason: 'escort', pilot: synced };
  }
  if (fleet.status === 'moving') {
    return { ok: false, reason: 'already_moving', pilot: synced };
  }
  if (fleet.flagshipChangeUntil !== undefined) {
    return { ok: false, reason: 'changing_flagship', pilot: synced };
  }
  if (!VALID_ROLES.has(role)) {
    return { ok: false, reason: 'invalid_role', pilot: synced };
  }

  const effectiveAdminCfg: Partial<AdminConfig> = {
    ...(opts?.adminConfig ?? {}),
    fleets: cfg,
  };
  const today = Math.max(
    0,
    Math.floor(currentDay ?? synced.worldClock?.worldDay ?? 0)
  );
  const capitalId = getCapitalSectorIdForFaction(synced, found.faction);
  const isCmdr = found.faction === 'ally' && isCommanderFleet(fleet);
  const prioMap = getCommanderOrderPriorityMap(effectiveAdminCfg);
  const isCapitalWait =
    targetSectorId === capitalId && role === 'reserve' && opts?.orderAction === 'recall';
  const orderKind: CommanderOrderKind =
    opts?.orderKind ?? roleToCommanderOrderKind(role, isCapitalWait);
  const defaultPriority = isCapitalWait
    ? prioMap.defend
    : prioMap[orderKind];
  const orderPriority =
    opts?.priority !== undefined
      ? clampInt(opts.priority, defaultPriority, 1, 10)
      : defaultPriority;

  // CMDR-1e ITEM 1: Priority check for commander fleets
  if (isCmdr && !opts?.bypassPriorityCheck) {
    const eff = getEffectiveCommanderFleetPriority(
      synced,
      fleet,
      effectiveAdminCfg
    );
    if (orderPriority > eff.priority) {
      const pendingOrder: CommanderPendingOrder = {
        action: opts?.orderAction ?? (isCapitalWait ? 'recall' : 'move'),
        kind: orderKind,
        priority: orderPriority,
        day: today,
        targetId: targetSectorId,
        role,
      };
      const queuedBaseId = fleet.locationId || undefined;
      const queuedBaseName = queuedBaseId
        ? getFleetSectorDisplayName(queuedBaseId, 'vi')
        : undefined;
      const upd = updateFleetInPilot(synced, 'ally', fleetId, (f) => ({
        ...f,
        pendingOrder,
      }));
      return {
        ok: false,
        reason: 'queued',
        pilot: upd.pilot,
        fleet: upd.fleet,
        ...(queuedBaseId ? { queuedBaseId, queuedBaseName } : {}),
      };
    }
  }

  const route = computeRoute(
    synced,
    found.faction,
    fleet.locationId,
    targetSectorId,
    fleet,
    effectiveAdminCfg
  );
  const isAuto = opts?.source === 'auto';
  const orderedBy: TravelOrderSource = isAuto ? 'auto' : 'commander';

  if (!route) {
    // CMDR-1e ITEM 2: Blocked-road fallback (commander fleets only)
    if (isCmdr && !opts?.skipBlockedFallback) {
      const blockPlan = findBlockedRoadPlan(
        synced,
        fleet.locationId,
        targetSectorId,
        fleet,
        effectiveAdminCfg
      );
      if (blockPlan) {
        const finalGoal: CommanderFinalGoal = {
          action: opts?.orderAction ?? (isCapitalWait ? 'recall' : 'move'),
          kind: orderKind,
          priority: orderPriority,
          day: today,
          targetId: targetSectorId,
          role,
        };
        const openRoadPriority = Math.min(orderPriority, prioMap.openRoad);
        const openOrder: CommanderFleetOrder = {
          kind: 'openRoad',
          priority: openRoadPriority,
          day: today,
        };
        const blockBaseVi = getFleetSectorDisplayName(blockPlan.blockBaseId, 'vi');
        const blockBaseEn = getFleetSectorDisplayName(blockPlan.blockBaseId, 'en');
        const blockerVi = getFleetSectorDisplayName(blockPlan.blockedBy, 'vi');
        const blockerEn = getFleetSectorDisplayName(blockPlan.blockedBy, 'en');
        const goalVi = getFleetSectorDisplayName(targetSectorId, 'vi');
        const goalEn = getFleetSectorDisplayName(targetSectorId, 'en');
        const blockLog: FleetLogEntry = {
          day: today,
          faction: 'ally',
          fleetId: fleet.id,
          kind: 'order_cmd',
          params: {
            openRoad: true,
            fleetName: fleet.name,
            blockBaseId: blockPlan.blockBaseId,
            blockedBy: blockPlan.blockedBy,
            goalId: targetSectorId,
          },
          textVi: `Đường tới ${goalVi} bị ${blockerVi} chặn — ${fleet.name} giữ ${blockBaseVi} để mở đường`,
          textEn: `Road to ${goalEn} blocked by ${blockerEn} — ${fleet.name} holds ${blockBaseEn} to open the road`,
        };

        if (blockPlan.route.legs.length === 0) {
          const res = updateFleetInPilot(synced, 'ally', fleetId, (f) => ({
            ...f,
            role: 'defend',
            status: blockPlan.blockBaseId === capitalId ? 'capital' : 'at_base',
            locationId: blockPlan.blockBaseId,
            targetId: undefined,
            etaDay: undefined,
            route: undefined,
            currentLegIndex: undefined,
            legStartDay: undefined,
            moveStartDay: undefined,
            orderedBy: undefined,
            recallHomeAfterLeg: undefined,
            currentOrder: openOrder,
            pendingOrder: undefined,
            blockedBy: blockPlan.blockedBy,
            finalGoal,
            ...(isAuto ? {} : { autoOrders: false }),
          }));
          const nextPilot: PilotAccount = {
            ...res.pilot,
            fleetLog: appendFleetLog(
              res.pilot.fleetLog,
              [blockLog],
              opts?.logSize ?? cfg.fleetLogSize
            ),
          };
          return {
            ok: true,
            pilot: nextPilot,
            fleet: res.fleet,
            blockedBy: blockPlan.blockedBy,
          };
        }

        const res = updateFleetInPilot(synced, 'ally', fleetId, (f) => ({
          ...f,
          role: 'defend',
          status: 'moving',
          targetId: blockPlan.blockBaseId,
          etaDay: today + blockPlan.route.totalDays,
          route: blockPlan.route.legs,
          currentLegIndex: 0,
          legStartDay: today,
          moveStartDay: today,
          orderedBy,
          recallHomeAfterLeg: undefined,
          currentOrder: openOrder,
          pendingOrder: undefined,
          blockedBy: blockPlan.blockedBy,
          finalGoal,
          ...(isAuto ? {} : { autoOrders: false }),
        }));
        let nextPilot: PilotAccount = {
          ...res.pilot,
          fleetLog: appendFleetLog(
            res.pilot.fleetLog,
            [blockLog],
            opts?.logSize ?? cfg.fleetLogSize
          ),
        };
        nextPilot = endCommanderLoansForFleet(
          nextPilot,
          fleetId,
          today,
          'move',
          opts?.logSize ?? cfg.fleetLogSize
        );
        return {
          ok: true,
          pilot: nextPilot,
          fleet: res.fleet,
          blockedBy: blockPlan.blockedBy,
        };
      }
    }
    return { ok: false, reason: 'unreachable', pilot: synced };
  }

  const logEntry = makeOrderLogEntry(
    today,
    found.faction,
    fleet,
    targetSectorId,
    role,
    opts
  );
  const nextCurrentOrder: CommanderFleetOrder | undefined = isCmdr
    ? {
        kind:
          route.legs.length === 0 && targetSectorId === capitalId && role === 'reserve'
            ? 'wait'
            : orderKind,
        priority:
          route.legs.length === 0 && targetSectorId === capitalId && role === 'reserve'
            ? prioMap.wait
            : orderPriority,
        day: today,
      }
    : undefined;

  if (route.legs.length === 0) {
    const res = updateFleetInPilot(synced, found.faction, fleetId, (f) => ({
      ...f,
      role,
      status: targetSectorId === capitalId ? 'capital' : 'at_base',
      targetId: undefined,
      etaDay: undefined,
      route: undefined,
      currentLegIndex: undefined,
      legStartDay: undefined,
      moveStartDay: undefined,
      orderedBy: undefined,
      recallHomeAfterLeg: undefined,
      travelTotalHours: undefined,
      travelSavedHours: undefined,
      travelStartWorldDay: undefined,
      etaWorldDay: undefined,
      ...(isCmdr
        ? {
            currentOrder: nextCurrentOrder,
            pendingOrder: undefined,
            blockedBy: undefined,
            finalGoal: undefined,
            lastOpenRoadAttackDay: undefined,
          }
        : {}),
      ...(isAuto ? {} : { autoOrders: false }),
    }));
    const nextPilot: PilotAccount = {
      ...res.pilot,
      fleetLog: appendFleetLog(
        res.pilot.fleetLog,
        [logEntry],
        opts?.logSize ?? cfg.fleetLogSize
      ),
    };
    return { ok: true, pilot: nextPilot, fleet: res.fleet };
  }

  // SEC-ALL A5: Optional travel-hour calculation when an active 'with_fleet' secretary moves with this fleet / task force.
  // Trips without a secretary remain completely unchanged.
  const exactStartWorldDay = Math.max(
    0,
    currentDay !== undefined && Number.isFinite(currentDay)
      ? currentDay
      : synced.worldClock?.worldDay ?? today
  );
  const activeSecLevel: SecretaryLevelDef | null =
    opts?.secretaryOverride !== undefined
      ? opts.secretaryOverride
      : isCmdr
        ? getHighestActiveSecretaryForFleet(
            synced,
            fleet,
            effectiveAdminCfg,
            exactStartWorldDay
          )?.levelDef ?? null
        : null;
  const secTrip =
    activeSecLevel && route.totalDays > 0
      ? computeSecretaryTravelHours(route.totalDays * 24, activeSecLevel)
      : null;

  const res = updateFleetInPilot(synced, found.faction, fleetId, (f) => ({
    ...f,
    role,
    status: 'moving',
    targetId: targetSectorId,
    etaDay: secTrip
      ? Math.ceil(exactStartWorldDay + secTrip.finalHours / 24)
      : today + route.totalDays,
    route: route.legs,
    currentLegIndex: 0,
    legStartDay: today,
    moveStartDay: today,
    orderedBy,
    recallHomeAfterLeg: undefined,
    travelTotalHours: secTrip ? secTrip.finalHours : undefined,
    travelSavedHours: secTrip ? secTrip.savedHours : undefined,
    travelStartWorldDay: secTrip ? exactStartWorldDay : undefined,
    etaWorldDay: secTrip
      ? exactStartWorldDay + secTrip.finalHours / 24
      : undefined,
    ...(isCmdr
      ? {
          currentOrder: nextCurrentOrder,
          pendingOrder: undefined,
          blockedBy: undefined,
          finalGoal: undefined,
          lastOpenRoadAttackDay: undefined,
        }
      : {}),
    ...(isAuto ? {} : { autoOrders: false }),
  }));
  let nextPilot: PilotAccount = {
    ...res.pilot,
    fleetLog: appendFleetLog(
      res.pilot.fleetLog,
      [logEntry],
      opts?.logSize ?? cfg.fleetLogSize
    ),
  };
  if (found.faction === 'ally' && isCommanderFleet(fleet)) {
    nextPilot = endCommanderLoansForFleet(
      nextPilot,
      fleetId,
      today,
      role === 'reserve' ? 'recall' : 'move',
      opts?.logSize ?? cfg.fleetLogSize
    );
  }
  return { ok: true, pilot: nextPilot, fleet: res.fleet };
}

function makeLostRouteLogEntry(
  day: number,
  faction: FleetFaction,
  fleet: Fleet,
  stopSectorId: string
): FleetLogEntry {
  const stopVi = getFleetSectorDisplayName(stopSectorId, 'vi');
  const stopEn = getFleetSectorDisplayName(stopSectorId, 'en');
  return {
    day,
    faction,
    fleetId: fleet.id,
    kind: 'arrive',
    params: {
      lostRoute: true,
      fleetName: fleet.name,
      sectorId: stopSectorId,
      baseNameVi: stopVi,
      baseNameEn: stopEn,
      role: fleet.role,
    },
    textVi: `Mất đường hành quân, dừng tại ${stopVi}`,
    textEn: `Lost marching route, halted at ${stopEn}`,
  };
}

/**
 * BR-18b / BR-19 ITEM 3: Recalls a fleet back to its faction's capital as role `'reserve'`.
 * - Stationary fleet: routes directly to capital via `orderMove`.
 * - Moving on a `'flight'` leg: turns back to the leg's start base, then routes home from there.
 * - Moving on a `'gate'` / `'subgate'` leg: finishes the jump first, then routes home from the exit base.
 * Manual recall sets `autoOrders = false` and logs the order.
 */
export function recallFleet(
  pilot: PilotAccount,
  fleetId: string,
  currentDay?: number,
  rawCfg?: Partial<FleetsConfig> | null,
  opts?: FleetOrderOptions
): FleetActionResult {
  const cfg = sanitizeFleetsConfig(rawCfg);
  const synced = syncCapitalFleetPoolForCapGrowth(pilot, cfg);
  const found = findFleetInState(synced.fleets!, fleetId);
  if (!found) return { ok: false, reason: 'not_found', pilot: synced };
  const fleet = found.fleet;
  const capitalId = getCapitalSectorIdForFaction(synced, found.faction);
  if (!capitalId) return { ok: false, reason: 'no_capital', pilot: synced };

  if (fleet.status === 'in_battle') {
    return { ok: false, reason: 'in_battle', pilot: synced };
  }
  if (fleet.status === 'joining') {
    return { ok: false, reason: 'joining', pilot: synced };
  }
  if (fleet.flagshipChangeUntil !== undefined) {
    return { ok: false, reason: 'changing_flagship', pilot: synced };
  }
  if (fleet.status === 'escort') {
    const effectiveAdminCfg: Partial<AdminConfig> = {
      ...(opts?.adminConfig ?? {}),
      fleets: cfg,
    };
    return leaveEscort(
      synced,
      fleetId,
      capitalId,
      'reserve',
      currentDay,
      effectiveAdminCfg,
      opts
    );
  }
  const rallyDelta = getRallyDaysDeltaForFaction(
    synced,
    found.faction,
    opts?.adminConfig?.admirals
  );

  if (fleet.status !== 'moving') {
    const moveRes = orderMove(synced, fleetId, capitalId, 'reserve', currentDay, cfg, {
      ...opts,
      orderAction: 'recall',
    });
    if (
      rallyDelta < 0 &&
      moveRes.ok &&
      moveRes.fleet &&
      moveRes.fleet.status === 'moving' &&
      Array.isArray(moveRes.fleet.route) &&
      moveRes.fleet.route.length > 0
    ) {
      const saveDays = Math.abs(Math.round(rallyDelta));
      const adjustedLegs = moveRes.fleet.route.map((l) => ({ ...l }));
      let rem = saveDays;
      for (let i = adjustedLegs.length - 1; i >= 0 && rem > 0; i--) {
        const canTrim = Math.max(0, adjustedLegs[i].days - 1);
        const trim = Math.min(canTrim, rem);
        adjustedLegs[i].days -= trim;
        rem -= trim;
      }
      const adjTotal = adjustedLegs.reduce((sum, l) => sum + l.days, 0);
      const startDay = moveRes.fleet.moveStartDay ?? Math.max(0, Math.floor(currentDay ?? synced.worldClock?.worldDay ?? 0));
      const upd = updateFleetInPilot(moveRes.pilot, found.faction, fleetId, (f) => ({
        ...f,
        route: adjustedLegs,
        etaDay: startDay + adjTotal,
      }));
      return { ok: true, fleet: upd.fleet, pilot: upd.pilot };
    }
    return moveRes;
  }

  const today = Math.max(
    0,
    Math.floor(currentDay ?? synced.worldClock?.worldDay ?? 0)
  );
  const isAuto = opts?.source === 'auto';
  const orderedBy: TravelOrderSource = isAuto ? 'auto' : 'commander';
  const ownBaseFaction: BaseFaction =
    found.faction === 'ally' ? 'allied' : 'hostile';
  const effectiveAdminCfg: Partial<AdminConfig> = {
    ...(opts?.adminConfig ?? {}),
    fleets: cfg,
  };

  const curLegIdx =
    Array.isArray(fleet.route) && fleet.route.length > 0
      ? Math.max(0, Math.min(fleet.route.length - 1, fleet.currentLegIndex ?? 0))
      : 0;
  const curLegStart = fleet.legStartDay ?? fleet.moveStartDay ?? today;
  const curLeg: TravelLeg =
    Array.isArray(fleet.route) && fleet.route.length > 0
      ? fleet.route[curLegIdx]
      : {
          from: fleet.locationId,
          to: fleet.targetId ?? capitalId,
          kind: 'flight',
          days: Math.max(1, (fleet.etaDay ?? today + 1) - curLegStart),
        };

  const orderLog = makeOrderLogEntry(
    today,
    found.faction,
    fleet,
    capitalId,
    'reserve',
    opts
  );
  const extraLogs: FleetLogEntry[] = [orderLog];

  if (curLeg.kind === 'flight') {
    const elapsed = Math.max(0, Math.min(curLeg.days, today - curLegStart));
    const anchor =
      getSectorFaction(synced, curLeg.from) === ownBaseFaction
        ? curLeg.from
        : getSectorFaction(synced, curLeg.to) === ownBaseFaction
          ? curLeg.to
          : capitalId;
    const returnLeg: TravelLeg | null =
      elapsed > 0 && anchor === curLeg.from
        ? {
            from: curLeg.to,
            to: anchor,
            kind: 'flight',
            days: elapsed,
          }
        : null;
    const homeRoute =
      anchor === capitalId
        ? { legs: [] as TravelLeg[], totalDays: 0 }
        : computeRoute(
            synced,
            found.faction,
            anchor,
            capitalId,
            fleet,
            effectiveAdminCfg
          );

    const newLegs: TravelLeg[] = [];
    if (returnLeg) newLegs.push(returnLeg);
    if (homeRoute && homeRoute.legs.length > 0) {
      newLegs.push(...homeRoute.legs);
    }

    if (newLegs.length === 0) {
      const nextStatus: FleetStatus =
        anchor === capitalId ? 'capital' : 'at_base';
      if (anchor !== capitalId && !homeRoute) {
        extraLogs.push(makeLostRouteLogEntry(today, found.faction, fleet, anchor));
      }
      const res = updateFleetInPilot(synced, found.faction, fleetId, (f) => ({
        ...f,
        role: 'reserve',
        status: nextStatus,
        locationId: anchor,
        targetId: undefined,
        etaDay: undefined,
        route: undefined,
        currentLegIndex: undefined,
        legStartDay: undefined,
        moveStartDay: undefined,
        orderedBy: undefined,
        recallHomeAfterLeg: undefined,
        ...(isAuto ? {} : { autoOrders: false }),
      }));
      let pilotOut: PilotAccount = {
        ...res.pilot,
        fleetLog: appendFleetLog(
          res.pilot.fleetLog,
          extraLogs,
          opts?.logSize ?? cfg.fleetLogSize
        ),
      };
      if (found.faction === 'ally' && isCommanderFleet(fleet)) {
        pilotOut = endCommanderLoansForFleet(
          pilotOut,
          fleetId,
          today,
          'recall',
          opts?.logSize ?? cfg.fleetLogSize
        );
      }
      return {
        ok: true,
        fleet: res.fleet,
        pilot: pilotOut,
      };
    }

    if (rallyDelta < 0 && newLegs.length > 0) {
      let rem = Math.abs(Math.round(rallyDelta));
      for (let i = newLegs.length - 1; i >= 0 && rem > 0; i--) {
        const canTrim = Math.max(0, newLegs[i].days - 1);
        const trim = Math.min(canTrim, rem);
        newLegs[i] = { ...newLegs[i], days: newLegs[i].days - trim };
        rem -= trim;
      }
    }
    const totalDays = newLegs.reduce((sum, l) => sum + l.days, 0);
    const targetId = homeRoute ? capitalId : anchor;
    const recallHomeAfterLeg = homeRoute ? undefined : true;
    const res = updateFleetInPilot(synced, found.faction, fleetId, (f) => ({
      ...f,
      role: 'reserve',
      status: 'moving',
      targetId,
      etaDay: today + totalDays,
      route: newLegs,
      currentLegIndex: 0,
      legStartDay: today,
      moveStartDay: today,
      orderedBy,
      recallHomeAfterLeg,
      ...(isAuto ? {} : { autoOrders: false }),
    }));
    let pilotOut: PilotAccount = {
      ...res.pilot,
      fleetLog: appendFleetLog(
        res.pilot.fleetLog,
        extraLogs,
        opts?.logSize ?? cfg.fleetLogSize
      ),
    };
    if (found.faction === 'ally' && isCommanderFleet(fleet)) {
      pilotOut = endCommanderLoansForFleet(
        pilotOut,
        fleetId,
        today,
        'recall',
        opts?.logSize ?? cfg.fleetLogSize
      );
    }
    return {
      ok: true,
      fleet: res.fleet,
      pilot: pilotOut,
    };
  }

  // Gate or sub-gate leg: finish the jump first, then route home from jump exit.
  const jumpEnd = curLeg.to;
  const homeRoute =
    jumpEnd === capitalId
      ? { legs: [] as TravelLeg[], totalDays: 0 }
      : computeRoute(
          synced,
          found.faction,
          jumpEnd,
          capitalId,
          fleet,
          effectiveAdminCfg
        );
  const newLegs: TravelLeg[] = [curLeg, ...(homeRoute?.legs ?? [])];
  const etaDay = curLegStart + curLeg.days + (homeRoute?.totalDays ?? 0);
  const targetId = homeRoute ? capitalId : jumpEnd;
  const recallHomeAfterLeg = homeRoute ? undefined : true;

  const res = updateFleetInPilot(synced, found.faction, fleetId, (f) => ({
    ...f,
    role: 'reserve',
    status: 'moving',
    targetId,
    etaDay,
    route: newLegs,
    currentLegIndex: 0,
    legStartDay: curLegStart,
    moveStartDay: f.moveStartDay ?? curLegStart,
    orderedBy,
    recallHomeAfterLeg,
    ...(isAuto ? {} : { autoOrders: false }),
  }));
  let pilotOut: PilotAccount = {
    ...res.pilot,
    fleetLog: appendFleetLog(
      res.pilot.fleetLog,
      extraLogs,
      opts?.logSize ?? cfg.fleetLogSize
    ),
  };
  if (found.faction === 'ally' && isCommanderFleet(fleet)) {
    pilotOut = endCommanderLoansForFleet(
      pilotOut,
      fleetId,
      today,
      'recall',
      opts?.logSize ?? cfg.fleetLogSize
    );
  }
  return {
    ok: true,
    fleet: res.fleet,
    pilot: pilotOut,
  };
}

// ---------------------------------------------------------------------------
// CMDR-1b: Commander Position, Escort Init, Join / Leave / Daily Refill
// ---------------------------------------------------------------------------

export function sanitizeCmdrEscortOrder(
  raw: unknown,
  allyFleets?: readonly Fleet[] | null
): string[] | undefined {
  if (raw === undefined || raw === null) return undefined;
  const cmdrFleets = getCommanderFleets(allyFleets ?? undefined);
  const escortIds = cmdrFleets
    .filter(
      (f) =>
        f.status === 'escort' ||
        (f.status === 'in_battle' && f.preBattleStatus === 'escort')
    )
    .map((f) => f.id);
  const escortSet = new Set(escortIds);
  const out: string[] = [];
  const seen = new Set<string>();
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item !== 'string') continue;
      const id = item.trim();
      if (!id || seen.has(id) || !escortSet.has(id)) continue;
      seen.add(id);
      out.push(id);
    }
  }
  for (const id of escortIds) {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

/**
 * CMDR-1b ITEM 4: For new worlds and old saves where `pilot.cmdrEscortOrder` is absent,
 * promotes the first `min(escortMin, total)` ally commander fleets in list order to `'escort'` at once.
 */
export function ensureCommanderEscortInit(
  pilot: PilotAccount,
  rawCfg?: Partial<FleetsConfig> | null
): PilotAccount {
  if (pilot.cmdrEscortOrder !== undefined) return pilot;
  const cfg = sanitizeFleetsConfig(rawCfg);
  const cmdrCfg = sanitizeCommanderFleetsConfig(cfg.commander);
  if (!cfg.switchOn || !cmdrCfg.switchOn || !pilot.fleets) {
    return pilot;
  }
  const cmdrFleets = getCommanderFleets(pilot.fleets.ally);
  const targetCount = Math.min(cmdrCfg.escortMin, cmdrFleets.length);
  const promotedIds = cmdrFleets.slice(0, targetCount).map((f) => f.id);
  const promotedSet = new Set(promotedIds);
  const nextAlly = pilot.fleets.ally.map((f) => {
    if (!promotedSet.has(f.id)) return f;
    return {
      ...f,
      status: 'escort' as FleetStatus,
      locationId: '',
      targetId: undefined,
      etaDay: undefined,
      route: undefined,
      currentLegIndex: undefined,
      legStartDay: undefined,
      moveStartDay: undefined,
      orderedBy: undefined,
      recallHomeAfterLeg: undefined,
    };
  });
  return {
    ...pilot,
    fleets: {
      ...pilot.fleets,
      ally: nextAlly,
    },
    cmdrEscortOrder: promotedIds,
  };
}

/**
 * CMDR-1b ITEM 2:
 * `getCommanderPosition(pilot)` = `lastBattleSectorId` if allied;
 * else its allied neighbour with the fewest route days to our capital;
 * else our capital.
 */
export function getCommanderPosition(
  pilot: Pick<PilotAccount, 'baseStates' | 'admirals' | 'lastBattleSectorId'>,
  adminConfig?: Partial<AdminConfig> | null
): string {
  const capitalId = getCapitalSectorIdForFaction(pilot, 'ally') ?? '';
  const lastId = pilot.lastBattleSectorId;
  if (lastId && getSectorFaction(pilot, lastId) === 'allied') {
    return lastId;
  }
  if (lastId) {
    const alliedNeighbors = neighbours(lastId).filter(
      (id) => getSectorFaction(pilot, id) === 'allied'
    );
    if (alliedNeighbors.length > 0) {
      if (!capitalId) {
        return [...alliedNeighbors].sort((a, b) => a.localeCompare(b))[0];
      }
      let bestId = alliedNeighbors[0];
      let bestDays = Infinity;
      for (const nb of alliedNeighbors) {
        const days =
          nb === capitalId
            ? 0
            : (computeRoute(
                pilot,
                'ally',
                nb,
                capitalId,
                { kind: 'commander' },
                adminConfig
              )?.totalDays ?? Infinity);
        if (
          days < bestDays ||
          (days === bestDays && nb.localeCompare(bestId) < 0)
        ) {
          bestDays = days;
          bestId = nb;
        }
      }
      return bestId;
    }
  }
  return capitalId;
}

export interface JoinEscortFleetResult {
  fleetId: string;
  ok: boolean;
  reason?: string;
  days?: number;
  etaDay?: number;
  fleet?: Fleet;
  queuedBaseId?: string;
  queuedBaseName?: string;
}

export interface JoinEscortResult {
  ok: boolean;
  reason?: string;
  pilot: PilotAccount;
  results: JoinEscortFleetResult[];
  queuedBaseId?: string;
  queuedBaseName?: string;
}

export interface JoinEscortOptions {
  /** CMDR-1e: Explicit priority 1..10 (1 = highest) chosen by the chỉ huy. */
  priority?: number;
  orderKind?: CommanderOrderKind;
  bypassPriorityCheck?: boolean;
}

/**
 * CMDR-1b ITEM 3 / CMDR-1e ITEM 1: Moves one or more idle commander fleets (`'capital'` or `'at_base'`)
 * into `'joining'` status to join the chỉ huy's escort group (or queues if outranked by current priority).
 */
export function joinEscort(
  pilot: PilotAccount,
  fleetIds: readonly string[],
  currentDay?: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: JoinEscortOptions
): JoinEscortResult {
  const cfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(cfg.commander);
  if (!cfg.switchOn || !cmdrCfg.switchOn) {
    return { ok: false, reason: 'disabled', pilot, results: [] };
  }

  let curPilot = syncCapitalFleetPoolForCapGrowth(pilot, cfg);
  const today = Math.max(
    0,
    Math.floor(currentDay ?? curPilot.worldClock?.worldDay ?? 0)
  );
  const effectiveAdminCfg: Partial<AdminConfig> = {
    ...(adminConfig ?? {}),
    fleets: cfg,
  };
  const prioMap = getCommanderOrderPriorityMap(effectiveAdminCfg);
  const orderKind: CommanderOrderKind = opts?.orderKind ?? 'escort';
  const defaultPriority = prioMap[orderKind];
  const orderPriority =
    opts?.priority !== undefined
      ? clampInt(opts.priority, defaultPriority, 1, 10)
      : defaultPriority;

  const commanderPos = getCommanderPosition(curPilot, effectiveAdminCfg);
  const results: JoinEscortFleetResult[] = [];

  for (const fleetId of fleetIds) {
    const found = findFleetInState(curPilot.fleets!, fleetId);
    if (!found) {
      results.push({ fleetId, ok: false, reason: 'not_found' });
      continue;
    }
    const fleet = found.fleet;
    if (found.faction !== 'ally' || !isCommanderFleet(fleet)) {
      results.push({ fleetId, ok: false, reason: 'wrong_kind' });
      continue;
    }
    if (fleet.status === 'escort') {
      results.push({ fleetId, ok: false, reason: 'already_escort' });
      continue;
    }
    if (fleet.status === 'joining') {
      results.push({ fleetId, ok: false, reason: 'joining' });
      continue;
    }
    if (fleet.status === 'in_battle') {
      results.push({ fleetId, ok: false, reason: 'in_battle' });
      continue;
    }
    if (fleet.status === 'moving') {
      results.push({ fleetId, ok: false, reason: 'already_moving' });
      continue;
    }
    if (fleet.flagshipChangeUntil !== undefined) {
      results.push({ fleetId, ok: false, reason: 'changing_flagship' });
      continue;
    }

    // CMDR-1e ITEM 1: Priority check
    if (!opts?.bypassPriorityCheck) {
      const eff = getEffectiveCommanderFleetPriority(
        curPilot,
        fleet,
        effectiveAdminCfg
      );
      if (orderPriority > eff.priority) {
        const pendingOrder: CommanderPendingOrder = {
          action: 'joinEscort',
          kind: orderKind,
          priority: orderPriority,
          day: today,
        };
        const queuedBaseId = fleet.locationId || undefined;
        const queuedBaseName = queuedBaseId
          ? getFleetSectorDisplayName(queuedBaseId, 'vi')
          : undefined;
        const upd = updateFleetInPilot(curPilot, 'ally', fleetId, (f) => ({
          ...f,
          pendingOrder,
        }));
        curPilot = upd.pilot;
        results.push({
          fleetId,
          ok: false,
          reason: 'queued',
          fleet: upd.fleet,
          ...(queuedBaseId ? { queuedBaseId, queuedBaseName } : {}),
        });
        continue;
      }
    }

    if (!commanderPos) {
      results.push({ fleetId, ok: false, reason: 'no_route' });
      continue;
    }

    const route = computeRoute(
      curPilot,
      'ally',
      fleet.locationId,
      commanderPos,
      fleet,
      effectiveAdminCfg
    );
    if (!route) {
      results.push({ fleetId, ok: false, reason: 'no_route' });
      continue;
    }

    const days = Math.max(
      cmdrCfg.joinDaysMin,
      Math.min(cmdrCfg.joinDaysMax, Math.ceil(route.totalDays))
    );
    const etaDay = today + days;
    const upd = updateFleetInPilot(curPilot, 'ally', fleetId, (f) => ({
      ...f,
      status: 'joining',
      moveStartDay: today,
      etaDay,
      targetId: undefined,
      route: undefined,
      currentLegIndex: undefined,
      legStartDay: undefined,
      orderedBy: undefined,
      recallHomeAfterLeg: undefined,
      currentOrder: {
        kind: orderKind,
        priority: orderPriority,
        day: today,
      },
      pendingOrder: undefined,
      blockedBy: undefined,
      finalGoal: undefined,
      lastOpenRoadAttackDay: undefined,
    }));
    curPilot = upd.pilot;
    if (fleet.locationId !== commanderPos) {
      curPilot = endCommanderLoansForFleet(
        curPilot,
        fleetId,
        today,
        'join_escort',
        cfg.fleetLogSize
      );
    }
    results.push({
      fleetId,
      ok: true,
      days,
      etaDay,
      fleet: upd.fleet,
    });
  }

  const allOk = results.length > 0 && results.every((r) => r.ok);
  const singleFail =
    results.length === 1 && !results[0].ok ? results[0] : undefined;
  return {
    ok: allOk,
    ...(singleFail ? { reason: singleFail.reason } : {}),
    ...(singleFail?.queuedBaseId
      ? {
          queuedBaseId: singleFail.queuedBaseId,
          queuedBaseName: singleFail.queuedBaseName,
        }
      : {}),
    pilot: curPilot,
    results,
  };
}

/**
 * CMDR-1b ITEM 3: Removes an `'escort'` commander fleet from the escort group, sets its
 * starting base to `getCommanderPosition(pilot)`, and routes it to `targetSectorId` via `orderMove`.
 * Refused with `'escort_min'` if `escort + joining` would drop below `min(escortMin, total)`.
 */
export function leaveEscort(
  pilot: PilotAccount,
  fleetId: string,
  targetSectorId: string,
  role: FleetRole,
  currentDay?: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: FleetOrderOptions
): FleetActionResult {
  const cfg = sanitizeFleetsConfig(
    adminConfig?.fleets ?? opts?.adminConfig?.fleets
  );
  const cmdrCfg = sanitizeCommanderFleetsConfig(cfg.commander);
  const synced = syncCapitalFleetPoolForCapGrowth(pilot, cfg);
  const found = findFleetInState(synced.fleets!, fleetId);
  if (!found) return { ok: false, reason: 'not_found', pilot: synced };
  const fleet = found.fleet;
  if (found.faction !== 'ally' || !isCommanderFleet(fleet)) {
    return { ok: false, reason: 'wrong_kind', pilot: synced };
  }
  if (fleet.status === 'joining') {
    return { ok: false, reason: 'joining', pilot: synced };
  }
  if (fleet.status !== 'escort') {
    return { ok: false, reason: 'not_escort', pilot: synced };
  }
  if (fleet.flagshipChangeUntil !== undefined) {
    return { ok: false, reason: 'changing_flagship', pilot: synced };
  }

  const cmdrFleets = getCommanderFleets(synced.fleets!.ally);
  const minRequired = Math.min(cmdrCfg.escortMin, cmdrFleets.length);
  const escortOrJoiningCount = cmdrFleets.filter(
    (f) =>
      f.status === 'escort' ||
      f.status === 'joining' ||
      (f.status === 'in_battle' && f.preBattleStatus === 'escort')
  ).length;
  if (escortOrJoiningCount - 1 < minRequired) {
    return { ok: false, reason: 'escort_min', pilot: synced };
  }

  const effectiveAdminCfg: Partial<AdminConfig> = {
    ...(opts?.adminConfig ?? {}),
    ...(adminConfig ?? {}),
    fleets: cfg,
  };
  const startPos = getCommanderPosition(synced, effectiveAdminCfg);
  if (!startPos) {
    return { ok: false, reason: 'unreachable', pilot: synced };
  }
  const capitalId = getCapitalSectorIdForFaction(synced, 'ally');
  const staged = updateFleetInPilot(synced, 'ally', fleetId, (f) => ({
    ...f,
    locationId: startPos,
    status: startPos === capitalId ? 'capital' : 'at_base',
  }));
  const moveRes = orderMove(
    staged.pilot,
    fleetId,
    targetSectorId,
    role,
    currentDay,
    cfg,
    {
      ...opts,
      adminConfig: effectiveAdminCfg,
      bypassPriorityCheck: true,
      orderAction: opts?.orderAction ?? 'leaveEscort',
    }
  );
  if (!moveRes.ok) {
    return {
      ok: false,
      reason: moveRes.reason,
      pilot: synced,
      ...(moveRes.queuedBaseId
        ? {
            queuedBaseId: moveRes.queuedBaseId,
            queuedBaseName: moveRes.queuedBaseName,
          }
        : {}),
    };
  }

  const nextOrder =
    moveRes.pilot.cmdrEscortOrder !== undefined
      ? moveRes.pilot.cmdrEscortOrder.filter((id) => id !== fleetId)
      : undefined;
  return {
    ok: true,
    fleet: moveRes.fleet,
    pilot: {
      ...moveRes.pilot,
      ...(nextOrder !== undefined ? { cmdrEscortOrder: nextOrder } : {}),
    },
  };
}

/**
 * CMDR-1b ITEM 3 (Daily): If `escort + joining < min(escortMin, total)`,
 * idle commander fleets waiting at the capital join automatically in list order.
 * Fleets sent elsewhere (`at_base` / `moving`) are never pulled back.
 */
export function runDailyCommanderEscortRefill(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  const cfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(cfg.commander);
  if (!cfg.switchOn || !cmdrCfg.switchOn || !pilot.fleets) {
    return pilot;
  }
  const cmdrFleets = getCommanderFleets(pilot.fleets.ally).filter(
    (f) => !f.detachedFrom
  );
  const minRequired = Math.min(cmdrCfg.escortMin, cmdrFleets.length);
  if (minRequired <= 0) return pilot;

  const escortOrJoiningCount = cmdrFleets.filter(
    (f) =>
      f.status === 'escort' ||
      f.status === 'joining' ||
      (f.status === 'in_battle' && f.preBattleStatus === 'escort')
  ).length;
  let deficit = minRequired - escortOrJoiningCount;
  if (deficit <= 0) return pilot;

  const waitingAtCapital = cmdrFleets.filter(
    (f) => f.status === 'capital' && f.flagshipChangeUntil === undefined
  );
  if (waitingAtCapital.length === 0) return pilot;

  let curPilot = pilot;
  const effectiveAdminCfg: Partial<AdminConfig> = {
    ...(adminConfig ?? {}),
    fleets: cfg,
  };
  for (const fleet of waitingAtCapital) {
    if (deficit <= 0) break;
    const res = joinEscort(curPilot, [fleet.id], currentDay, effectiveAdminCfg);
    if (res.ok) {
      curPilot = res.pilot;
      deficit -= 1;
    }
  }
  return curPilot;
}

export interface TickFleetsResult {
  pilot: PilotAccount;
  news: WorldNewsEntry[];
}

/**
 * Daily world tick for all fleets (with emitted WorldNews entries for enemy reinforcements):
 * 1. Syncs capital pool cap growth (free reserve increase when capital MK rises).
 * 2. Recovers repaired/rested GEAR in each fleet's pool (BR-11).
 * 3. Completes finished flagship changes (`day >= flagshipChangeUntil`).
 * 4. Steps BR-19 multi-leg movement routes, re-routing when a base ahead is captured
 *    (or halting at the last own base with "Mất đường hành quân, dừng tại <căn cứ>"),
 *    and settles arrivals + enemy reinforcement WorldNews.
 */
export function tickFleetsForDayWithEvents(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: { skipWorldNewsAppend?: boolean }
): TickFleetsResult {
  const cfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const synced = syncCapitalFleetPoolForCapGrowth(pilot, cfg);
  const state = synced.fleets;
  if (!state) return { pilot: synced, news: [] };

  const rawDay = Math.max(0, Number.isFinite(currentDay) ? currentDay : 0);
  const safeDay = Math.floor(rawDay);
  let changed = synced !== pilot;
  const nextReserve = { ...state.reserve };
  const newLogEntries: FleetLogEntry[] = [];
  const emittedNews: WorldNewsEntry[] = [];
  const effectiveAdminCfg: Partial<AdminConfig> = {
    ...(adminConfig ?? {}),
    fleets: cfg,
  };

  const intelCheckPilot: PilotAccount = {
    ...synced,
    worldClock: synced.worldClock
      ? { ...synced.worldClock, worldDay: safeDay }
      : {
          worldDay: safeDay,
          lastTickAt: null,
          speedMode: 'normal',
          secondsPerDay: 300,
          paused: false,
        },
  };
  const enemyNationName =
    synced.enemyFaction?.name?.trim() ||
    getEnemyNationName(undefined, undefined, getActiveMap()) ||
    'Đế chế Void';

  const emitArrival = (faction: FleetFaction, arrivedFleet: Fleet, finalLoc: string) => {
    const baseVi = getFleetSectorDisplayName(finalLoc, 'vi');
    const baseEn = getFleetSectorDisplayName(finalLoc, 'en');
    const roleVi = getFleetRoleLabel(arrivedFleet.role, 'vi');
    const roleEn = getFleetRoleLabel(arrivedFleet.role, 'en');
    newLogEntries.push({
      day: safeDay,
      faction,
      fleetId: arrivedFleet.id,
      kind: 'arrive',
      params: {
        fleetName: arrivedFleet.name,
        sectorId: finalLoc,
        baseNameVi: baseVi,
        baseNameEn: baseEn,
        role: arrivedFleet.role,
      },
      textVi: `${arrivedFleet.name} đã đến ${baseVi} (${roleVi})`,
      textEn: `${arrivedFleet.name} arrived at ${baseEn} (${roleEn})`,
    });

    // BR-18b ITEM 3 + BR-20 Bóng ma: Enemy fleet arrives at an enemy base -> news kind 'fleet' if intel >= 1 and not hidden by Bóng ma (< intel 3)
    if (
      faction === 'enemy' &&
      finalLoc.length > 0 &&
      getSectorFaction(synced, finalLoc) === 'hostile'
    ) {
      const arrivalIntel = getEnemyIntelLevel(intelCheckPilot, finalLoc);
      if (
        arrivalIntel >= 1 &&
        !isFleetMovementHiddenByAdmiral(
          arrivedFleet,
          intelCheckPilot,
          arrivalIntel,
          adminConfig?.admirals
        )
      ) {
        emittedNews.push({
          day: safeDay,
          kind: 'fleet',
          sectorId: finalLoc,
          params: {
            type: 'enemy_reinforce',
            nationVi: enemyNationName,
            nationEn: enemyNationName,
            fleetId: arrivedFleet.id,
            fleetName: arrivedFleet.name,
          },
        });
      }
    }
  };

  const clearRouteFields = (
    fleetObj: Fleet,
    finalLoc: string,
    capitalId: string | null
  ): Fleet => ({
    ...fleetObj,
    locationId: finalLoc,
    status: finalLoc === capitalId ? 'capital' : 'at_base',
    targetId: undefined,
    etaDay: undefined,
    route: undefined,
    currentLegIndex: undefined,
    legStartDay: undefined,
    moveStartDay: undefined,
    orderedBy: undefined,
    recallHomeAfterLeg: undefined,
    travelTotalHours: undefined,
    travelSavedHours: undefined,
    travelStartWorldDay: undefined,
    etaWorldDay: undefined,
  });

  const joinedEscortIds: string[] = [];

  const processFaction = (faction: FleetFaction): Fleet[] => {
    const capitalId = getCapitalSectorIdForFaction(synced, faction);
    const ownBaseFaction: BaseFaction = faction === 'ally' ? 'allied' : 'hostile';
    return state[faction].map((fleet) => {
      let next = fleet;

      // 1. BR-11 daily pool recovery
      const recoveredPool = recoverPoolForDay(next.pool, safeDay);
      if (recoveredPool !== next.pool) {
        next = { ...next, pool: recoveredPool };
        changed = true;
      }

      // 2. Flagship change completion
      if (
        next.flagshipChangeUntil !== undefined &&
        safeDay >= next.flagshipChangeUntil
      ) {
        const nextFlagship = next.pendingFlagship ?? next.flagship;
        const nextCap = getFleetGearCap(
          { ...next, flagship: nextFlagship },
          cfg
        );
        let nextPool = next.pool;
        if (!isCommanderFleet(next)) {
          const overflow = Math.max(0, fleetTotalGear(next) - nextCap);
          if (overflow > 0 && nextPool.ready > 0) {
            const returnToReserve = Math.min(nextPool.ready, overflow);
            nextPool = { ...nextPool, ready: nextPool.ready - returnToReserve };
            nextReserve[faction] += returnToReserve;
          }
        }
        next = {
          ...next,
          flagship: nextFlagship,
          pool: nextPool,
          flagshipChangeUntil: undefined,
          pendingFlagship: undefined,
        };
        if (next.command) {
          next = reconcileFleetCommandSeats(next, cfg.ranks);
        }
        changed = true;
      }

      // 2b. CMDR-1f ITEM 5: Clear arrived leader transfers ("đang điều chuyển")
      if (next.command?.transit && next.command.transit.length > 0) {
        const stillInTransit = next.command.transit.filter(
          (t) => safeDay < t.arriveDay
        );
        if (stillInTransit.length !== next.command.transit.length) {
          const nextCmd: FleetCommandState = {
            vices: next.command.vices,
            officers: next.command.officers,
            reserve: next.command.reserve,
            ...(stillInTransit.length > 0 ? { transit: stillInTransit } : {}),
          };
          next = { ...next, command: nextCmd };
          changed = true;
        }
      }

      // 2b. CMDR-1b ITEM 3: Joining escort arrival (no route, no re-route)
      if (next.status === 'joining') {
        if (next.etaDay !== undefined && safeDay >= next.etaDay) {
          next = {
            ...next,
            status: 'escort',
            locationId: '',
            targetId: undefined,
            etaDay: undefined,
            route: undefined,
            currentLegIndex: undefined,
            legStartDay: undefined,
            moveStartDay: undefined,
            orderedBy: undefined,
            recallHomeAfterLeg: undefined,
          };
          if (faction === 'ally') {
            joinedEscortIds.push(next.id);
          }
          changed = true;
          newLogEntries.push({
            day: safeDay,
            faction,
            fleetId: next.id,
            kind: 'arrive',
            params: {
              action: 'join_escort',
              fleetName: next.name,
            },
            textVi: `${next.name} đã gia nhập đoàn hộ vệ`,
            textEn: `${next.name} joined the escort group`,
          });
        }
        return next;
      }

      // 2c. The base under a parked fleet changed hands: nobody stays behind, it falls back home
      if (
        next.status === 'at_base' &&
        capitalId &&
        next.locationId &&
        getSectorFaction(synced, next.locationId) !== ownBaseFaction
      ) {
        next = clearRouteFields(next, capitalId, capitalId);
        changed = true;
        emitArrival(faction, next, capitalId);
      }

      // 3. Movement progression (BR-19 multi-leg route + captured-base re-route)
      if (next.status === 'moving') {
        if (Array.isArray(next.route) && next.route.length > 0) {
          let route = next.route;
          let legIdx = Math.max(
            0,
            Math.min(route.length - 1, next.currentLegIndex ?? 0)
          );
          let legStart = next.legStartDay ?? next.moveStartDay ?? safeDay;
          let locationId = next.locationId;
          let targetId = next.targetId ?? route[route.length - 1].to;
          let etaDay =
            next.etaDay ??
            legStart + route.slice(legIdx).reduce((s, l) => s + l.days, 0);
          let recallHomeAfterLeg = next.recallHomeAfterLeg;
          let legChanged = false;

          // 3a. Advance completed legs whose destination is still owned
          if (
            typeof next.etaWorldDay === 'number' &&
            Number.isFinite(next.etaWorldDay)
          ) {
            const startW =
              typeof next.travelStartWorldDay === 'number' &&
              Number.isFinite(next.travelStartWorldDay)
                ? next.travelStartWorldDay
                : next.moveStartDay ?? legStart;
            const totalBaseDays = Math.max(
              1,
              route.reduce((s, l) => s + l.days, 0)
            );
            const totalSpanDays = Math.max(0, next.etaWorldDay - startW);
            const elapsedBaseDays =
              rawDay >= next.etaWorldDay - 1e-9
                ? totalBaseDays
                : totalSpanDays > 0
                  ? ((rawDay - startW) / totalSpanDays) * totalBaseDays
                  : totalBaseDays;
            let accBaseDays = route
              .slice(0, legIdx)
              .reduce((s, l) => s + l.days, 0);
            while (legIdx < route.length) {
              const leg = route[legIdx];
              const legBaseEnd = accBaseDays + leg.days;
              if (elapsedBaseDays + 1e-9 < legBaseEnd) break;
              if (getSectorFaction(synced, leg.to) !== ownBaseFaction) break;
              accBaseDays = legBaseEnd;
              locationId = leg.to;
              legIdx += 1;
              legChanged = true;
            }
          } else {
            while (legIdx < route.length) {
              const leg = route[legIdx];
              const legFinish = legStart + leg.days;
              if (safeDay < legFinish) break;
              if (getSectorFaction(synced, leg.to) !== ownBaseFaction) break;
              legStart = legFinish;
              locationId = leg.to;
              legIdx += 1;
              legChanged = true;
            }
          }

          // 3b. All legs finished
          if (legIdx >= route.length) {
            if (recallHomeAfterLeg && capitalId && locationId !== capitalId) {
              const homeRoute = computeRoute(
                synced,
                faction,
                locationId,
                capitalId,
                next,
                effectiveAdminCfg
              );
              if (homeRoute && homeRoute.legs.length > 0) {
                next = {
                  ...next,
                  locationId,
                  targetId: capitalId,
                  route: homeRoute.legs,
                  currentLegIndex: 0,
                  legStartDay: safeDay,
                  etaDay: safeDay + homeRoute.totalDays,
                  recallHomeAfterLeg: undefined,
                };
                changed = true;
                return next;
              }
              const stopLoc =
                getSectorFaction(synced, locationId) === ownBaseFaction
                  ? locationId
                  : capitalId;
              next = clearRouteFields(next, stopLoc, capitalId);
              changed = true;
              newLogEntries.push(
                makeLostRouteLogEntry(safeDay, faction, next, stopLoc)
              );
              return next;
            }

            const finalLoc =
              getSectorFaction(synced, locationId) === ownBaseFaction
                ? locationId
                : capitalId ?? locationId;
            next = clearRouteFields(next, finalLoc, capitalId);
            if (
              faction === 'ally' &&
              isCommanderFleet(next) &&
              finalLoc === capitalId &&
              next.role === 'reserve' &&
              next.currentOrder?.kind !== 'openRoad'
            ) {
              const prioMap = getCommanderOrderPriorityMap(effectiveAdminCfg);
              next = {
                ...next,
                currentOrder: {
                  kind: 'wait',
                  priority: prioMap.wait,
                  day: safeDay,
                },
              };
            }
            changed = true;
            emitArrival(faction, next, finalLoc);
            return next;
          }

          // 3c. Check if any remaining leg's destination was captured before we pass it
          const remainingLegs = route.slice(legIdx);
          const hasCapturedAhead = remainingLegs.some(
            (l) => getSectorFaction(synced, l.to) !== ownBaseFaction
          );
          if (hasCapturedAhead) {
            legChanged = true;
            const curLeg = route[legIdx];
            const curToOwned =
              getSectorFaction(synced, curLeg.to) === ownBaseFaction;
            const curFromOwned =
              getSectorFaction(synced, curLeg.from) === ownBaseFaction;
            let rerouted = false;

            if (curToOwned) {
              const tail = computeRoute(
                synced,
                faction,
                curLeg.to,
                targetId,
                next,
                effectiveAdminCfg
              );
              if (tail) {
                route = [curLeg, ...tail.legs];
                legIdx = 0;
                etaDay = legStart + curLeg.days + tail.totalDays;
                rerouted = true;
              }
            }

            if (!rerouted && curFromOwned) {
              const fresh = computeRoute(
                synced,
                faction,
                curLeg.from,
                targetId,
                next,
                effectiveAdminCfg
              );
              if (fresh && fresh.legs.length > 0) {
                route = fresh.legs;
                legIdx = 0;
                legStart = safeDay;
                locationId = curLeg.from;
                etaDay = safeDay + fresh.totalDays;
                rerouted = true;
              }
            }

            if (!rerouted) {
              const stopLoc = curFromOwned
                ? curLeg.from
                : getSectorFaction(synced, locationId) === ownBaseFaction
                  ? locationId
                  : capitalId ?? locationId;
              // CMDR-1e ITEM 2: Mid-flight cut-off fallback for commander fleets
              if (faction === 'ally' && isCommanderFleet(next)) {
                const origGoalId = next.finalGoal?.targetId ?? targetId;
                const blockPlan = findBlockedRoadPlan(
                  synced,
                  stopLoc,
                  origGoalId,
                  next,
                  effectiveAdminCfg
                );
                if (blockPlan) {
                  const prioMap =
                    getCommanderOrderPriorityMap(effectiveAdminCfg);
                  const origKind =
                    next.finalGoal?.kind ??
                    (next.currentOrder && next.currentOrder.kind !== 'openRoad'
                      ? next.currentOrder.kind
                      : roleToCommanderOrderKind(next.role));
                  const origPrio =
                    next.finalGoal?.priority ??
                    (next.currentOrder && next.currentOrder.kind !== 'openRoad'
                      ? next.currentOrder.priority
                      : prioMap[origKind]);
                  const finalGoal: CommanderFinalGoal = next.finalGoal ?? {
                    action: 'move',
                    kind: origKind,
                    priority: origPrio,
                    day: safeDay,
                    targetId: origGoalId,
                    role: next.role,
                  };
                  const openOrder: CommanderFleetOrder = {
                    kind: 'openRoad',
                    priority: Math.min(finalGoal.priority, prioMap.openRoad),
                    day: safeDay,
                  };
                  const blockBaseVi = getFleetSectorDisplayName(
                    blockPlan.blockBaseId,
                    'vi'
                  );
                  const blockBaseEn = getFleetSectorDisplayName(
                    blockPlan.blockBaseId,
                    'en'
                  );
                  const blockerVi = getFleetSectorDisplayName(
                    blockPlan.blockedBy,
                    'vi'
                  );
                  const blockerEn = getFleetSectorDisplayName(
                    blockPlan.blockedBy,
                    'en'
                  );
                  const goalVi = getFleetSectorDisplayName(origGoalId, 'vi');
                  const goalEn = getFleetSectorDisplayName(origGoalId, 'en');
                  newLogEntries.push({
                    day: safeDay,
                    faction: 'ally',
                    fleetId: next.id,
                    kind: 'order_auto',
                    params: {
                      openRoad: true,
                      fleetName: next.name,
                      blockBaseId: blockPlan.blockBaseId,
                      blockedBy: blockPlan.blockedBy,
                      goalId: origGoalId,
                    },
                    textVi: `Đường tới ${goalVi} bị ${blockerVi} chặn — ${next.name} giữ ${blockBaseVi} để mở đường`,
                    textEn: `Road to ${goalEn} blocked by ${blockerEn} — ${next.name} holds ${blockBaseEn} to open the road`,
                  });
                  changed = true;
                  if (blockPlan.route.legs.length === 0) {
                    next = {
                      ...clearRouteFields(next, blockPlan.blockBaseId, capitalId),
                      role: 'defend',
                      currentOrder: openOrder,
                      blockedBy: blockPlan.blockedBy,
                      finalGoal,
                    };
                    return next;
                  }
                  next = {
                    ...next,
                    role: 'defend',
                    status: 'moving',
                    locationId: stopLoc,
                    targetId: blockPlan.blockBaseId,
                    route: blockPlan.route.legs,
                    currentLegIndex: 0,
                    legStartDay: safeDay,
                    moveStartDay: safeDay,
                    etaDay: safeDay + blockPlan.route.totalDays,
                    recallHomeAfterLeg: undefined,
                    currentOrder: openOrder,
                    blockedBy: blockPlan.blockedBy,
                    finalGoal,
                  };
                  return next;
                }
              }
              next = clearRouteFields(next, stopLoc, capitalId);
              changed = true;
              newLogEntries.push(
                makeLostRouteLogEntry(safeDay, faction, next, stopLoc)
              );
              return next;
            }
          }

          if (legChanged) {
            next = {
              ...next,
              locationId,
              targetId,
              etaDay,
              route,
              currentLegIndex: legIdx,
              legStartDay: legStart,
              ...(recallHomeAfterLeg !== undefined
                ? { recallHomeAfterLeg }
                : { recallHomeAfterLeg: undefined }),
            };
            changed = true;
          }
        } else if (next.etaDay !== undefined && safeDay >= next.etaDay) {
          // Legacy moving fleet without a stored route array
          const dest = next.targetId ?? capitalId ?? next.locationId;
          const destStillOwned =
            dest.length > 0 && getSectorFaction(synced, dest) === ownBaseFaction;
          const finalLoc = destStillOwned ? dest : capitalId ?? next.locationId;
          next = clearRouteFields(next, finalLoc, capitalId);
          changed = true;
          emitArrival(faction, next, finalLoc);
        }
      }

      return next;
    });
  };

  const nextAlly = processFaction('ally');
  const nextEnemy = processFaction('enemy');

  let nextPilot: PilotAccount;
  if (!changed && newLogEntries.length === 0 && emittedNews.length === 0) {
    nextPilot = pilot;
  } else {
    let nextEscortOrder = synced.cmdrEscortOrder;
    if (joinedEscortIds.length > 0) {
      const baseOrder = Array.isArray(synced.cmdrEscortOrder)
        ? [...synced.cmdrEscortOrder]
        : nextAlly
            .filter(
              (f) =>
                isCommanderFleet(f) &&
                f.status === 'escort' &&
                !joinedEscortIds.includes(f.id)
            )
            .map((f) => f.id);
      for (const id of joinedEscortIds) {
        if (!baseOrder.includes(id)) {
          baseOrder.push(id);
        }
      }
      nextEscortOrder = baseOrder;
    }

    nextPilot = {
      ...synced,
      ...(nextEscortOrder !== undefined
        ? { cmdrEscortOrder: nextEscortOrder }
        : {}),
      fleets: {
        ...state,
        ally: nextAlly,
        enemy: nextEnemy,
        reserve: nextReserve,
      },
      ...(newLogEntries.length > 0
        ? {
            fleetLog: appendFleetLog(
              synced.fleetLog,
              newLogEntries,
              cfg.fleetLogSize
            ),
          }
        : {}),
    };

    if (!opts?.skipWorldNewsAppend && emittedNews.length > 0) {
      const newsCap = Math.max(
        0,
        Math.floor(adminConfig?.baseLife?.newsSize ?? 120)
      );
      const combined = [...(nextPilot.worldNews ?? []), ...emittedNews];
      nextPilot = {
        ...nextPilot,
        worldNews:
          newsCap === 0
            ? []
            : combined.length > newsCap
              ? combined.slice(combined.length - newsCap)
              : combined,
      };
    }
  }

  // CMDR-1b ITEM 3 (Daily): auto-refill escort from idle capital commander fleets if below min
  nextPilot = runDailyCommanderEscortRefill(nextPilot, safeDay, effectiveAdminCfg);

  // CMDR-1f ITEM 4 (Daily): step detachment returnDay triggers and arrival merges
  const detHook = getDetachmentDailyTickHook();
  if (detHook) {
    nextPilot = detHook(nextPilot, safeDay, effectiveAdminCfg);
  }

  // CMDR-1g ITEM 3/5 (Daily): step task force pending launches, gathering->active, leader fallback, and days expiry
  const tfHook = getTaskForceDailyTickHook();
  if (tfHook) {
    nextPilot = tfHook(nextPilot, safeDay, effectiveAdminCfg);
  }

  // SEC-ALL A7: Clean up secretaries whose seat was removed or fleet was lost
  nextPilot = pruneOrphanSecretaries(nextPilot);

  return { pilot: nextPilot, news: emittedNews };
}

export function tickFleetsForDay(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  return tickFleetsForDayWithEvents(pilot, currentDay, adminConfig).pilot;
}

// ---------------------------------------------------------------------------
// ITEM 3: Battle Participation & Post-Battle Settlement Helpers
// ---------------------------------------------------------------------------

/**
 * Returns fleets of `faction` stationed at `sectorId` that can join battle force commit:
 * - status must be 'at_base' OR 'capital' (moving / in_battle fleets NEVER fight).
 */
export function getEligibleFleetsForSector(
  pilot: Pick<PilotAccount, 'baseStates' | 'fleets'> & {
    taskForces?: PilotAccount['taskForces'];
  },
  faction: FleetFaction,
  sectorId: string,
  rawCfg?: Partial<FleetsConfig> | null
): Fleet[] {
  const cfg = sanitizeFleetsConfig(rawCfg);
  if (!cfg.switchOn) return [];
  const list = pilot.fleets?.[faction];
  if (!Array.isArray(list) || list.length === 0) return [];
  return list.filter(
    (f) =>
      f.locationId === sectorId &&
      (f.status === 'at_base' || f.status === 'capital') &&
      Math.max(0, Math.floor(f.pool.ready)) > 0 &&
      !(faction === 'ally' && isFleetWaitingInGatheringTaskForce(pilot, f))
  );
}

export function findFleetById(
  pilot: Pick<PilotAccount, 'fleets'> | null | undefined,
  fleetId: string | null | undefined
): Fleet | null {
  if (!pilot?.fleets || !fleetId) return null;
  return (
    pilot.fleets.ally.find((f) => f.id === fleetId) ??
    pilot.fleets.enemy.find((f) => f.id === fleetId) ??
    null
  );
}

/**
 * Marks participating fleets as `'in_battle'` while preserving their pre-battle status
 * (`'capital'` or `'at_base'`) so battle end restores it accurately.
 */
export function markFleetsInBattle(
  pilot: PilotAccount,
  fleetIds: readonly string[]
): PilotAccount {
  if (!pilot.fleets || fleetIds.length === 0) return pilot;
  const idSet = new Set(fleetIds);
  let changed = false;

  const markList = (list: Fleet[]): Fleet[] =>
    list.map((f) => {
      if (!idSet.has(f.id)) return f;
      if (
        f.status !== 'capital' &&
        f.status !== 'at_base' &&
        f.status !== 'escort'
      ) {
        return f;
      }
      changed = true;
      return {
        ...f,
        preBattleStatus: f.status,
        status: 'in_battle',
      };
    });

  const nextAlly = markList(pilot.fleets.ally);
  const nextEnemy = markList(pilot.fleets.enemy);
  if (!changed) return pilot;
  return {
    ...pilot,
    fleets: {
      ...pilot.fleets,
      ally: nextAlly,
      enemy: nextEnemy,
    },
  };
}

/**
 * A battle is not saved, but fleet status is. After a page reload in the middle of
 * a battle the fleets stayed 'in_battle' for ever: put them back where they were.
 */
export function releaseFleetsWithoutBattle(pilot: PilotAccount): PilotAccount {
  const all = pilot.fleets ? [...pilot.fleets.ally, ...pilot.fleets.enemy] : [];
  if (!pilot.fleets || !all.some((f) => f.status === 'in_battle')) return pilot;
  const fix = (faction: FleetFaction, list: Fleet[]): Fleet[] => {
    const capitalId = getCapitalSectorIdForFaction(pilot, faction);
    return list.map((f) =>
      f.status === 'in_battle'
        ? {
            ...f,
            status:
              f.preBattleStatus ?? (f.locationId === capitalId ? 'capital' : 'at_base'),
            preBattleStatus: undefined,
          }
        : f
    );
  };
  return {
    ...pilot,
    fleets: {
      ...pilot.fleets,
      ally: fix('ally', pilot.fleets.ally),
      enemy: fix('enemy', pilot.fleets.enemy),
    },
  };
}

export interface FleetBattleLossSummary {
  pilot: PilotAccount;
  damagedByFleetId: Record<string, number>;
}

/**
 * Settles fleet status (`in_battle` -> restored `'capital'`/`'at_base'`) and records
 * destroyed fleet GEAR into each fleet's own BR-11 pool (carrier `repairSpeedPct` shortens repair).
 */
export interface ManualBattleFleetLogMeta {
  won: boolean;
  battleType: FleetBattleType;
  cr: number;
  wp: number;
  exp: number;
  isManual?: boolean;
}

export function settlePostBattleFleetLosses(
  pilot: PilotAccount,
  units: readonly CombatUnit[],
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  fleetIdsInBattle?: readonly string[],
  battleSectorId?: string | null,
  battleMeta?: ManualBattleFleetLogMeta | null
): FleetBattleLossSummary {
  if (!pilot.fleets) {
    return { pilot, damagedByFleetId: {} };
  }
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const recoveryCfg = sanitizeGearRecoveryConfig(adminConfig?.gearRecovery);
  const safeDay = Math.max(0, Math.floor(currentDay));
  const cleanBattleSectorId =
    typeof battleSectorId === 'string' && battleSectorId.trim().length > 0
      ? battleSectorId.trim()
      : '';

  const deadByFleet = new Map<string, number>();
  const unitCountByFleet = new Map<string, number>();
  const touchedFleetIds = new Set<string>(fleetIdsInBattle ?? []);
  for (const u of units) {
    if (u.forceGroup !== 'fleet' || !u.fleetId) continue;
    touchedFleetIds.add(u.fleetId);
    unitCountByFleet.set(
      u.fleetId,
      (unitCountByFleet.get(u.fleetId) ?? 0) + 1
    );
    if (!u.alive) {
      deadByFleet.set(u.fleetId, (deadByFleet.get(u.fleetId) ?? 0) + 1);
    }
  }

  if (touchedFleetIds.size === 0) {
    return { pilot, damagedByFleetId: {} };
  }

  // Split commander manual-battle rewards proportionally across participating Commander fleets (no double counting).
  const cmdrRewardByFleetId = new Map<
    string,
    { cr: number; wp: number; exp: number }
  >();
  if (battleMeta) {
    const participatingCmdr = pilot.fleets.ally.filter(
      (f) =>
        isCommanderFleet(f) &&
        (touchedFleetIds.has(f.id) || f.status === 'in_battle')
    );
    const splits = splitCommanderRewardsByWeight(
      participatingCmdr.map((f) => ({
        fleetId: f.id,
        weight: Math.max(1, unitCountByFleet.get(f.id) ?? 1),
      })),
      {
        cr: Math.max(0, Math.round(battleMeta.cr)),
        wp: Math.max(0, Math.round(battleMeta.wp)),
        exp: Math.max(0, Math.round(battleMeta.exp)),
      }
    );
    for (const s of splits) {
      cmdrRewardByFleetId.set(s.fleetId, { cr: s.cr, wp: s.wp, exp: s.exp });
    }
  }

  const damagedByFleetId: Record<string, number> = {};
  const battleLogs: FleetLogEntry[] = [];
  let changed = false;

  const settleList = (faction: FleetFaction, list: Fleet[]): Fleet[] => {
    const capitalId = getCapitalSectorIdForFaction(pilot, faction);
    const nationFaction: 'allied' | 'hostile' = faction === 'ally' ? 'allied' : 'hostile';
    const nationRepairPct = getSupportRepairTimePct(
      pilot,
      nationFaction,
      adminConfig?.nationBuffs
    );
    return list.map((fleet) => {
      if (!touchedFleetIds.has(fleet.id) && fleet.status !== 'in_battle') {
        return fleet;
      }
      const dead = deadByFleet.get(fleet.id) ?? 0;
      let nextPool = fleet.pool;

      if (dead > 0 && recoveryCfg.switchOn) {
        const fs = getFlagshipConfig(fleet.flagship, fleetsCfg);
        const admRecovery = getFleetRecoveryAdmiralMods(
          pilot,
          fleet,
          adminConfig?.admirals
        );
        const effectiveRepairDays = computeEffectiveGearRepairDays(
          recoveryCfg.repairDays,
          0,
          fs.repairSpeedPct + admRecovery.gearRepairSpeedPct,
          nationRepairPct,
          adminConfig?.nationBuffs
        );
        const effectiveRestDays = computeEffectivePilotRestDays(
          recoveryCfg.pilotRestDays,
          admRecovery.pilotRestPct,
          adminConfig?.nationBuffs
        );
        const repairUntilDay = safeDay + effectiveRepairDays;
        const restUntilDay = safeDay + effectiveRestDays;
        const res = recordDestroyedInPool(
          nextPool,
          dead,
          repairUntilDay,
          restUntilDay
        );
        if (res.affected > 0) {
          nextPool = res.pool;
          damagedByFleetId[fleet.id] = res.affected;
        }
      }

      const restoredStatus: FleetStatus =
        fleet.status === 'in_battle'
          ? fleet.preBattleStatus ??
            (fleet.locationId === capitalId ? 'capital' : 'at_base')
          : fleet.status;

      const losses = damagedByFleetId[fleet.id] ?? 0;
      const logSectorId = cleanBattleSectorId || fleet.locationId;
      const baseVi = getFleetSectorDisplayName(logSectorId, 'vi');
      const baseEn = getFleetSectorDisplayName(logSectorId, 'en');
      const cmdrShare =
        faction === 'ally' && isCommanderFleet(fleet) && battleMeta
          ? cmdrRewardByFleetId.get(fleet.id)
          : undefined;
      const tfMeta = cmdrShare
        ? resolveFleetTaskForceMeta(pilot, fleet.id)
        : {};
      const structuredBattle: FleetBattleRecord | undefined =
        cmdrShare && battleMeta
          ? {
              day: safeDay,
              fleetId: fleet.id,
              fleetName: fleet.name,
              ...tfMeta,
              baseId: logSectorId,
              battleType: sanitizeFleetBattleType(battleMeta.battleType),
              won: Boolean(battleMeta.won),
              cr: cmdrShare.cr,
              wp: cmdrShare.wp,
              exp: cmdrShare.exp,
            }
          : undefined;

      battleLogs.push({
        day: safeDay,
        faction,
        fleetId: fleet.id,
        kind: 'battle',
        params: {
          fleetName: fleet.name,
          sectorId: logSectorId,
          baseNameVi: baseVi,
          baseNameEn: baseEn,
          losses,
          ...(structuredBattle
            ? {
                won: structuredBattle.won,
                cmdrCr: structuredBattle.cr,
                cmdrWp: structuredBattle.wp,
                cmdrExp: structuredBattle.exp,
              }
            : { logPhase: 'losses' }),
        },
        textVi: `${fleet.name} tham chiến tại ${baseVi} (tổn thất ${losses} GEAR)`,
        textEn: `${fleet.name} fought at ${baseEn} (${losses} GEAR damaged)`,
        ...(structuredBattle ? { battle: structuredBattle } : {}),
      });

      changed = true;
      return {
        ...fleet,
        status: restoredStatus,
        preBattleStatus: undefined,
        pool: nextPool,
      };
    });
  };

  const nextAlly = settleList('ally', pilot.fleets.ally);
  const nextEnemy = settleList('enemy', pilot.fleets.enemy);
  if (!changed) {
    return { pilot, damagedByFleetId };
  }
  return {
    pilot: {
      ...pilot,
      fleets: {
        ...pilot.fleets,
        ally: nextAlly,
        enemy: nextEnemy,
      },
      ...(battleLogs.length > 0
        ? {
            fleetLog: appendFleetLog(
              pilot.fleetLog,
              battleLogs,
              fleetsCfg.fleetLogSize
            ),
          }
        : {}),
    },
    damagedByFleetId,
  };
}

// ---------------------------------------------------------------------------
// ITEM 4: Read Helpers for UI (BR-21)
// ---------------------------------------------------------------------------

const ROLE_LABEL_VI: Record<FleetRole, string> = {
  defend: 'Phòng thủ',
  assault: 'Tấn công',
  patrol: 'Tuần tra',
  pirate: 'Truy quét',
  reserve: 'Dự bị',
};

const ROLE_LABEL_EN: Record<FleetRole, string> = {
  defend: 'Defend',
  assault: 'Assault',
  patrol: 'Patrol',
  pirate: 'Pirate Hunt',
  reserve: 'Reserve',
};

export interface FleetViewRow {
  id: string;
  name: string;
  shortName: string;
  flagship: string;
  flagshipName: string;
  admiral: string | null;
  role: FleetRole;
  status: FleetStatus;
  statusText: string;
  deployedLabel: string | null;
  locationId: string;
  targetId?: string;
  etaDay?: number;
  ready: number;
  total: number;
  repairing: number;
  resting: number;
  missionPctLive: string;
  autoOrders: boolean;
  flagshipChangeUntil?: number;
}

export interface CapitalPoolView {
  faction: FleetFaction;
  capitalId: string | null;
  capitalMk: number;
  cap: number;
  allocCeiling: number;
  inFleets: number;
  reserve: number;
}

function getMissionColumnForRole(role: FleetRole): ForceCommitColumnId {
  if (role === 'assault') return 'assault';
  if (role === 'patrol') return 'patrol';
  if (role === 'pirate') return 'pirate';
  return 'defend';
}

export function getFleetView(
  pilot: PilotAccount,
  faction: FleetFaction,
  adminConfig?: Partial<AdminConfig> | null,
  lang: Language = 'vi',
  opts?: { kind?: 'national' | 'commander' | 'all' }
): FleetViewRow[] {
  const cfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const synced = syncCapitalFleetPoolForCapGrowth(pilot, cfg);
  const rawList = synced.fleets?.[faction] ?? [];
  const kindFilter = opts?.kind ?? 'national';
  const list =
    kindFilter === 'all'
      ? rawList
      : kindFilter === 'commander'
        ? getCommanderFleets(rawList)
        : getNationalFleets(rawList);
  const today = Math.max(0, Math.floor(synced.worldClock?.worldDay ?? 0));

  return list.map((fleet) => {
    const prefix = isCommanderFleet(fleet)
      ? 'CMDR-'
      : formatFleetNamePrefix(faction);
    const fs = getFlagshipConfig(fleet.flagship, cfg);
    const flagshipName = lang === 'en' ? fs.nameEn ?? fs.nameVi : fs.nameVi;
    const locNode = getMapNodeById(fleet.locationId);
    const locName = locNode?.name ?? fleet.locationId;
    const targetNode = fleet.targetId ? getMapNodeById(fleet.targetId) : undefined;
    const targetName = targetNode?.name ?? fleet.targetId ?? '';

    const readiness = getGroupReadiness(fleet.pool, { currentDay: today });
    const ready = readiness.ready;
    const total = readiness.total;
    const repairing = readiness.repairing;
    const resting = readiness.resting;

    let statusText: string;
    if (fleet.status === 'escort') {
      statusText =
        lang === 'en' ? 'Commander escort' : 'Đoàn hộ vệ chỉ huy';
    } else if (fleet.status === 'joining') {
      const daysLeft = Math.max(0, (fleet.etaDay ?? today) - today);
      statusText =
        lang === 'en'
          ? `Joining escort (${daysLeft}d left)`
          : `Đang gia nhập đoàn hộ vệ (còn ${daysLeft} ngày)`;
    } else if (fleet.status === 'capital') {
      statusText =
        lang === 'en' ? 'Stationed at capital' : 'Đóng quân tại thủ đô';
    } else if (fleet.status === 'moving') {
      const daysLeft = Math.max(0, (fleet.etaDay ?? today) - today);
      statusText =
        lang === 'en'
          ? `Moving → ${targetName} (${daysLeft}d left)`
          : `Đang hành quân → ${targetName} (còn ${daysLeft} ngày)`;
    } else if (fleet.status === 'in_battle') {
      statusText =
        lang === 'en'
          ? `In battle at ${locName}`
          : `Đang trong trận tại ${locName}`;
    } else {
      statusText =
        lang === 'en'
          ? `Stationed at ${locName}`
          : `Đang ở căn cứ ${locName}`;
    }

    const roleLabel =
      lang === 'en' ? ROLE_LABEL_EN[fleet.role] : ROLE_LABEL_VI[fleet.role];
    const deployedLabel =
      fleet.status === 'at_base'
        ? lang === 'en'
          ? `${roleLabel} Fleet ${prefix}${locName}`
          : `Hạm đội ${roleLabel.toLowerCase()} ${prefix}${locName}`
        : null;

    const col = getMissionColumnForRole(fleet.role);
    const pct = fleet.missionPct[col];
    const liveCount = Math.min(ready, Math.ceil((pct / 100) * ready));
    const colLabel = lang === 'en' ? ROLE_LABEL_EN[col] : ROLE_LABEL_VI[col];
    const missionPctLive = `${colLabel} ${pct}% -> ${liveCount}/${total} GEAR`;

    return {
      id: fleet.id,
      name: fleet.name,
      shortName: getFleetShortName(fleet.name),
      flagship: fleet.flagship,
      flagshipName,
      admiral: fleet.admiralId,
      role: fleet.role,
      status: fleet.status,
      statusText,
      deployedLabel,
      locationId: fleet.locationId,
      ...(fleet.targetId !== undefined ? { targetId: fleet.targetId } : {}),
      ...(fleet.etaDay !== undefined ? { etaDay: fleet.etaDay } : {}),
      ready,
      total,
      repairing,
      resting,
      missionPctLive,
      autoOrders: fleet.autoOrders,
      ...(fleet.flagshipChangeUntil !== undefined
        ? { flagshipChangeUntil: fleet.flagshipChangeUntil }
        : {}),
    };
  });
}

export function getCapitalPoolView(
  pilot: PilotAccount,
  faction: FleetFaction,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: { kind?: 'national' | 'commander' | 'all' }
): CapitalPoolView {
  const cfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const synced = syncCapitalFleetPoolForCapGrowth(pilot, cfg);
  const capitalId = getCapitalSectorIdForFaction(synced, faction);
  const capitalMk = getCapitalMkForFaction(synced, faction);
  const cap = getCapitalPoolCap(synced, faction, cfg);
  const allocCeiling = getCapitalAllocCeiling(synced, faction, cfg);
  const rawList = synced.fleets?.[faction] ?? [];
  const kindFilter = opts?.kind ?? 'national';
  const list =
    kindFilter === 'all'
      ? rawList
      : kindFilter === 'commander'
        ? getCommanderFleets(rawList)
        : getNationalFleets(rawList);
  const inFleets = list.reduce((sum, f) => sum + fleetTotalGear(f), 0);
  const reserve =
    kindFilter === 'commander' ? 0 : synced.fleets?.reserve?.[faction] ?? 0;

  return {
    faction,
    capitalId,
    capitalMk,
    cap,
    allocCeiling,
    inFleets,
    reserve,
  };
}

export type HireNationalGearReason =
  | 'disabled'
  | 'invalid_amount'
  | 'over_ceiling'
  | 'no_funds';

export interface HireNationalGearResult {
  ok: boolean;
  reason?: HireNationalGearReason;
  pilot: PilotAccount;
  hired?: number;
  cost?: number;
  unitPrice?: number;
}

/** Reads the faction's national treasury CR (ally: pilot.nationFund, enemy: pilot.enemyFaction?.fundCr). */
export function getFactionNationFund(
  pilot: Pick<PilotAccount, 'nationFund' | 'enemyFaction'> | null | undefined,
  faction: FleetFaction
): number {
  if (!pilot) return 0;
  const raw =
    faction === 'ally' ? pilot.nationFund : pilot.enemyFaction?.fundCr;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 0;
  return Math.max(0, Math.round(raw));
}

/**
 * FLEET-HIRE-1: Hire regular GEAR into the faction's capital reserve using national funds.
 * Checks hire.enabled, integer amount >= 1, allocation ceiling (inFleets + reserve + amount <= allocCeiling),
 * and national fund >= amount * unitPrice.
 */
export function hireNationalGear(
  pilot: PilotAccount,
  faction: FleetFaction,
  amount: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: {
    source?: TravelOrderSource;
    currentDay?: number;
  }
): HireNationalGearResult {
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const hireCfg = sanitizeFleetHireConfig(fleetsCfg.hire);

  if (!fleetsCfg.switchOn || !hireCfg.enabled) {
    return { ok: false, reason: 'disabled', pilot };
  }

  if (
    typeof amount !== 'number' ||
    !Number.isFinite(amount) ||
    !Number.isInteger(amount) ||
    amount < 1
  ) {
    return { ok: false, reason: 'invalid_amount', pilot };
  }

  const synced = syncCapitalFleetPoolForCapGrowth(pilot, fleetsCfg);
  const fleetsState = synced.fleets!;
  const inFleets = getNationalFleets(fleetsState[faction]).reduce(
    (sum, f) => sum + fleetTotalGear(f),
    0
  );
  const currentReserve = fleetsState.reserve[faction];
  const allocCeiling = getCapitalAllocCeiling(synced, faction, fleetsCfg);

  if (inFleets + currentReserve + amount > allocCeiling) {
    return { ok: false, reason: 'over_ceiling', pilot };
  }

  const unitPrice = getRegularGearPrice('national', adminConfig);
  const cost = amount * unitPrice;
  const currentFund = getFactionNationFund(synced, faction);

  if (currentFund < cost) {
    return { ok: false, reason: 'no_funds', pilot, unitPrice, cost };
  }

  const nextFund = Math.max(0, currentFund - cost);
  const nextReserve = currentReserve + amount;
  const day =
    opts?.currentDay !== undefined
      ? Math.max(0, Math.floor(opts.currentDay))
      : Math.max(0, Math.floor(synced.worldClock?.worldDay ?? 0));
  const kind: FleetLogKind =
    opts?.source === 'auto' ? 'order_auto' : 'order_cmd';

  const logEntry: FleetLogEntry = {
    day,
    faction,
    fleetId: faction === 'ally' ? 'capital_ally' : 'capital_enemy',
    kind,
    params: {
      action: 'hire_national_gear',
      amount,
      unitPrice,
      cost,
      reserveAfter: nextReserve,
    },
    textVi: `Tuyển ${amount} GEAR chính quy · −${cost.toLocaleString('vi-VN')} CR`,
    textEn: `Hired ${amount} regular GEAR · −${cost.toLocaleString('en-US')} CR`,
  };

  const nextPilot: PilotAccount = {
    ...synced,
    ...(faction === 'ally'
      ? { nationFund: nextFund }
      : {
          enemyFaction: synced.enemyFaction
            ? {
                ...synced.enemyFaction,
                fundCr: nextFund,
              }
            : synced.enemyFaction,
        }),
    fleets: {
      ...fleetsState,
      reserve: {
        ...fleetsState.reserve,
        [faction]: nextReserve,
      },
    },
    fleetLog: appendFleetLog(
      synced.fleetLog,
      [logEntry],
      fleetsCfg.fleetLogSize
    ),
  };

  return {
    ok: true,
    pilot: nextPilot,
    hired: amount,
    cost,
    unitPrice,
  };
}

// ---------------------------------------------------------------------------
// FLEET-LOG-1 ITEM 3 — Commander fleet battle log selector
// ---------------------------------------------------------------------------

export interface FleetBattleLogFilters {
  fleetId?: string;
  fleet?: string;
  taskForceId?: string;
  taskForceName?: string;
  taskForce?: string;
  baseId?: string;
  base?: string;
  battleType?: FleetBattleType;
  won?: boolean;
  outcome?: 'win' | 'loss';
}

export interface FleetBattleLogRow {
  day: number;
  fleetId: string;
  fleetName: string;
  taskForceId?: string;
  taskForceName?: string;
  baseId: string;
  battleType: FleetBattleType;
  won: boolean | null;
  cr: number;
  wp: number;
  exp: number;
  legacy: boolean;
  entry: FleetLogEntry;
}

export interface FleetBattleLogTotals {
  cr: number;
  wp: number;
  exp: number;
}

export interface FleetBattleLogQueryResult {
  rows: FleetBattleLogRow[];
  totals: FleetBattleLogTotals;
}

function readSafeNonNegInt(val: unknown): number {
  return typeof val === 'number' && Number.isFinite(val)
    ? Math.max(0, Math.round(val))
    : 0;
}

function inferLegacyWon(
  params: Record<string, string | number | boolean> | undefined
): boolean | null {
  if (!params) return null;
  if (typeof params.won === 'boolean') return params.won;
  if (params.outcome === 'win' || params.outcome === 'capture') return true;
  if (params.outcome === 'lose') return false;
  return null;
}

function inferLegacyBattleType(
  params: Record<string, string | number | boolean> | undefined
): FleetBattleType {
  if (!params) return 'other';
  if (params.openRoad === true) return 'open_road';
  if (params.smartAuto === true) return 'attack';
  if (params.fightKind === 'raid' || params.fightKind === 'skirmish') {
    return 'defend';
  }
  return 'other';
}

export function queryFleetBattleLog(
  pilot: PilotAccount | null | undefined,
  filters?: FleetBattleLogFilters | null
): FleetBattleLogQueryResult {
  if (!pilot || !Array.isArray(pilot.fleetLog) || pilot.fleetLog.length === 0) {
    return { rows: [], totals: { cr: 0, wp: 0, exp: 0 } };
  }

  const fleetById = new Map<string, Fleet>();
  for (const f of pilot.fleets?.ally ?? []) {
    fleetById.set(f.id, f);
  }
  for (const f of pilot.fleets?.enemy ?? []) {
    fleetById.set(f.id, f);
  }

  const fleetFilter = (filters?.fleetId ?? filters?.fleet)?.trim() || '';
  const tfIdFilter = filters?.taskForceId?.trim() || '';
  const tfNameFilter =
    (filters?.taskForceName ?? filters?.taskForce)?.trim().toLowerCase() || '';
  const baseFilter = (filters?.baseId ?? filters?.base)?.trim() || '';
  const typeFilter = filters?.battleType;
  const wonFilter: boolean | undefined =
    typeof filters?.won === 'boolean'
      ? filters.won
      : filters?.outcome === 'win'
        ? true
        : filters?.outcome === 'loss'
          ? false
          : undefined;

  const indexed: Array<{ idx: number; row: FleetBattleLogRow }> = [];

  for (let i = 0; i < pilot.fleetLog.length; i++) {
    const entry = pilot.fleetLog[i];
    if (!entry || entry.kind !== 'battle') continue;
    if (entry.faction !== 'ally') continue;

    let row: FleetBattleLogRow;
    if (entry.battle) {
      const b = entry.battle;
      row = {
        day: Math.max(0, Math.floor(Number.isFinite(b.day) ? b.day : entry.day || 0)),
        fleetId: b.fleetId || entry.fleetId,
        fleetName:
          b.fleetName || fleetById.get(b.fleetId || entry.fleetId)?.name || b.fleetId || entry.fleetId,
        ...(b.taskForceId ? { taskForceId: b.taskForceId } : {}),
        ...(b.taskForceName ? { taskForceName: b.taskForceName } : {}),
        baseId: b.baseId || '',
        battleType: sanitizeFleetBattleType(b.battleType),
        won: Boolean(b.won),
        cr: readSafeNonNegInt(b.cr),
        wp: readSafeNonNegInt(b.wp),
        exp: readSafeNonNegInt(b.exp),
        legacy: false,
        entry,
      };
    } else {
      const p = entry.params ?? {};
      if (p.logPhase === 'support' || p.logPhase === 'losses') continue;
      const knownFleet = fleetById.get(entry.fleetId);
      if (knownFleet && !isCommanderFleet(knownFleet)) continue;
      const fleetName =
        (typeof p.fleetName === 'string' && p.fleetName.trim()) ||
        (typeof p.fleetLabel === 'string' && p.fleetLabel.trim()) ||
        knownFleet?.name ||
        entry.fleetId;
      const baseId = typeof p.sectorId === 'string' ? p.sectorId.trim() : '';
      const taskForceName =
        typeof p.taskForceName === 'string' && p.taskForceName.trim()
          ? p.taskForceName.trim()
          : undefined;
      const taskForceId =
        typeof p.taskForceId === 'string' && p.taskForceId.trim()
          ? p.taskForceId.trim()
          : undefined;
      row = {
        day: Math.max(0, Math.floor(Number.isFinite(entry.day) ? entry.day : 0)),
        fleetId: entry.fleetId,
        fleetName,
        ...(taskForceId ? { taskForceId } : {}),
        ...(taskForceName ? { taskForceName } : {}),
        baseId,
        battleType: inferLegacyBattleType(p),
        won: inferLegacyWon(p),
        cr: readSafeNonNegInt(p.cmdrCr ?? p.paidCr),
        wp: readSafeNonNegInt(p.cmdrWp ?? p.paidWp),
        exp: readSafeNonNegInt(p.cmdrExp ?? p.paidExp),
        legacy: true,
        entry,
      };
    }

    if (fleetFilter && row.fleetId !== fleetFilter) continue;
    if (tfIdFilter && row.taskForceId !== tfIdFilter) continue;
    if (tfNameFilter) {
      const matchName =
        (row.taskForceName ?? '').trim().toLowerCase() === tfNameFilter;
      const matchId =
        (row.taskForceId ?? '').trim().toLowerCase() === tfNameFilter;
      if (!matchName && !matchId) continue;
    }
    if (baseFilter && row.baseId !== baseFilter) continue;
    if (typeFilter && row.battleType !== typeFilter) continue;
    if (wonFilter !== undefined && row.won !== wonFilter) continue;

    indexed.push({ idx: i, row });
  }

  indexed.sort((a, b) => b.row.day - a.row.day || b.idx - a.idx);

  let totalCr = 0;
  let totalWp = 0;
  let totalExp = 0;
  const rows: FleetBattleLogRow[] = [];
  for (const item of indexed) {
    rows.push(item.row);
    totalCr += item.row.cr;
    totalWp += item.row.wp;
    totalExp += item.row.exp;
  }

  return {
    rows,
    totals: {
      cr: totalCr,
      wp: totalWp,
      exp: totalExp,
    },
  };
}


