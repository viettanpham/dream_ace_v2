import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseEffectRow,
  BaseLifeConfig,
  BaseMission,
  BaseRuntimeState,
  BattleWorldOpTag,
  EnemyDoctrineReserveKey,
  NationConfig,
  NationInboxActionKey,
  PilotAccount,
  PilotStorytellerState,
  SabotageSubKind,
  StorytellerConfig,
  StorytellerFactionState,
  StorytellerMode,
  WorldNewsEntry,
  WorldOp,
  WorldOpFaction,
  WorldOpKind,
  WorldOpOrWorldFaction,
  WorldOpRowConfig,
  WorldOpSize,
  WorldOpStatus,
  WorldTimeConfig,
} from '../types/game';
import {
  computeAutoCommittedPower,
  computeAutoEnemyPower,
  computeCommittedGroupsForAuto,
} from './autoMissions';
import { getBaseSiege } from './baseSiege';
import { getFrontierPairs } from './baseClashes';
import { registerBaseEffectProvider } from './baseEffects';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import {
  getActiveEnemyLeaderId,
  getEnemyIntelLevel,
  getEnemyLeaderDoctrineKey,
} from './enemyFaction';
import {
  ZERO_BATTLE_UNIT_EVENT_MODIFIERS,
  type BattleUnitEventModifiers,
} from './events';
import { getSectorFaction, neighbours } from './frontline';
import { sanitizeNationConfig } from './nationConfig';
import {
  createInboxItem,
  registerInboxKindHandler,
  type InboxKindApplyContext,
  type InboxKindApplyResult,
} from './nationInbox';
import {
  getActiveSupplyConvoys,
  triggerConvoyAmbush,
} from './supplyConvoys';
import {
  getActiveGearShipments,
  getGearShipmentCurrentSectorId,
  triggerGearShipmentAmbush,
} from './gearMarket';
import {
  computeWorldYearNumber,
  DEFAULT_MOTHERSHIP_ROW,
  getActiveMothershipForFaction,
  launchMothershipForFaction,
  sanitizeFleetEventsConfig,
} from './fleetEvents';
import {
  getWorldFxBaseEffectRows,
  getWorldFxBattleModsForSector,
} from './worldFx';

export const STORYTELLER_MAX_NUMBER = 999_999_999;
export const WORLD_OP_ID_PREFIX = 'op_' as const;
export const WORLD_OP_MISSION_PREFIX = 'bm_op_' as const;
export const WORLD_OP_HISTORY_MAX = 30;
export const STORYTELLER_RANDOM_TRY_CHANCE = 0.3;
const DEFAULT_MISSION_REWARD_CREDITS = 300;
const DEFAULT_MISSION_REWARD_WP = 20;

const VALID_MODES: ReadonlySet<StorytellerMode> = new Set([
  'deu_dan',
  'don_dap',
  'ngau_nhien',
]);

const VALID_STATUSES: ReadonlySet<WorldOpStatus> = new Set([
  'countdown',
  'active',
  'countered',
  'ended',
]);

const VALID_SABOTAGE_SUBKINDS: ReadonlySet<SabotageSubKind> = new Set([
  'phong_toa_tiep_te',
  'gay_nhieu_radar',
  'tang_vien_tien_tuyen',
]);

const DOCTRINE_KEYS: readonly EnemyDoctrineReserveKey[] = [
  'hieu_chien',
  'phong_thu',
  'kinh_te',
  'can_bang',
];

export const STORYTELLER_POSTURE_POLICY_IDS = [
  'tong_tien_cong',
  'phong_thu_chieu_sau',
  'canh_gioi_bien_phong',
  'phat_trien_hoa_binh',
] as const;

export const DEFAULT_STORYTELLER_OPS: readonly WorldOpRowConfig[] = [
  {
    id: 'tong_tan_cong',
    nameVi: 'Tổng tấn công',
    nameEn: 'General Offensive',
    enabled: true,
    weight: 1,
    cost: 300,
    size: 'big',
    countdownDays: 0,
    durationDays: 7,
    params: {
      raidsCount: 5,
      shipPct: 20,
      clashMultPct: 200,
    },
  },
  {
    id: 'pha_hoai',
    nameVi: 'Phá hoại',
    nameEn: 'Sabotage',
    enabled: true,
    weight: 3,
    cost: 120,
    size: 'small',
    countdownDays: 5,
    durationDays: 10,
    params: {
      weightSupply: 1,
      weightRadar: 1,
      weightReinforce: 1,
      supplyDecayPct: 100,
      incomePct: -20,
      radarDamagePct: -10,
      radarCritRatePct: -5,
      reinforceLevelPlus: 2,
    },
  },
  {
    id: 'phan_cong',
    nameVi: 'Phản công',
    nameEn: 'Counter-Attack',
    enabled: true,
    weight: 2,
    cost: 150,
    size: 'small',
    countdownDays: 0,
    durationDays: 3,
    params: {
      reactionChancePct: 40,
      rewardMultPct: 150,
      siegeHpLossPct: 25,
    },
  },
  {
    id: 'chan_doan_tiep_te',
    nameVi: 'Chặn đoàn tiếp tế',
    nameEn: 'Intercept Supply Convoy',
    enabled: true,
    weight: 2,
    cost: 80,
    size: 'small',
    countdownDays: 0,
    durationDays: 1,
    params: {},
  },
];

export const DEFAULT_STORYTELLER_CONFIG: StorytellerConfig = {
  enabled: true,
  mode: 'deu_dan',
  pointsPerDay: 10,
  growthPctPerYear: 10,
  doctrineMult: {
    hieu_chien: 125,
    phong_thu: 80,
    kinh_te: 90,
    can_bang: 100,
  },
  policyMult: {
    tong_tien_cong: 130,
    phong_thu_chieu_sau: 80,
    canh_gioi_bien_phong: 100,
    phat_trien_hoa_binh: 60,
  },
  quietDaysAfterBig: 5,
  quietDaysAfterSmall: 1,
  maxActiveOps: 0,
  ops: DEFAULT_STORYTELLER_OPS.map((row) => ({
    ...row,
    params: { ...row.params },
  })),
};

let worldOpSeq = 1;

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function safeInt(
  raw: unknown,
  fallback: number,
  min = 0,
  max = STORYTELLER_MAX_NUMBER
): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.round(clamp(raw, min, max));
}

function safeFloat(
  raw: unknown,
  fallback: number,
  min = 0,
  max = STORYTELLER_MAX_NUMBER
): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return round2(clamp(raw, min, max));
}

export function cloneStorytellerConfig(
  cfg: StorytellerConfig = DEFAULT_STORYTELLER_CONFIG
): StorytellerConfig {
  return {
    enabled: Boolean(cfg.enabled),
    mode: cfg.mode,
    pointsPerDay: cfg.pointsPerDay,
    growthPctPerYear: cfg.growthPctPerYear,
    doctrineMult: { ...cfg.doctrineMult },
    policyMult: { ...cfg.policyMult },
    quietDaysAfterBig: cfg.quietDaysAfterBig,
    quietDaysAfterSmall: cfg.quietDaysAfterSmall,
    maxActiveOps: cfg.maxActiveOps,
    ops: cfg.ops.map((row) => ({
      ...row,
      params: { ...row.params },
    })),
  };
}

function sanitizeOpRow(
  raw: Partial<WorldOpRowConfig> | undefined,
  fallback?: WorldOpRowConfig
): WorldOpRowConfig | null {
  const id =
    typeof raw?.id === 'string' && raw.id.trim().length > 0
      ? raw.id.trim()
      : fallback?.id ?? '';
  if (!id) return null;
  const size: WorldOpSize =
    raw?.size === 'big' || raw?.size === 'small'
      ? raw.size
      : fallback?.size ?? 'small';
  const baseParams = fallback ? { ...fallback.params } : {};
  if (raw?.params && typeof raw.params === 'object') {
    for (const [k, v] of Object.entries(raw.params)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        baseParams[k] = clamp(
          Math.round(v),
          -STORYTELLER_MAX_NUMBER,
          STORYTELLER_MAX_NUMBER
        );
      }
    }
  }
  return {
    id,
    nameVi:
      typeof raw?.nameVi === 'string' && raw.nameVi.trim()
        ? raw.nameVi.trim()
        : fallback?.nameVi ?? id,
    nameEn:
      typeof raw?.nameEn === 'string' && raw.nameEn.trim()
        ? raw.nameEn.trim()
        : fallback?.nameEn ?? id,
    enabled:
      typeof raw?.enabled === 'boolean'
        ? raw.enabled
        : fallback?.enabled ?? true,
    weight: safeInt(raw?.weight, fallback?.weight ?? 1, 0, STORYTELLER_MAX_NUMBER),
    cost: safeInt(raw?.cost, fallback?.cost ?? 100, 0, STORYTELLER_MAX_NUMBER),
    size,
    countdownDays: safeInt(
      raw?.countdownDays,
      fallback?.countdownDays ?? 0,
      0,
      STORYTELLER_MAX_NUMBER
    ),
    durationDays: safeInt(
      raw?.durationDays,
      fallback?.durationDays ?? 7,
      1,
      STORYTELLER_MAX_NUMBER
    ),
    params: baseParams,
  };
}

export function sanitizeStorytellerConfig(
  raw?: Partial<StorytellerConfig> | null
): StorytellerConfig {
  const def = DEFAULT_STORYTELLER_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneStorytellerConfig(def);
  }
  const mode: StorytellerMode =
    typeof raw.mode === 'string' && VALID_MODES.has(raw.mode as StorytellerMode)
      ? (raw.mode as StorytellerMode)
      : def.mode;

  const doctrineMult = { ...def.doctrineMult };
  if (raw.doctrineMult && typeof raw.doctrineMult === 'object') {
    for (const key of DOCTRINE_KEYS) {
      doctrineMult[key] = safeInt(
        (raw.doctrineMult as Record<string, unknown>)[key],
        def.doctrineMult[key],
        0,
        STORYTELLER_MAX_NUMBER
      );
    }
  }

  const policyMult: Record<string, number> = { ...def.policyMult };
  if (raw.policyMult && typeof raw.policyMult === 'object') {
    for (const [k, v] of Object.entries(raw.policyMult)) {
      if (!k.trim()) continue;
      policyMult[k.trim()] = safeInt(
        v,
        def.policyMult[k.trim()] ?? 100,
        0,
        STORYTELLER_MAX_NUMBER
      );
    }
  }

  const defaultById = new Map<string, WorldOpRowConfig>(
    def.ops.map((row) => [row.id, row])
  );
  const ops: WorldOpRowConfig[] = [];
  const seenIds = new Set<string>();
  if (Array.isArray(raw.ops) && raw.ops.length > 0) {
    for (const item of raw.ops) {
      if (!item || typeof item !== 'object') continue;
      const fb =
        typeof item.id === 'string' ? defaultById.get(item.id.trim()) : undefined;
      const sanitized = sanitizeOpRow(item, fb);
      if (!sanitized || seenIds.has(sanitized.id)) continue;
      seenIds.add(sanitized.id);
      ops.push(sanitized);
    }
  }
  for (const defRow of def.ops) {
    if (!seenIds.has(defRow.id)) {
      ops.push({ ...defRow, params: { ...defRow.params } });
    }
  }

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : def.enabled,
    mode,
    pointsPerDay: safeFloat(
      raw.pointsPerDay,
      def.pointsPerDay,
      0,
      STORYTELLER_MAX_NUMBER
    ),
    growthPctPerYear: safeFloat(
      raw.growthPctPerYear,
      def.growthPctPerYear,
      0,
      STORYTELLER_MAX_NUMBER
    ),
    doctrineMult,
    policyMult,
    quietDaysAfterBig: safeInt(
      raw.quietDaysAfterBig,
      def.quietDaysAfterBig,
      0,
      STORYTELLER_MAX_NUMBER
    ),
    quietDaysAfterSmall: safeInt(
      raw.quietDaysAfterSmall,
      def.quietDaysAfterSmall,
      0,
      STORYTELLER_MAX_NUMBER
    ),
    maxActiveOps: safeInt(
      raw.maxActiveOps,
      def.maxActiveOps,
      0,
      STORYTELLER_MAX_NUMBER
    ),
    ops,
  };
}

function createEmptyFactionState(): StorytellerFactionState {
  return {
    points: 0,
    quietUntilDay: 0,
    ops: [],
    history: [],
  };
}

export function createEmptyPilotStoryteller(): PilotStorytellerState {
  return {
    points: 0,
    quietUntilDay: 0,
    ops: [],
    history: [],
    byFaction: {
      hostile: createEmptyFactionState(),
      allied: createEmptyFactionState(),
    },
  };
}

function sanitizeWorldOp(
  raw: unknown,
  fallbackFaction: WorldOpOrWorldFaction = 'hostile'
): WorldOp | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Partial<WorldOp>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : '';
  const kind =
    typeof obj.kind === 'string' && obj.kind.trim() ? obj.kind.trim() : '';
  const targetId =
    typeof obj.targetId === 'string' && obj.targetId.trim()
      ? obj.targetId.trim()
      : '';
  if (!id || !kind || !targetId) return null;
  const faction: WorldOpOrWorldFaction =
    obj.faction === 'allied' ||
    obj.faction === 'hostile' ||
    obj.faction === 'world'
      ? obj.faction
      : kind === 'world_fx'
        ? 'world'
        : fallbackFaction;
  const status: WorldOpStatus =
    typeof obj.status === 'string' &&
    VALID_STATUSES.has(obj.status as WorldOpStatus)
      ? (obj.status as WorldOpStatus)
      : 'active';
  const areaIds = Array.isArray(obj.areaIds)
    ? Array.from(
        new Set(
          obj.areaIds
            .map((x) => (typeof x === 'string' ? x.trim() : ''))
            .filter(Boolean)
        )
      )
    : [targetId];
  if (areaIds.length === 0) areaIds.push(targetId);

  const subKind =
    typeof obj.subKind === 'string' &&
    VALID_SABOTAGE_SUBKINDS.has(obj.subKind as SabotageSubKind)
      ? (obj.subKind as SabotageSubKind)
      : undefined;

  const startDay = safeInt(obj.startDay, 0, 0, STORYTELLER_MAX_NUMBER);
  const activeFromDay = safeInt(
    obj.activeFromDay,
    startDay,
    0,
    STORYTELLER_MAX_NUMBER
  );
  const endDay = safeInt(
    obj.endDay,
    activeFromDay + 7,
    activeFromDay,
    STORYTELLER_MAX_NUMBER
  );
  const params: Record<string, number> = {};
  if (obj.params && typeof obj.params === 'object') {
    for (const [k, v] of Object.entries(obj.params)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        params[k] = v;
      }
    }
  }

  return {
    id,
    faction,
    kind,
    ...(subKind ? { subKind } : {}),
    ...(typeof obj.fxId === 'string' && obj.fxId.trim()
      ? { fxId: obj.fxId.trim() }
      : {}),
    targetId,
    areaIds,
    ...(typeof obj.counterBaseId === 'string' && obj.counterBaseId.trim()
      ? { counterBaseId: obj.counterBaseId.trim() }
      : {}),
    ...(typeof obj.missionId === 'string' && obj.missionId.trim()
      ? { missionId: obj.missionId.trim() }
      : {}),
    ...(typeof obj.sourceSectorId === 'string' && obj.sourceSectorId.trim()
      ? { sourceSectorId: obj.sourceSectorId.trim() }
      : {}),
    ...(typeof obj.forceCount === 'number' && Number.isFinite(obj.forceCount)
      ? { forceCount: Math.max(0, Math.round(obj.forceCount)) }
      : {}),
    ...(typeof obj.convoyId === 'string' && obj.convoyId.trim()
      ? { convoyId: obj.convoyId.trim() }
      : {}),
    startDay,
    activeFromDay,
    endDay,
    status,
    ...(Object.keys(params).length > 0 ? { params } : {}),
  };
}

function sanitizeFactionState(
  raw: unknown,
  faction: WorldOpFaction
): StorytellerFactionState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createEmptyFactionState();
  }
  const obj = raw as Partial<StorytellerFactionState>;
  const ops = Array.isArray(obj.ops)
    ? obj.ops
        .map((o) => sanitizeWorldOp(o, faction))
        .filter((o): o is WorldOp => o !== null && o.kind !== 'world_fx')
    : [];
  const history = Array.isArray(obj.history)
    ? obj.history
        .map((o) => sanitizeWorldOp(o, faction))
        .filter((o): o is WorldOp => o !== null)
        .slice(-WORLD_OP_HISTORY_MAX)
    : [];
  return {
    points: safeFloat(obj.points, 0, 0, STORYTELLER_MAX_NUMBER),
    quietUntilDay: safeInt(obj.quietUntilDay, 0, 0, STORYTELLER_MAX_NUMBER),
    ops,
    history,
  };
}

export function syncPilotStorytellerState(
  byFaction: {
    hostile: StorytellerFactionState;
    allied: StorytellerFactionState;
  },
  worldFxOps?: WorldOp[]
): PilotStorytellerState {
  const hostile: StorytellerFactionState = {
    points: round2(Math.max(0, byFaction.hostile.points)),
    quietUntilDay: Math.max(0, Math.floor(byFaction.hostile.quietUntilDay)),
    ops: [...byFaction.hostile.ops],
    history: byFaction.hostile.history.slice(-WORLD_OP_HISTORY_MAX),
  };
  const allied: StorytellerFactionState = {
    points: round2(Math.max(0, byFaction.allied.points)),
    quietUntilDay: Math.max(0, Math.floor(byFaction.allied.quietUntilDay)),
    ops: [...byFaction.allied.ops],
    history: byFaction.allied.history.slice(-WORLD_OP_HISTORY_MAX),
  };
  const cleanWorldFx = Array.isArray(worldFxOps)
    ? worldFxOps.filter((o) => o && o.kind === 'world_fx')
    : [];
  const combinedHistory = [...hostile.history, ...allied.history]
    .sort((a, b) => a.startDay - b.startDay || a.id.localeCompare(b.id))
    .slice(-WORLD_OP_HISTORY_MAX);
  return {
    points: hostile.points,
    quietUntilDay: hostile.quietUntilDay,
    ops: [...hostile.ops, ...allied.ops, ...cleanWorldFx],
    history: combinedHistory,
    ...(cleanWorldFx.length > 0 ? { worldFxOps: cleanWorldFx } : {}),
    byFaction: { hostile, allied },
  };
}

export function sanitizePilotStoryteller(
  raw: unknown
): PilotStorytellerState | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const obj = raw as Partial<PilotStorytellerState>;
  const rawWorldFx = Array.isArray(obj.worldFxOps)
    ? obj.worldFxOps
    : Array.isArray(obj.ops)
      ? obj.ops.filter((o) => o && (o as Partial<WorldOp>).kind === 'world_fx')
      : [];
  const worldFxOps = rawWorldFx
    .map((o) => sanitizeWorldOp(o, 'world'))
    .filter((o): o is WorldOp => o !== null && o.kind === 'world_fx');

  if (obj.byFaction && typeof obj.byFaction === 'object') {
    const hostile = sanitizeFactionState(obj.byFaction.hostile, 'hostile');
    const allied = sanitizeFactionState(obj.byFaction.allied, 'allied');
    return syncPilotStorytellerState({ hostile, allied }, worldFxOps);
  }
  // Legacy / flat shape support
  const flatOps = Array.isArray(obj.ops)
    ? obj.ops
        .map((o) => sanitizeWorldOp(o, 'hostile'))
        .filter((o): o is WorldOp => o !== null)
    : [];
  const flatHistory = Array.isArray(obj.history)
    ? obj.history
        .map((o) => sanitizeWorldOp(o, 'hostile'))
        .filter((o): o is WorldOp => o !== null)
        .slice(-WORLD_OP_HISTORY_MAX)
    : [];
  const hostile: StorytellerFactionState = {
    points: safeFloat(obj.points, 0, 0, STORYTELLER_MAX_NUMBER),
    quietUntilDay: safeInt(obj.quietUntilDay, 0, 0, STORYTELLER_MAX_NUMBER),
    ops: flatOps.filter((o) => o.faction !== 'allied' && o.kind !== 'world_fx'),
    history: flatHistory.filter((o) => o.faction !== 'allied'),
  };
  const allied: StorytellerFactionState = {
    points: 0,
    quietUntilDay: 0,
    ops: flatOps.filter((o) => o.faction === 'allied' && o.kind !== 'world_fx'),
    history: flatHistory.filter((o) => o.faction === 'allied'),
  };
  return syncPilotStorytellerState({ hostile, allied }, worldFxOps);
}

export function getPilotStorytellerState(
  pilot: Pick<PilotAccount, 'storyteller'>
): PilotStorytellerState {
  return (
    sanitizePilotStoryteller(pilot.storyteller) ?? createEmptyPilotStoryteller()
  );
}

/**
 * Computes world years elapsed from worldDay (default 30 days/month * 12 = 360 days/year).
 */
export function computeWorldYearsElapsed(
  worldDay: number,
  worldTimeCfg?: Partial<WorldTimeConfig> | null
): number {
  const daysPerMonth =
    typeof worldTimeCfg?.daysPerMonth === 'number' &&
    Number.isFinite(worldTimeCfg.daysPerMonth) &&
    worldTimeCfg.daysPerMonth > 0
      ? worldTimeCfg.daysPerMonth
      : 30;
  return Math.max(0, Math.max(0, worldDay) / (daysPerMonth * 12));
}

/**
 * Hostile uses enemy leader doctrine mult; VSS (allied) uses active posture policy mult (100 if none).
 */
export function getStorytellerFactionMultPct(
  pilot: Pick<PilotAccount, 'enemyFaction' | 'nationPolicies'>,
  faction: WorldOpFaction,
  cfg: StorytellerConfig = DEFAULT_STORYTELLER_CONFIG,
  rawNationCfg?: Partial<NationConfig> | null
): number {
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  if (faction === 'hostile') {
    const leaderId = getActiveEnemyLeaderId(pilot, nationCfg);
    const doctrineKey = getEnemyLeaderDoctrineKey(leaderId);
    return cfg.doctrineMult[doctrineKey] ?? 100;
  }
  const activePostures = (pilot.nationPolicies?.slots?.posture ?? []).filter(
    (id): id is string => typeof id === 'string' && id.trim().length > 0
  );
  if (activePostures.length === 0) return 100;
  let sum = 0;
  let count = 0;
  for (const pid of activePostures) {
    const mult = cfg.policyMult[pid];
    if (typeof mult === 'number' && Number.isFinite(mult)) {
      sum += mult;
      count += 1;
    }
  }
  return count > 0 ? round2(sum / count) : 100;
}

/**
 * Fund health factor in [0.75, 1.25] from enemy fund (or nationFund for VSS) when economy is active.
 */
export function getStorytellerFundFactor(
  pilot: Pick<PilotAccount, 'enemyFaction' | 'nationFund'>,
  faction: WorldOpFaction,
  rawNationCfg?: Partial<NationConfig> | null
): number {
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  if (faction === 'hostile') {
    if (!nationCfg.enemy.economy?.enabled) return 1;
    const fund = Math.max(
      0,
      pilot.enemyFaction?.fund ?? pilot.enemyFaction?.fundCr ?? 0
    );
    // 0 CR -> 0.75, 10,000 CR -> 1.00, >= 20,000 CR -> 1.25
    return round2(0.75 + 0.5 * clamp(fund / 20000, 0, 1));
  }
  if (typeof pilot.nationFund !== 'number' || !Number.isFinite(pilot.nationFund)) {
    return 1;
  }
  const fund = Math.max(0, pilot.nationFund);
  return round2(0.75 + 0.5 * clamp(fund / 20000, 0, 1));
}

export function computeDailyStorytellerPointGain(
  pilot: Pick<PilotAccount, 'enemyFaction' | 'nationPolicies' | 'nationFund'>,
  faction: WorldOpFaction,
  worldDay: number,
  cfg: StorytellerConfig = DEFAULT_STORYTELLER_CONFIG,
  rawNationCfg?: Partial<NationConfig> | null,
  worldTimeCfg?: Partial<WorldTimeConfig> | null
): number {
  const multPct = getStorytellerFactionMultPct(pilot, faction, cfg, rawNationCfg);
  const years = computeWorldYearsElapsed(worldDay, worldTimeCfg);
  const growthFactor = 1 + (cfg.growthPctPerYear / 100) * years;
  const fundFactor = getStorytellerFundFactor(pilot, faction, rawNationCfg);
  return round2(
    Math.max(0, cfg.pointsPerDay * (multPct / 100) * growthFactor * fundFactor)
  );
}

function makeWorldOpNews(
  day: number,
  op: WorldOp,
  phase: 'buy' | 'activate' | 'counter' | 'end'
): WorldNewsEntry {
  return {
    day: Math.max(0, Math.floor(day)),
    kind: 'world_op',
    sectorId: op.targetId,
    ...(op.counterBaseId ? { otherId: op.counterBaseId } : {}),
    params: {
      opId: op.id,
      kind: op.kind,
      ...(op.subKind ? { subKind: op.subKind } : {}),
      ...(op.missionId ? { missionId: op.missionId } : {}),
      ...(op.counterBaseId ? { counterBaseId: op.counterBaseId } : {}),
      ...(op.forceCount !== undefined ? { forceCount: op.forceCount } : {}),
      ...(op.convoyId ? { convoyId: op.convoyId } : {}),
      faction: op.faction,
      phase,
      areaCount: op.areaIds.length,
    },
  };
}

function appendNewsCapped(
  existing: readonly WorldNewsEntry[] | undefined,
  incoming: readonly WorldNewsEntry[],
  newsCap: number
): WorldNewsEntry[] | undefined {
  if (incoming.length === 0) return existing ? [...existing] : undefined;
  const merged = [...(existing ?? []), ...incoming];
  if (newsCap <= 0) return [];
  return merged.length > newsCap
    ? merged.slice(merged.length - newsCap)
    : merged;
}

function pickWeighted<T>(
  items: readonly { item: T; weight: number }[],
  rng: () => number
): T | null {
  const positive = items.filter((e) => e.weight > 0);
  if (positive.length === 0) return null;
  const total = positive.reduce((s, e) => s + e.weight, 0);
  let roll = clamp(rng(), 0, 0.9999999) * total;
  for (const entry of positive) {
    roll -= entry.weight;
    if (roll < 0) return entry.item;
  }
  return positive[positive.length - 1].item;
}

function pickSabotageSubKind(
  row: WorldOpRowConfig,
  rng: () => number
): SabotageSubKind {
  const wSupply = Math.max(0, row.params.weightSupply ?? 1);
  const wRadar = Math.max(0, row.params.weightRadar ?? 1);
  const wReinforce = Math.max(0, row.params.weightReinforce ?? 1);
  return (
    pickWeighted<SabotageSubKind>(
      [
        { item: 'phong_toa_tiep_te', weight: wSupply },
        { item: 'gay_nhieu_radar', weight: wRadar },
        { item: 'tang_vien_tien_tuyen', weight: wReinforce },
      ],
      rng
    ) ?? 'phong_toa_tiep_te'
  );
}

interface ResolvedOpTarget {
  targetId: string;
  areaIds: string[];
  counterBaseId?: string;
  subKind?: SabotageSubKind;
  convoyId?: string;
  gearShipmentId?: string;
}

function resolveOpTargetAndArea(
  pilot: Pick<PilotAccount, 'baseStates' | 'supplyConvoys' | 'gearShipments'>,
  faction: WorldOpFaction,
  row: WorldOpRowConfig,
  baseLifeCfg: BaseLifeConfig,
  rng: () => number,
  explicitTargetId?: string | null,
  explicitSubKind?: SabotageSubKind
): ResolvedOpTarget | null {
  const targetFaction: WorldOpFaction =
    faction === 'hostile' ? 'allied' : 'hostile';
  const ownFaction: WorldOpFaction = faction;

  if (row.id === 'chan_doan_tiep_te') {
    const enemyConvoys = getActiveSupplyConvoys(pilot, targetFaction).filter(
      (c) => c.status === 'in_transit'
    );
    const enemyShipments = getActiveGearShipments(pilot, targetFaction).filter(
      (s) => s.status === 'in_transit'
    );
    if (enemyConvoys.length === 0 && enemyShipments.length === 0) return null;

    if (explicitTargetId) {
      const explicitShip = enemyShipments.find(
        (s) =>
          s.id === explicitTargetId ||
          s.toSectorId === explicitTargetId ||
          getGearShipmentCurrentSectorId(s) === explicitTargetId
      );
      if (explicitShip) {
        const curSector = getGearShipmentCurrentSectorId(explicitShip);
        return {
          targetId: curSector,
          areaIds: [curSector],
          gearShipmentId: explicitShip.id,
        };
      }
      const explicitConvoy = enemyConvoys.find(
        (c) =>
          c.id === explicitTargetId ||
          c.toSectorId === explicitTargetId ||
          c.path[c.currentStepIndex] === explicitTargetId
      );
      if (explicitConvoy) {
        const curSector =
          explicitConvoy.path[explicitConvoy.currentStepIndex] ??
          explicitConvoy.toSectorId;
        return {
          targetId: curSector,
          areaIds: [curSector],
          convoyId: explicitConvoy.id,
        };
      }
    }

    const totalPool = enemyConvoys.length + enemyShipments.length;
    const pickIdx = Math.floor(clamp(rng(), 0, 0.999999) * totalPool);
    if (pickIdx < enemyConvoys.length) {
      const chosen = enemyConvoys[pickIdx];
      const curSector = chosen.path[chosen.currentStepIndex] ?? chosen.toSectorId;
      return {
        targetId: curSector,
        areaIds: [curSector],
        convoyId: chosen.id,
      };
    }
    const chosenShip = enemyShipments[pickIdx - enemyConvoys.length];
    if (!chosenShip) return null;
    const curSector = getGearShipmentCurrentSectorId(chosenShip);
    return {
      targetId: curSector,
      areaIds: [curSector],
      gearShipmentId: chosenShip.id,
    };
  }

  const pairs = getFrontierPairs(pilot, baseLifeCfg);
  if (pairs.length === 0) return null;

  // Map frontier bases by faction and max pair tension
  const targetTension = new Map<string, number>();
  const ownTension = new Map<string, number>();
  const targetToOwn = new Map<string, string[]>();
  const ownToTarget = new Map<string, string[]>();

  for (const p of pairs) {
    const tId = targetFaction === 'allied' ? p.alliedId : p.hostileId;
    const oId = ownFaction === 'hostile' ? p.hostileId : p.alliedId;
    targetTension.set(tId, Math.max(targetTension.get(tId) ?? -1, p.tension));
    ownTension.set(oId, Math.max(ownTension.get(oId) ?? -1, p.tension));
    const arrT = targetToOwn.get(tId) ?? [];
    if (!arrT.includes(oId)) arrT.push(oId);
    targetToOwn.set(tId, arrT);
    const arrO = ownToTarget.get(oId) ?? [];
    if (!arrO.includes(tId)) arrO.push(tId);
    ownToTarget.set(oId, arrO);
  }

  if (row.id === 'tong_tan_cong') {
    let chosenTarget: string | null = null;
    if (
      explicitTargetId &&
      getSectorFaction(pilot, explicitTargetId) === targetFaction &&
      targetTension.has(explicitTargetId)
    ) {
      chosenTarget = explicitTargetId;
    } else {
      let bestTension = -1;
      const sorted = Array.from(targetTension.entries()).sort((a, b) =>
        a[0].localeCompare(b[0])
      );
      for (const [id, tension] of sorted) {
        if (tension > bestTension) {
          bestTension = tension;
          chosenTarget = id;
        }
      }
    }
    if (!chosenTarget) return null;
    const areaIds = [chosenTarget];
    for (const nb of neighbours(chosenTarget)) {
      if (
        getSectorFaction(pilot, nb) === targetFaction &&
        targetTension.has(nb) &&
        !areaIds.includes(nb)
      ) {
        areaIds.push(nb);
      }
    }
    return { targetId: chosenTarget, areaIds };
  }

  if (row.id === 'phan_cong') {
    let chosenTarget: string | null = null;
    if (
      explicitTargetId &&
      getSectorFaction(pilot, explicitTargetId) === targetFaction
    ) {
      chosenTarget = explicitTargetId;
    } else {
      const candidates = Array.from(targetTension.keys()).sort();
      if (candidates.length === 0) return null;
      chosenTarget =
        candidates[Math.floor(clamp(rng(), 0, 0.999999) * candidates.length)];
    }
    if (!chosenTarget) return null;
    const adjOwn = [...neighbours(chosenTarget)]
      .sort()
      .filter((nid) => {
        const st = pilot.baseStates?.[nid];
        return (
          st &&
          st.status === 'operational' &&
          getSectorFaction(pilot, nid) === ownFaction
        );
      });
    if (adjOwn.length === 0) return null;
    return {
      targetId: chosenTarget,
      areaIds: [chosenTarget],
      counterBaseId: adjOwn[0],
    };
  }

  if (row.id === 'pha_hoai') {
    const subKind = explicitSubKind ?? pickSabotageSubKind(row, rng);
    if (subKind === 'tang_vien_tien_tuyen') {
      // Target is own frontier base; counterBaseId is facing enemy base
      const candidates = Array.from(ownTension.keys()).sort();
      if (candidates.length === 0) return null;
      const targetId =
        explicitTargetId && candidates.includes(explicitTargetId)
          ? explicitTargetId
          : candidates[Math.floor(clamp(rng(), 0, 0.999999) * candidates.length)];
      const facing = ownToTarget.get(targetId) ?? [];
      const counterBaseId = facing[0];
      return {
        targetId,
        areaIds: [targetId],
        counterBaseId,
        subKind,
      };
    }

    // phong_toa_tiep_te or gay_nhieu_radar: target is enemy frontier base
    const candidates = Array.from(targetTension.keys()).sort();
    if (candidates.length === 0) return null;
    const targetId =
      explicitTargetId && candidates.includes(explicitTargetId)
        ? explicitTargetId
        : candidates[Math.floor(clamp(rng(), 0, 0.999999) * candidates.length)];

    if (subKind === 'gay_nhieu_radar') {
      const areaIds = [targetId];
      for (const nb of neighbours(targetId)) {
        if (
          getSectorFaction(pilot, nb) === targetFaction &&
          !areaIds.includes(nb)
        ) {
          areaIds.push(nb);
        }
      }
      return {
        targetId,
        areaIds,
        counterBaseId: targetId,
        subKind,
      };
    }

    return {
      targetId,
      areaIds: [targetId],
      counterBaseId: targetId,
      subKind,
    };
  }

  return null;
}

function attachCounterSabotageMission(
  pilot: PilotAccount,
  op: WorldOp,
  baseLifeCfg: BaseLifeConfig
): { pilot: PilotAccount; missionId?: string } {
  if (op.faction !== 'hostile' || !op.counterBaseId) {
    return { pilot };
  }
  const baseState = pilot.baseStates?.[op.counterBaseId];
  if (!baseState || getSectorFaction(pilot, op.counterBaseId) !== 'allied') {
    return { pilot };
  }
  const curLife = baseState.life ?? {
    tier: 1,
    pop: 100,
    supply: 100,
    security: 0,
    score: 0,
    fund: 0,
    garrison: { ready: 0, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    traits: [],
    buildings: [],
    lastUpdateDay: 0,
  };
  const node = getMapNodeById(op.counterBaseId);
  const size = node?.squadSize ?? 4;
  const rewardCredits = Math.max(
    1,
    Math.round(DEFAULT_MISSION_REWARD_CREDITS * 1.5)
  );
  const rewardWp = Math.max(1, Math.round(DEFAULT_MISSION_REWARD_WP * 1.5));
  void baseLifeCfg;
  const missionId = `${WORLD_OP_MISSION_PREFIX}${op.id}`;
  const mission: BaseMission = {
    id: missionId,
    kind: 'chong_pha_hoai',
    targetId: op.targetId,
    opId: op.id,
    expiresDay: op.activeFromDay,
    size,
    rewardCredits,
    rewardWp,
  };
  const existing = (curLife.missions ?? []).filter(
    (m) => m.id !== missionId && m.opId !== op.id
  );
  return {
    missionId,
    pilot: {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [op.counterBaseId]: {
          ...baseState,
          life: {
            ...curLife,
            missions: [...existing, mission],
          },
        },
      },
    },
  };
}

function removeCounterSabotageMission(
  pilot: PilotAccount,
  op: WorldOp
): PilotAccount {
  const baseId = op.counterBaseId;
  if (!baseId) return pilot;
  const baseState = pilot.baseStates?.[baseId];
  const prevMissions = baseState?.life?.missions;
  if (!baseState?.life || !Array.isArray(prevMissions) || prevMissions.length === 0) {
    return pilot;
  }
  const nextMissions = prevMissions.filter(
    (m) => m.id !== op.missionId && m.opId !== op.id
  );
  if (nextMissions.length === prevMissions.length) return pilot;
  const nextLife = { ...baseState.life };
  if (nextMissions.length > 0) {
    nextLife.missions = nextMissions;
  } else {
    delete nextLife.missions;
  }
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [baseId]: {
        ...baseState,
        life: nextLife,
      },
    },
  };
}

/**
 * Activates a hostile `tong_tan_cong` op: starts raids on up to `raidsCount` (default 5)
 * allied frontier bases in `op.areaIds` WITHOUT counting toward `computeRaidCap`.
 */
function applyOffensiveActivationRaids(
  pilot: PilotAccount,
  op: WorldOp,
  day: number,
  baseLifeCfg: BaseLifeConfig
): PilotAccount {
  if (op.faction !== 'hostile' || op.kind !== 'tong_tan_cong') {
    return pilot;
  }
  const raidsCount = Math.max(0, Math.floor(op.params?.raidsCount ?? 5));
  if (raidsCount <= 0) return pilot;

  const musterDays = Math.max(1, Math.floor(baseLifeCfg.clashes.musterDays));
  const deadlineDay = Math.max(0, Math.floor(day)) + musterDays;
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...pilot.baseStates,
  };
  let started = 0;

  for (const sectorId of op.areaIds) {
    if (started >= raidsCount) break;
    const st = nextBaseStates[sectorId];
    if (!st || st.faction !== 'allied' || st.status !== 'operational') continue;
    if (st.underAttack) continue;
    const hostileNeighbour = neighbours(sectorId).find(
      (nb) => getSectorFaction(pilot, nb) === 'hostile'
    );
    if (!hostileNeighbour) continue;
    nextBaseStates[sectorId] = {
      ...st,
      underAttack: true,
      attackCountdownMonths: Math.max(1, st.attackCountdownMonths || 1),
      attackFromSectorId: hostileNeighbour,
      raidDeadlineDay: deadlineDay,
      raidFromWorldOp: true,
    };
    started += 1;
  }

  if (started === 0) return pilot;
  return {
    ...pilot,
    baseStates: nextBaseStates,
  };
}

/**
 * Resolves a sabotage counter mission automatically via BR-12 force comparison
 * (no fixed probability roll: compares committed base power vs enemy power).
 */
export function resolveCounterSabotageAutoComparison(
  pilot: PilotAccount,
  op: WorldOp,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): { defenderWon: boolean; defenderPower: number; attackerPower: number } {
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const counterBaseId = op.counterBaseId ?? op.targetId;
  const counterState = pilot.baseStates?.[counterBaseId];
  const node = getMapNodeById(counterBaseId);
  const normalSize = node?.squadSize ?? 4;
  const defenderFaction: WorldOpFaction =
    op.faction === 'hostile' ? 'allied' : 'hostile';

  if (
    !counterState?.life ||
    getSectorFaction(pilot, counterBaseId) !== defenderFaction
  ) {
    return { defenderWon: false, defenderPower: 0, attackerPower: normalSize * 10 + 5 };
  }

  let committedCount = 0;
  if (defenderFaction === 'allied') {
    const groups = computeCommittedGroupsForAuto(
      pilot,
      counterBaseId,
      'defend',
      day,
      adminConfig
    );
    committedCount = groups.reduce(
      (s, g) => s + g.regularCount + g.spareCount,
      0
    );
    if (committedCount <= 0) {
      committedCount = Math.min(
        normalSize,
        Math.max(0, counterState.life.garrison.ready)
      );
    }
  } else {
    committedCount = Math.min(
      normalSize,
      Math.max(0, counterState.life.garrison.ready)
    );
  }

  const defenderPower = computeAutoCommittedPower(
    counterBaseId,
    counterState.life,
    defenderFaction,
    committedCount,
    baseLifeCfg,
    adminConfig
  );
  const attackerPower = computeAutoEnemyPower(normalSize);
  return {
    defenderWon: committedCount > 0 && defenderPower >= attackerPower,
    defenderPower,
    attackerPower,
  };
}

/**
 * Marks a countdown sabotage op as `'countered'` (e.g. player won the counter mission).
 */
export function resolveCounterSabotageMissionWin(
  pilot: PilotAccount,
  opId: string,
  day: number,
  baseLifeCfg?: Partial<BaseLifeConfig> | null
): { pilot: PilotAccount; countered: boolean; news?: WorldNewsEntry } {
  const lifeCfg = sanitizeBaseLifeConfig(baseLifeCfg);
  const st = getPilotStorytellerState(pilot);
  const idxH = st.byFaction.hostile.ops.findIndex(
    (o) => o.id === opId && o.status === 'countdown'
  );
  const idxA =
    idxH === -1
      ? st.byFaction.allied.ops.findIndex(
          (o) => o.id === opId && o.status === 'countdown'
        )
      : -1;
  if (idxH === -1 && idxA === -1) {
    return { pilot, countered: false };
  }

  const faction: WorldOpFaction = idxH !== -1 ? 'hostile' : 'allied';
  const fState = st.byFaction[faction];
  const idx = idxH !== -1 ? idxH : idxA;
  const op = fState.ops[idx];
  const counteredOp: WorldOp = { ...op, status: 'countered' };
  const nextOps = fState.ops.filter((_, i) => i !== idx);
  const nextHistory = [...fState.history, counteredOp].slice(-WORLD_OP_HISTORY_MAX);
  const nextStoryteller = syncPilotStorytellerState(
    {
      ...st.byFaction,
      [faction]: {
        ...fState,
        ops: nextOps,
        history: nextHistory,
      },
    },
    st.worldFxOps
  );

  const newsEntry = makeWorldOpNews(day, counteredOp, 'counter');
  let nextPilot = removeCounterSabotageMission(pilot, op);
  const nextWorldNews = appendNewsCapped(
    nextPilot.worldNews,
    [newsEntry],
    lifeCfg.newsSize
  );
  nextPilot = {
    ...nextPilot,
    storyteller: nextStoryteller,
    ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
  };
  return { pilot: nextPilot, countered: true, news: newsEntry };
}

/**
 * Player clicks `[Căn cứ tự điều quân]` on a `chong_pha_hoai` mission:
 * resolves immediately by BR-12 force comparison.
 */
export function runCounterSabotageAutoNow(
  pilot: PilotAccount,
  opId: string,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): {
  ok: boolean;
  won: boolean;
  pilot: PilotAccount;
  news?: WorldNewsEntry;
} {
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const st = getPilotStorytellerState(pilot);
  const idx = st.byFaction.hostile.ops.findIndex(
    (o) => o.id === opId && o.status === 'countdown'
  );
  if (idx === -1) {
    return { ok: false, won: false, pilot };
  }
  const op = st.byFaction.hostile.ops[idx];
  const cmp = resolveCounterSabotageAutoComparison(pilot, op, day, adminConfig);
  if (cmp.defenderWon) {
    const res = resolveCounterSabotageMissionWin(pilot, op.id, day, lifeCfg);
    return { ok: true, won: true, pilot: res.pilot, news: res.news };
  }

  // Loss -> op becomes active immediately
  const activeOp: WorldOp = {
    ...op,
    status: 'active',
    activeFromDay: Math.max(0, Math.floor(day)),
  };
  const nextOps = st.byFaction.hostile.ops.map((o, i) =>
    i === idx ? activeOp : o
  );
  const nextStoryteller = syncPilotStorytellerState(
    {
      ...st.byFaction,
      hostile: {
        ...st.byFaction.hostile,
        ops: nextOps,
      },
    },
    st.worldFxOps
  );
  const newsEntry = makeWorldOpNews(day, activeOp, 'activate');
  let nextPilot = removeCounterSabotageMission(pilot, op);
  const nextWorldNews = appendNewsCapped(
    nextPilot.worldNews,
    [newsEntry],
    lifeCfg.newsSize
  );
  nextPilot = {
    ...nextPilot,
    storyteller: nextStoryteller,
    ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
  };
  return { ok: true, won: false, pilot: nextPilot, news: newsEntry };
}

/**
 * EVENT2-A: Computes assembled counter-attack force = sum of `'assault'` (Tấn công)
 * force-commit rows of all own operational bases adjacent to `targetSectorId`.
 * Same rule for both factions (`'allied'` and `'hostile'`).
 */
export function computeCounterAttackForce(
  pilot: PilotAccount,
  attackingFaction: WorldOpFaction,
  targetSectorId: string,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): {
  totalForce: number;
  nearestOwnBaseId?: string;
  byBase: Record<string, number>;
} {
  const adjOwn = [...neighbours(targetSectorId)]
    .sort()
    .filter((nid) => {
      const st = pilot.baseStates?.[nid];
      return (
        st &&
        st.status === 'operational' &&
        getSectorFaction(pilot, nid) === attackingFaction
      );
    });
  if (adjOwn.length === 0) {
    return { totalForce: 0, byBase: {} };
  }

  const byBase: Record<string, number> = {};
  let totalForce = 0;
  let bestBaseId = adjOwn[0];
  let bestForce = -1;

  for (const baseId of adjOwn) {
    const groups = computeCommittedGroupsForAuto(
      pilot,
      baseId,
      'assault',
      day,
      adminConfig
    );
    const count = groups.reduce((s, g) => s + g.total, 0);
    byBase[baseId] = count;
    totalForce += count;
    if (count > bestForce) {
      bestForce = count;
      bestBaseId = baseId;
    }
  }

  return {
    totalForce,
    nearestOwnBaseId: bestBaseId,
    byBase,
  };
}

/**
 * EVENT2-A: Applies `siegeHpLossPct`% (default 25%) of target base's max siege HP,
 * deducting shield first and overflowing into HP (floored at 1 HP).
 */
export function applyCounterAttackSiegeDamage(
  pilot: PilotAccount,
  targetSectorId: string,
  siegeHpLossPct = 25,
  adminConfig?: Partial<AdminConfig> | null
): {
  pilot: PilotAccount;
  shieldBefore: number;
  shieldAfter: number;
  hpBefore: number;
  hpAfter: number;
  rawDamage: number;
} {
  const node = getMapNodeById(targetSectorId);
  const targetState = pilot.baseStates?.[targetSectorId];
  if (!node || !targetState) {
    return {
      pilot,
      shieldBefore: 0,
      shieldAfter: 0,
      hpBefore: 0,
      hpAfter: 0,
      rawDamage: 0,
    };
  }
  const siege = getBaseSiege(
    targetState,
    node.baseType,
    adminConfig?.baseSiege,
    adminConfig?.baseLife,
    adminConfig?.baseTypes,
    node.baseTypeVariant
  );
  const pct = clamp(siegeHpLossPct, 0, 100);
  const rawDamage = Math.round((siege.maxHp * pct) / 100);
  const shieldDmg = Math.min(siege.shield, Math.max(0, rawDamage));
  const shieldAfter = Math.max(0, siege.shield - shieldDmg);
  const leftover = Math.max(0, rawDamage - shieldDmg);
  const hpAfter =
    leftover > 0 ? Math.max(1, siege.hp - leftover) : siege.hp;

  const nextBaseState: BaseRuntimeState = {
    ...targetState,
    siegeShield: shieldAfter,
    siegeHp: hpAfter,
    siegeMaxSnapshot: {
      hp: siege.maxHp,
      shield: siege.maxShield,
    },
  };
  return {
    pilot: {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [targetSectorId]: nextBaseState,
      },
    },
    shieldBefore: siege.shield,
    shieldAfter,
    hpBefore: siege.hp,
    hpAfter,
    rawDamage,
  };
}

function attachCounterAttackMission(
  pilot: PilotAccount,
  op: WorldOp
): { pilot: PilotAccount; missionId?: string } {
  if (op.faction !== 'allied' || !op.counterBaseId) {
    return { pilot };
  }
  const baseState = pilot.baseStates?.[op.counterBaseId];
  if (!baseState || getSectorFaction(pilot, op.counterBaseId) !== 'allied') {
    return { pilot };
  }
  const curLife = baseState.life ?? {
    tier: 1,
    pop: 100,
    supply: 100,
    security: 0,
    score: 0,
    fund: 0,
    garrison: { ready: 0, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    traits: [],
    buildings: [],
    lastUpdateDay: 0,
  };
  const rewardMultPct = Math.max(0, op.params?.rewardMultPct ?? 150);
  const rewardMult = round2(rewardMultPct / 100);
  const rewardCredits = Math.max(
    1,
    Math.round(DEFAULT_MISSION_REWARD_CREDITS * rewardMult)
  );
  const rewardWp = Math.max(1, Math.round(DEFAULT_MISSION_REWARD_WP * rewardMult));
  const targetNode = getMapNodeById(op.targetId);
  const missionId = `${WORLD_OP_MISSION_PREFIX}${op.id}`;
  const mission: BaseMission = {
    id: missionId,
    kind: 'phan_cong',
    targetId: op.targetId,
    opId: op.id,
    forceCount: op.forceCount ?? 0,
    rewardMult,
    expiresDay: op.endDay,
    size: targetNode?.squadSize ?? 4,
    rewardCredits,
    rewardWp,
  };
  const existing = (curLife.missions ?? []).filter(
    (m) => m.id !== missionId && m.opId !== op.id
  );
  return {
    missionId,
    pilot: {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [op.counterBaseId]: {
          ...baseState,
          life: {
            ...curLife,
            missions: [...existing, mission],
          },
        },
      },
    },
  };
}

function applyHostileCounterAttackRaid(
  pilot: PilotAccount,
  op: WorldOp
): PilotAccount {
  if (op.faction !== 'hostile' || op.kind !== 'phan_cong') {
    return pilot;
  }
  const targetState = pilot.baseStates?.[op.targetId];
  if (
    !targetState ||
    getSectorFaction(pilot, op.targetId) !== 'allied' ||
    targetState.status !== 'operational'
  ) {
    return pilot;
  }
  const fromSector =
    op.counterBaseId ??
    neighbours(op.targetId).find((nb) => getSectorFaction(pilot, nb) === 'hostile') ??
    null;
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [op.targetId]: {
        ...targetState,
        underAttack: true,
        attackCountdownMonths: Math.max(1, targetState.attackCountdownMonths || 1),
        attackFromSectorId: fromSector,
        raidDeadlineDay: op.endDay,
        raidFromWorldOp: true,
        raidForceCount: Math.max(0, Math.round(op.forceCount ?? 0)),
      },
    },
  };
}

/**
 * Resolves a VSS `phan_cong` counter-attack automatically by force comparison:
 * assembled `forceCount` vs defending target base garrison power.
 */
export function resolveCounterAttackAutoComparison(
  pilot: PilotAccount,
  op: WorldOp,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): { attackerWon: boolean; attackerPower: number; defenderPower: number } {
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const attackerBaseId = op.counterBaseId ?? op.sourceSectorId ?? op.targetId;
  const attackerState = pilot.baseStates?.[attackerBaseId];
  const targetState = pilot.baseStates?.[op.targetId];
  const targetNode = getMapNodeById(op.targetId);
  const opFaction: WorldOpFaction =
    op.faction === 'allied' ? 'allied' : 'hostile';
  const forceCount = Math.max(
    0,
    op.forceCount ??
      computeCounterAttackForce(pilot, opFaction, op.targetId, day, adminConfig)
        .totalForce
  );

  const attackerPower = attackerState?.life
    ? computeAutoCommittedPower(
        attackerBaseId,
        attackerState.life,
        opFaction,
        forceCount,
        lifeCfg,
        adminConfig
      )
    : forceCount * 10 + (forceCount > 0 ? 5 : 0);

  const defenderFaction: WorldOpFaction =
    opFaction === 'allied' ? 'hostile' : 'allied';
  const defCount = Math.max(
    1,
    targetState?.life?.garrison.ready ?? targetNode?.squadSize ?? 4
  );
  const defenderPower = targetState?.life
    ? computeAutoCommittedPower(
        op.targetId,
        targetState.life,
        defenderFaction,
        defCount,
        lifeCfg,
        adminConfig
      )
    : computeAutoEnemyPower(defCount);

  return {
    attackerWon: forceCount > 0 && attackerPower >= defenderPower,
    attackerPower,
    defenderPower,
  };
}

/**
 * Completes an active `phan_cong` op (when player wins manual assault or auto wins):
 * applies `siegeHpLossPct` (25%) siege HP loss (shield first) on `op.targetId`,
 * removes the board mission, moves op to history, and emits world news.
 */
export function resolveCounterAttackMissionWin(
  pilot: PilotAccount,
  opId: string,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): {
  pilot: PilotAccount;
  applied: boolean;
  siegeResult?: ReturnType<typeof applyCounterAttackSiegeDamage>;
  news?: WorldNewsEntry;
} {
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const st = getPilotStorytellerState(pilot);
  const idxA = st.byFaction.allied.ops.findIndex(
    (o) => o.id === opId && o.kind === 'phan_cong'
  );
  const idxH =
    idxA === -1
      ? st.byFaction.hostile.ops.findIndex(
          (o) => o.id === opId && o.kind === 'phan_cong'
        )
      : -1;
  if (idxA === -1 && idxH === -1) {
    return { pilot, applied: false };
  }

  const faction: WorldOpFaction = idxA !== -1 ? 'allied' : 'hostile';
  const fState = st.byFaction[faction];
  const idx = idxA !== -1 ? idxA : idxH;
  const op = fState.ops[idx];
  const siegeHpLossPct = op.params?.siegeHpLossPct ?? 25;

  let nextPilot = removeCounterSabotageMission(pilot, op);
  const siegeResult = applyCounterAttackSiegeDamage(
    nextPilot,
    op.targetId,
    siegeHpLossPct,
    adminConfig
  );
  nextPilot = siegeResult.pilot;

  const endedOp: WorldOp = { ...op, status: 'ended' };
  const nextOps = fState.ops.filter((_, i) => i !== idx);
  const nextHistory = [...fState.history, endedOp].slice(-WORLD_OP_HISTORY_MAX);
  const nextStoryteller = syncPilotStorytellerState(
    {
      ...st.byFaction,
      [faction]: {
        ...fState,
        ops: nextOps,
        history: nextHistory,
      },
    },
    st.worldFxOps
  );
  const newsEntry = makeWorldOpNews(day, endedOp, 'end');
  const nextWorldNews = appendNewsCapped(
    nextPilot.worldNews,
    [newsEntry],
    lifeCfg.newsSize
  );
  nextPilot = {
    ...nextPilot,
    storyteller: nextStoryteller,
    ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
  };

  return {
    pilot: nextPilot,
    applied: true,
    siegeResult,
    news: newsEntry,
  };
}

/**
 * Player clicks `[Căn cứ tự điều quân]` on a VSS `phan_cong` mission:
 * resolves immediately by force comparison.
 */
export function runCounterAttackAutoNow(
  pilot: PilotAccount,
  opId: string,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): {
  ok: boolean;
  won: boolean;
  pilot: PilotAccount;
  news?: WorldNewsEntry;
} {
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const st = getPilotStorytellerState(pilot);
  const idx = st.byFaction.allied.ops.findIndex(
    (o) => o.id === opId && o.kind === 'phan_cong'
  );
  if (idx === -1) {
    return { ok: false, won: false, pilot };
  }
  const op = st.byFaction.allied.ops[idx];
  const cmp = resolveCounterAttackAutoComparison(pilot, op, day, adminConfig);
  if (cmp.attackerWon) {
    const res = resolveCounterAttackMissionWin(pilot, op.id, day, adminConfig);
    return { ok: true, won: true, pilot: res.pilot, news: res.news };
  }

  // Loss -> remove mission & end op without siege damage
  const endedOp: WorldOp = { ...op, status: 'ended' };
  const nextOps = st.byFaction.allied.ops.filter((_, i) => i !== idx);
  const nextHistory = [...st.byFaction.allied.history, endedOp].slice(
    -WORLD_OP_HISTORY_MAX
  );
  const nextStoryteller = syncPilotStorytellerState(
    {
      ...st.byFaction,
      allied: {
        ...st.byFaction.allied,
        ops: nextOps,
        history: nextHistory,
      },
    },
    st.worldFxOps
  );
  let nextPilot = removeCounterSabotageMission(pilot, op);
  const newsEntry = makeWorldOpNews(day, endedOp, 'end');
  const nextWorldNews = appendNewsCapped(
    nextPilot.worldNews,
    [newsEntry],
    lifeCfg.newsSize
  );
  nextPilot = {
    ...nextPilot,
    storyteller: nextStoryteller,
    ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
  };
  return { ok: true, won: false, pilot: nextPilot, news: newsEntry };
}

/**
 * EVENT2-A: Reaction trigger after `defenderFaction` repels a raid or `tong_tan_cong`
 * assault at `defendedSectorId` coming from `sourceSectorId`.
 * Rolls `reactionChancePct` (default 40%) -> spawns a free `phan_cong` op against `sourceSectorId`.
 */
export function triggerCounterAttackReaction(
  pilot: PilotAccount,
  defenderFaction: WorldOpFaction,
  defendedSectorId: string,
  sourceSectorId: string | null | undefined,
  day: number,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random
): LaunchWorldOpResult {
  if (!sourceSectorId) {
    return { ok: false, reason: 'no_target', pilot, news: [] };
  }
  const cfg = sanitizeStorytellerConfig(adminConfig?.storyteller);
  if (!cfg.enabled) {
    return { ok: false, reason: 'disabled', pilot, news: [] };
  }
  const row = cfg.ops.find((o) => o.id === 'phan_cong');
  if (!row || !row.enabled) {
    return { ok: false, reason: 'disabled', pilot, news: [] };
  }
  const targetFaction: WorldOpFaction =
    defenderFaction === 'allied' ? 'hostile' : 'allied';
  if (getSectorFaction(pilot, sourceSectorId) !== targetFaction) {
    return { ok: false, reason: 'no_target', pilot, news: [] };
  }
  // Avoid duplicating an active counter-attack on the exact same source base
  const st = getPilotStorytellerState(pilot);
  if (
    st.byFaction[defenderFaction].ops.some(
      (o) => o.kind === 'phan_cong' && o.targetId === sourceSectorId
    )
  ) {
    return { ok: false, reason: 'max_active', pilot, news: [] };
  }

  const reactionChancePct = clamp(row.params?.reactionChancePct ?? 40, 0, 100);
  if (reactionChancePct <= 0 || rng() * 100 >= reactionChancePct) {
    return { ok: false, reason: 'disabled', pilot, news: [] };
  }

  return launchWorldOpForFaction(
    pilot,
    defenderFaction,
    'phan_cong',
    sourceSectorId,
    day,
    adminConfig,
    rng,
    { free: true, skipQuietCheck: true, sourceSectorId: defendedSectorId }
  );
}

export interface LaunchWorldOpOptions {
  free?: boolean;
  skipQuietCheck?: boolean;
  subKind?: SabotageSubKind;
  sourceSectorId?: string;
}

export interface LaunchWorldOpResult {
  ok: boolean;
  reason?:
    | 'disabled'
    | 'unknown_op'
    | 'insufficient_points'
    | 'no_target'
    | 'max_active'
    | 'quiet';
  op?: WorldOp;
  pilot: PilotAccount;
  news: WorldNewsEntry[];
}

/**
 * Starts a world operation for `faction` (used by enemy storyteller, VSS council approval,
 * commander `launchWorldOp`, and Admin "Tạo chiến dịch ngay").
 */
export function launchWorldOpForFaction(
  pilot: PilotAccount,
  faction: WorldOpFaction,
  kind: WorldOpKind | string,
  targetId: string | null | undefined,
  day: number,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random,
  opts?: LaunchWorldOpOptions
): LaunchWorldOpResult {
  const cfg = sanitizeStorytellerConfig(adminConfig?.storyteller);
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const row = cfg.ops.find((o) => o.id === kind);
  if (!row) {
    return { ok: false, reason: 'unknown_op', pilot, news: [] };
  }
  const safeDay = Math.max(0, Math.floor(day));
  const st = getPilotStorytellerState(pilot);
  const fState = st.byFaction[faction];

  if (!opts?.free && fState.points < row.cost) {
    return { ok: false, reason: 'insufficient_points', pilot, news: [] };
  }
  if (!opts?.skipQuietCheck && safeDay < fState.quietUntilDay) {
    return { ok: false, reason: 'quiet', pilot, news: [] };
  }
  if (
    !opts?.free &&
    cfg.maxActiveOps > 0 &&
    fState.ops.length >= cfg.maxActiveOps
  ) {
    return { ok: false, reason: 'max_active', pilot, news: [] };
  }

  const resolved = resolveOpTargetAndArea(
    pilot,
    faction,
    row,
    lifeCfg,
    rng,
    targetId,
    opts?.subKind
  );
  if (!resolved) {
    return { ok: false, reason: 'no_target', pilot, news: [] };
  }

  const countdownDays = Math.max(0, Math.floor(row.countdownDays));
  const durationDays = Math.max(1, Math.floor(row.durationDays));
  const activeFromDay = safeDay + countdownDays;
  const endDay = activeFromDay + durationDays;
  const opId = `${WORLD_OP_ID_PREFIX}${safeDay}_${worldOpSeq++}`;
  const status: WorldOpStatus = countdownDays > 0 ? 'countdown' : 'active';

  let op: WorldOp = {
    id: opId,
    faction,
    kind: row.id,
    ...(resolved.subKind ? { subKind: resolved.subKind } : {}),
    targetId: resolved.targetId,
    areaIds: resolved.areaIds,
    ...(resolved.counterBaseId ? { counterBaseId: resolved.counterBaseId } : {}),
    ...(opts?.sourceSectorId ? { sourceSectorId: opts.sourceSectorId } : {}),
    ...(resolved.convoyId ? { convoyId: resolved.convoyId } : {}),
    startDay: safeDay,
    activeFromDay,
    endDay,
    status,
    params: { ...row.params },
  };

  let nextPilot = pilot;
  const news: WorldNewsEntry[] = [];

  if (row.id === 'phan_cong') {
    const forceInfo = computeCounterAttackForce(
      nextPilot,
      faction,
      resolved.targetId,
      safeDay,
      adminConfig
    );
    op = {
      ...op,
      forceCount: forceInfo.totalForce,
      ...(forceInfo.nearestOwnBaseId
        ? { counterBaseId: forceInfo.nearestOwnBaseId }
        : {}),
    };
    if (faction === 'allied') {
      const attached = attachCounterAttackMission(nextPilot, op);
      nextPilot = attached.pilot;
      if (attached.missionId) {
        op = { ...op, missionId: attached.missionId };
      }
    } else {
      nextPilot = applyHostileCounterAttackRaid(nextPilot, op);
    }
    news.push(makeWorldOpNews(safeDay, op, 'buy'));
    news.push(makeWorldOpNews(safeDay, op, 'activate'));
  } else if (row.id === 'chan_doan_tiep_te' && resolved.convoyId) {
    const amb = triggerConvoyAmbush(
      nextPilot,
      resolved.convoyId,
      safeDay,
      adminConfig,
      { forcedByOp: true }
    );
    nextPilot = amb.pilot;
    news.push(makeWorldOpNews(safeDay, op, 'buy'));
    news.push(makeWorldOpNews(safeDay, op, 'activate'));
    if (amb.news) news.push(amb.news);
  } else if (row.id === 'chan_doan_tiep_te' && resolved.gearShipmentId) {
    const amb = triggerGearShipmentAmbush(
      nextPilot,
      resolved.gearShipmentId,
      safeDay,
      adminConfig,
      rng,
      { forcedByOp: true }
    );
    nextPilot = amb.pilot;
    news.push(makeWorldOpNews(safeDay, op, 'buy'));
    news.push(makeWorldOpNews(safeDay, op, 'activate'));
    if (amb.news) news.push(amb.news);
  } else {
    news.push(makeWorldOpNews(safeDay, op, 'buy'));
    if (status === 'countdown') {
      const attached = attachCounterSabotageMission(nextPilot, op, lifeCfg);
      nextPilot = attached.pilot;
      if (attached.missionId) {
        op = { ...op, missionId: attached.missionId };
      }
    } else {
      nextPilot = applyOffensiveActivationRaids(nextPilot, op, safeDay, lifeCfg);
      news.push(makeWorldOpNews(safeDay, op, 'activate'));
    }
  }

  const nextPoints = opts?.free
    ? fState.points
    : round2(Math.max(0, fState.points - row.cost));
  const quietDays =
    row.size === 'big' ? cfg.quietDaysAfterBig : cfg.quietDaysAfterSmall;
  const nextQuietUntil = opts?.free
    ? fState.quietUntilDay
    : Math.max(fState.quietUntilDay, safeDay + quietDays);

  const nextStoryteller = syncPilotStorytellerState(
    {
      ...st.byFaction,
      [faction]: {
        ...fState,
        points: nextPoints,
        quietUntilDay: nextQuietUntil,
        ops: [...fState.ops, op],
      },
    },
    st.worldFxOps
  );

  const nextWorldNews = appendNewsCapped(
    nextPilot.worldNews,
    news,
    lifeCfg.newsSize
  );

  return {
    ok: true,
    op,
    pilot: {
      ...nextPilot,
      storyteller: nextStoryteller,
      ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
    },
    news,
  };
}

function proposeVssCouncilOp(
  pilot: PilotAccount,
  row: WorldOpRowConfig,
  resolved: ResolvedOpTarget,
  day: number,
  nationCfg: NationConfig,
  rng: () => number
): PilotAccount {
  // Avoid spamming duplicate open council_op proposals
  const existingOpen = (pilot.nationInbox?.items ?? []).some(
    (it) => it.kind === 'council_op' && it.status === 'open'
  );
  if (existingOpen) return pilot;

  const action: NationInboxActionKey =
    row.id === 'tong_tan_cong' ? 'general_offensive' : 'counter_offensive';
  const risk = nationCfg.inbox.riskByAction[action] ?? 'medium';
  const seats = Math.max(
    1,
    Object.keys(pilot.managers?.byId ?? {}).length || 5
  );
  const votesFor = Math.min(seats, Math.max(Math.ceil(seats * 0.6), 1));
  const votesAgainst = Math.max(0, seats - votesFor);

  const created = createInboxItem(
    pilot,
    {
      kind: 'council_op',
      action,
      sectorId: resolved.targetId,
      amount: row.cost,
      createdDay: day,
      councilPick: 'approve',
      risk,
      payload: {
        opKind: row.id,
        targetId: resolved.targetId,
        ...(resolved.subKind ? { subKind: resolved.subKind } : {}),
        cost: row.cost,
        votesFor,
        votesAgainst,
      },
    },
    nationCfg
  );
  void rng;
  return created.pilot;
}

export interface DailyStorytellerResult {
  pilot: PilotAccount;
  news: WorldNewsEntry[];
}

/**
 * ITEM 2 + ITEM 3 + ITEM 3b:
 * Runs once per world day (called from `runLifeUpdate` after clashes).
 * - Cleans up expired/captured ops, auto-resolves expired countdowns via BR-12 force comparison.
 * - Accrues points for both factions (`hostile` and `allied`) and runs pacing mode.
 * - When `storyteller.enabled` is false: strict no-op (returns `pilot` unchanged).
 */
export function runStorytellerForDay(
  pilot: PilotAccount,
  day: number,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random
): DailyStorytellerResult {
  const cfg = sanitizeStorytellerConfig(adminConfig?.storyteller);
  if (!cfg.enabled) {
    return { pilot, news: [] };
  }

  const safeDay = Math.max(0, Math.floor(day));
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  const worldTimeCfg = adminConfig?.worldTime;
  const news: WorldNewsEntry[] = [];
  let workingPilot = pilot;
  let st = getPilotStorytellerState(workingPilot);

  // 1. Lifecycle pass for existing ops (both factions)
  const nextByFaction: {
    hostile: StorytellerFactionState;
    allied: StorytellerFactionState;
  } = {
    hostile: {
      ...st.byFaction.hostile,
      ops: [],
      history: [...st.byFaction.hostile.history],
    },
    allied: {
      ...st.byFaction.allied,
      ops: [],
      history: [...st.byFaction.allied.history],
    },
  };

  for (const faction of ['hostile', 'allied'] as const) {
    const fState = st.byFaction[faction];
    const targetExpectedFaction: WorldOpFaction =
      faction === 'hostile' ? 'allied' : 'hostile';

    for (const op of fState.ops) {
      // Check if target was captured (changed faction)
      const expectedFaction =
        op.subKind === 'tang_vien_tien_tuyen' ? faction : targetExpectedFaction;
      const curTargetFaction = getSectorFaction(workingPilot, op.targetId);
      if (curTargetFaction !== expectedFaction) {
        const endedOp: WorldOp = { ...op, status: 'ended' };
        nextByFaction[faction].history.push(endedOp);
        workingPilot = removeCounterSabotageMission(workingPilot, op);
        news.push(makeWorldOpNews(safeDay, endedOp, 'end'));
        continue;
      }

      // Check active op expiry
      if (op.status === 'active' && safeDay >= op.endDay) {
        if (op.kind === 'phan_cong' && op.faction === 'allied') {
          workingPilot = removeCounterSabotageMission(workingPilot, op);
          const cmp = resolveCounterAttackAutoComparison(
            workingPilot,
            op,
            safeDay,
            adminConfig
          );
          if (cmp.attackerWon) {
            const siegeHpLossPct = op.params?.siegeHpLossPct ?? 25;
            workingPilot = applyCounterAttackSiegeDamage(
              workingPilot,
              op.targetId,
              siegeHpLossPct,
              adminConfig
            ).pilot;
          }
        }
        const endedOp: WorldOp = { ...op, status: 'ended' };
        nextByFaction[faction].history.push(endedOp);
        news.push(makeWorldOpNews(safeDay, endedOp, 'end'));
        continue;
      }

      // Check countdown expiry -> auto counter mission via BR-12 force comparison
      if (op.status === 'countdown' && safeDay >= op.activeFromDay) {
        workingPilot = removeCounterSabotageMission(workingPilot, op);
        const cmp = resolveCounterSabotageAutoComparison(
          workingPilot,
          op,
          safeDay,
          adminConfig
        );
        if (cmp.defenderWon) {
          const counteredOp: WorldOp = { ...op, status: 'countered' };
          nextByFaction[faction].history.push(counteredOp);
          news.push(makeWorldOpNews(safeDay, counteredOp, 'counter'));
          continue;
        }
        const activeOp: WorldOp = { ...op, status: 'active' };
        workingPilot = applyOffensiveActivationRaids(
          workingPilot,
          activeOp,
          safeDay,
          lifeCfg
        );
        nextByFaction[faction].ops.push(activeOp);
        news.push(makeWorldOpNews(safeDay, activeOp, 'activate'));
        continue;
      }

      nextByFaction[faction].ops.push(op);
    }
  }

  // 2. Accrue daily points for both factions
  for (const faction of ['hostile', 'allied'] as const) {
    const gain = computeDailyStorytellerPointGain(
      workingPilot,
      faction,
      safeDay,
      cfg,
      nationCfg,
      worldTimeCfg
    );
    nextByFaction[faction].points = round2(
      Math.min(STORYTELLER_MAX_NUMBER, nextByFaction[faction].points + gain)
    );
  }

  st = syncPilotStorytellerState(nextByFaction, st.worldFxOps);
  workingPilot = {
    ...workingPilot,
    storyteller: st,
  };

  // 3. Pacing & purchases for both factions
  const enabledOps = cfg.ops.filter((o) => o.enabled && o.weight > 0);
  if (enabledOps.length > 0) {
    const maxEnabledCost = enabledOps.reduce(
      (max, o) => Math.max(max, o.cost),
      0
    );

    for (const faction of ['hostile', 'allied'] as const) {
      let curSt = getPilotStorytellerState(workingPilot);
      let fState = curSt.byFaction[faction];

      if (safeDay < fState.quietUntilDay) continue;
      if (cfg.maxActiveOps > 0 && fState.ops.length >= cfg.maxActiveOps) {
        continue;
      }

      if (cfg.mode === 'ngau_nhien' && rng() >= STORYTELLER_RANDOM_TRY_CHANCE) {
        continue;
      }
      if (cfg.mode === 'don_dap' && fState.points < 2 * maxEnabledCost) {
        continue;
      }

      const maxBuys =
        cfg.mode === 'don_dap'
          ? faction === 'allied'
            ? 1 // VSS proposes via council inbox (1 open proposal at a time)
            : 20
          : 1;

      let boughtAny = false;
      let boughtBig = false;

      for (let step = 0; step < maxBuys; step++) {
        curSt = getPilotStorytellerState(workingPilot);
        fState = curSt.byFaction[faction];
        // EVENT2-C: Hostile storyteller may buy & launch Mothership from world year 3 (cost 800, max 1/faction)
        if (faction === 'hostile') {
          const feCfg = sanitizeFleetEventsConfig(adminConfig?.fleetEvents);
          const msRow =
            feCfg.rows.find((r) => r.leaderKind === 'mothership' && r.enabled) ??
            (feCfg.enabled ? DEFAULT_MOTHERSHIP_ROW : null);
          if (
            feCfg.enabled &&
            msRow &&
            msRow.enabled &&
            !getActiveMothershipForFaction(workingPilot, 'hostile')
          ) {
            const msCost = Math.max(0, Math.floor(msRow.cost ?? 800));
            const msMinYear = Math.max(1, Math.floor(msRow.minWorldYear ?? 3));
            const curYear = computeWorldYearNumber(safeDay, adminConfig);
            if (curYear >= msMinYear && fState.points >= msCost) {
              const msRes = launchMothershipForFaction(
                workingPilot,
                'hostile',
                safeDay,
                adminConfig,
                rng,
                { rowId: msRow.id }
              );
              if (msRes.ok) {
                const nextStMs = syncPilotStorytellerState(
                  {
                    ...curSt.byFaction,
                    hostile: {
                      ...fState,
                      points: Math.max(0, fState.points - msCost),
                    },
                  },
                  curSt.worldFxOps
                );
                workingPilot = {
                  ...msRes.pilot,
                  storyteller: nextStMs,
                };
                boughtAny = true;
                boughtBig = true;
                break;
              }
            }
          }
        }
        if (cfg.maxActiveOps > 0 && fState.ops.length >= cfg.maxActiveOps) {
          break;
        }
        const affordable = enabledOps.filter((o) => o.cost <= fState.points);
        if (affordable.length === 0) break;

        // Filter to ops that have a valid frontier target
        const candidates: {
          row: WorldOpRowConfig;
          resolved: ResolvedOpTarget;
        }[] = [];
        for (const row of affordable) {
          const resolved = resolveOpTargetAndArea(
            workingPilot,
            faction,
            row,
            lifeCfg,
            rng
          );
          if (resolved) {
            candidates.push({ row, resolved });
          }
        }
        if (candidates.length === 0) break;

        const chosen = pickWeighted(
          candidates.map((c) => ({ item: c, weight: c.row.weight })),
          rng
        );
        if (!chosen) break;

        if (faction === 'allied') {
          // ITEM 3b: VSS never buys alone -> propose council_op inbox item
          workingPilot = proposeVssCouncilOp(
            workingPilot,
            chosen.row,
            chosen.resolved,
            safeDay,
            nationCfg,
            rng
          );
          break;
        }

        const launched = launchWorldOpForFaction(
          workingPilot,
          faction,
          chosen.row.id,
          chosen.resolved.targetId,
          safeDay,
          adminConfig,
          rng,
          { skipQuietCheck: true, subKind: chosen.resolved.subKind }
        );
        if (!launched.ok) break;
        workingPilot = launched.pilot;
        news.push(...launched.news);
        boughtAny = true;
        if (chosen.row.size === 'big') boughtBig = true;
      }

      if (boughtAny && faction === 'hostile') {
        // Ensure wave quiet window uses big quiet days if any big op was bought
        curSt = getPilotStorytellerState(workingPilot);
        const quietDays = boughtBig
          ? cfg.quietDaysAfterBig
          : cfg.quietDaysAfterSmall;
        const nextSt = syncPilotStorytellerState(
          {
            ...curSt.byFaction,
            hostile: {
              ...curSt.byFaction.hostile,
              quietUntilDay: safeDay + quietDays,
            },
          },
          curSt.worldFxOps
        );
        workingPilot = {
          ...workingPilot,
          storyteller: nextSt,
        };
      }
    }
  }

  const finalWorldNews = appendNewsCapped(
    workingPilot.worldNews,
    news,
    lifeCfg.newsSize
  );
  return {
    pilot: {
      ...workingPilot,
      ...(finalWorldNews !== undefined ? { worldNews: finalWorldNews } : {}),
    },
    news,
  };
}

/**
 * Visibility filter (ITEM 3):
 * - General offensive and ops targeting our bases are public.
 * - Hostile `tang_vien_tien_tuyen` (targeting a hostile base) is listed only when its base has intel >= 1.
 */
export function getVisibleWorldOps(
  pilot: Pick<
    PilotAccount,
    'storyteller' | 'baseStates' | 'unlockedSectorIds' | 'worldClock' | 'admirals'
  >
): WorldOp[] {
  const st = getPilotStorytellerState(pilot);
  return st.ops.filter((op) => {
    if (op.faction === 'allied') return true;
    if (op.kind === 'tong_tan_cong') return true;
    if (op.subKind === 'tang_vien_tien_tuyen') {
      return getEnemyIntelLevel(pilot, op.targetId) >= 1;
    }
    return true;
  });
}

/**
 * Returns active allied `tong_tan_cong` target/area sectorIds where assault battles are offered.
 */
export function isAlliedOffensiveAreaSector(
  pilot: Pick<PilotAccount, 'storyteller'>,
  sectorId: string
): boolean {
  const st = getPilotStorytellerState(pilot);
  return st.byFaction.allied.ops.some(
    (op) =>
      op.status === 'active' &&
      op.kind === 'tong_tan_cong' &&
      op.areaIds.includes(sectorId)
  );
}

/**
 * ITEM 3b: Allied `tong_tan_cong` doubles clash chance on frontier pairs touching its hostile area.
 */
export function getWorldOpClashChanceMult(
  pilot: Pick<PilotAccount, 'storyteller'>,
  hostileId: string
): number {
  const st = getPilotStorytellerState(pilot);
  let mult = 1;
  for (const op of st.byFaction.allied.ops) {
    if (
      op.status === 'active' &&
      op.kind === 'tong_tan_cong' &&
      op.areaIds.includes(hostileId)
    ) {
      const pct = op.params?.clashMultPct ?? 200;
      mult = Math.max(mult, Math.max(1, pct / 100));
    }
  }
  return mult;
}

export interface WorldOpBattleModsResult {
  ally: BattleUnitEventModifiers;
  enemy: BattleUnitEventModifiers;
  allyShipPct: number;
  enemyShipPct: number;
  allyLevelPlus: number;
  enemyLevelPlus: number;
  worldOps: BattleWorldOpTag[];
}

/**
 * ITEM 4: Computes battle modifiers and header tags from active WorldOps affecting `sectorId`.
 */
export function getWorldOpBattleMods(
  pilot: Pick<PilotAccount, 'storyteller' | 'worldFxOps'>,
  sectorId: string
): WorldOpBattleModsResult {
  const ally: BattleUnitEventModifiers = { ...ZERO_BATTLE_UNIT_EVENT_MODIFIERS };
  const enemy: BattleUnitEventModifiers = { ...ZERO_BATTLE_UNIT_EVENT_MODIFIERS };
  let allyShipPct = 0;
  let enemyShipPct = 0;
  let allyLevelPlus = 0;
  let enemyLevelPlus = 0;
  const worldOps: BattleWorldOpTag[] = [];

  const st = getPilotStorytellerState(pilot);
  for (const op of st.ops) {
    if (op.status !== 'active') continue;
    if (!op.areaIds.includes(sectorId)) continue;

    let affected = false;
    if (op.kind === 'tong_tan_cong') {
      const shipPct = op.params?.shipPct ?? 20;
      if (op.faction === 'hostile') {
        enemyShipPct += shipPct;
        affected = true;
      } else {
        allyShipPct += shipPct;
        affected = true;
      }
    } else if (op.kind === 'pha_hoai') {
      if (op.subKind === 'gay_nhieu_radar') {
        const dmgPct = op.params?.radarDamagePct ?? -10;
        const critPct = op.params?.radarCritRatePct ?? -5;
        if (op.faction === 'hostile') {
          ally.damagePct += dmgPct;
          ally.critRatePct += critPct;
          affected = true;
        } else {
          enemy.damagePct += dmgPct;
          enemy.critRatePct += critPct;
          affected = true;
        }
      } else if (op.subKind === 'tang_vien_tien_tuyen') {
        const lvPlus = op.params?.reinforceLevelPlus ?? 2;
        if (op.faction === 'hostile') {
          enemyLevelPlus += lvPlus;
          affected = true;
        } else {
          allyLevelPlus += lvPlus;
          affected = true;
        }
      } else if (op.subKind === 'phong_toa_tiep_te') {
        // Affects base economy/supply, still tag in battle header at target
        affected = true;
      }
    }

    if (affected) {
      worldOps.push({
        id: op.id,
        kind: op.kind,
        ...(op.subKind ? { subKind: op.subKind } : {}),
        faction: op.faction,
      });
    }
  }

  // PART A (FX-CV-FREE-ALL): World area effects apply identically to both sides
  const worldFxRes = getWorldFxBattleModsForSector(pilot, sectorId);
  if (worldFxRes.ops.length > 0) {
    const m = worldFxRes.mods;
    ally.damagePct += m.damagePct;
    enemy.damagePct += m.damagePct;
    ally.shieldPct += m.shieldPct;
    enemy.shieldPct += m.shieldPct;
    ally.spRegenPct += m.spRegenPct;
    enemy.spRegenPct += m.spRegenPct;
    ally.critRatePct += m.critRatePct;
    enemy.critRatePct += m.critRatePct;
    ally.evaPct = (ally.evaPct ?? 0) + (m.evaPct ?? 0);
    enemy.evaPct = (enemy.evaPct ?? 0) + (m.evaPct ?? 0);
    ally.shieldRegenPct = (ally.shieldRegenPct ?? 0) + (m.shieldRegenPct ?? 0);
    enemy.shieldRegenPct = (enemy.shieldRegenPct ?? 0) + (m.shieldRegenPct ?? 0);
    ally.startHpPct = (ally.startHpPct ?? 0) + (m.startHpPct ?? 0);
    enemy.startHpPct = (enemy.startHpPct ?? 0) + (m.startHpPct ?? 0);
    ally.stealthEvaPct = (ally.stealthEvaPct ?? 0) + (m.stealthEvaPct ?? 0);
    enemy.stealthEvaPct = (enemy.stealthEvaPct ?? 0) + (m.stealthEvaPct ?? 0);
    for (const fxOp of worldFxRes.ops) {
      worldOps.push({
        id: fxOp.id,
        kind: 'world_fx',
        ...(fxOp.fxId ? { fxId: fxOp.fxId } : {}),
        faction: 'world',
      });
    }
  }

  return {
    ally,
    enemy,
    allyShipPct,
    enemyShipPct,
    allyLevelPlus,
    enemyLevelPlus,
    worldOps,
  };
}

/**
 * ITEM 4: Base-effect provider `'world_op'` for supply blockade (`phong_toa_tiep_te`)
 * and PART A world area effects (`world_fx`).
 */
export function worldOpBaseEffectProvider(
  pilot: PilotAccount,
  sectorId: string
): BaseEffectRow[] {
  const st = getPilotStorytellerState(pilot);
  const rows: BaseEffectRow[] = [];
  for (const op of st.ops) {
    if (op.status !== 'active') continue;
    if (op.kind !== 'pha_hoai' || op.subKind !== 'phong_toa_tiep_te') continue;
    if (op.targetId !== sectorId) continue;
    const src = `world_op:${op.id}`;
    rows.push(
      {
        key: 'supplyDecayPct',
        value: op.params?.supplyDecayPct ?? 100,
        src,
      },
      {
        key: 'incomePct',
        value: op.params?.incomePct ?? -20,
        src,
      }
    );
  }
  rows.push(...getWorldFxBaseEffectRows(pilot, sectorId));
  return rows;
}

registerBaseEffectProvider('world_op', worldOpBaseEffectProvider);

/**
 * ITEM 3b: Nation inbox handler for `'council_op'` (approves and launches VSS op).
 */
export function applyCouncilOpInboxHandler(
  ctx: InboxKindApplyContext
): InboxKindApplyResult {
  const { pilot, item, choice, day, baseLifeCfg, nationCfg } = ctx;
  if (choice === 'reject') {
    return { ok: true, status: 'rejected', pilot };
  }
  const payload = (item.payload ?? {}) as Record<string, unknown>;
  const opKind =
    typeof payload.opKind === 'string' ? payload.opKind : 'pha_hoai';
  const targetId =
    typeof payload.targetId === 'string' ? payload.targetId : item.sectorId;
  const subKind =
    typeof payload.subKind === 'string' &&
    VALID_SABOTAGE_SUBKINDS.has(payload.subKind as SabotageSubKind)
      ? (payload.subKind as SabotageSubKind)
      : undefined;

  const res = launchWorldOpForFaction(
    pilot,
    'allied',
    opKind,
    targetId,
    day,
    {
      baseLife: baseLifeCfg,
      nation: nationCfg,
    },
    Math.random,
    { skipQuietCheck: true, subKind }
  );
  if (!res.ok) {
    return { ok: false, reason: 'invalid_choice' };
  }
  return {
    ok: true,
    status: 'approved',
    pilot: res.pilot,
  };
}

registerInboxKindHandler('council_op', applyCouncilOpInboxHandler);

/**
 * Admin testing helper: clears all active ops, history, and op-linked counter missions/raids.
 */
export function clearAllWorldOps(pilot: PilotAccount): PilotAccount {
  const st = getPilotStorytellerState(pilot);
  let nextPilot = pilot;
  for (const op of st.ops) {
    nextPilot = removeCounterSabotageMission(nextPilot, op);
  }
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...nextPilot.baseStates,
  };
  let touchedBases = false;
  for (const node of getMapNodes()) {
    const bs = nextBaseStates[node.id];
    if (bs?.raidFromWorldOp) {
      const { raidFromWorldOp: _f, raidDeadlineDay: _d, ...rest } = bs;
      nextBaseStates[node.id] = {
        ...rest,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      };
      touchedBases = true;
    }
  }
  return {
    ...nextPilot,
    ...(touchedBases ? { baseStates: nextBaseStates } : {}),
    storyteller: syncPilotStorytellerState({
      hostile: {
        ...st.byFaction.hostile,
        ops: [],
        history: [],
        quietUntilDay: 0,
      },
      allied: {
        ...st.byFaction.allied,
        ops: [],
        history: [],
        quietUntilDay: 0,
      },
    }),
  };
}
