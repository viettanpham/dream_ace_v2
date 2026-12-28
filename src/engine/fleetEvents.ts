import { getMapNodeById, getMapNodes } from '../data/maps';
import { getMothershipSkillsForMk } from '../data/skills';
import type {
  ActiveFleetEvent,
  AdminConfig,
  BaseLifeSecurityBandKey,
  BaseMission,
  BattleSize,
  CombatSide,
  CombatUnit,
  FleetEventFaction,
  FleetEventLeaderAppears,
  FleetEventLeaderKind,
  FleetEventLeaderRow,
  FleetEventRowConfig,
  FleetEventsConfig,
  PilotAccount,
  PilotFleetEventsState,
  WorldNewsEntry,
} from '../types/game';
import { computeCommittedGroupsForAuto } from './autoMissions';
import { getSecurityBand } from './baseLife';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getBaseSiege } from './baseSiege';
import { getSectorFaction, neighbours } from './frontline';
import { registerConvoyAmbushBonusProvider } from './supplyConvoys';

export const FLEET_EVENT_MAX_NUMBER = 999_999_999;
export const FLEET_EVENT_MAX_BATTLE_SIZE = 50;
export const FLEET_EVENT_ID_PREFIX = 'fevt_' as const;
export const FLEET_EVENT_MISSION_PREFIX = 'bm_fevt_' as const;
const FLEET_EVENT_HISTORY_MAX = 16;

export const DEFAULT_PIRATE_SEASON_BANNER =
  'Mùa cướp biển: thủ lĩnh cướp biển {leader} cùng tùy tùng đoàn {fleet} {count} GEAR đang bành trướng ở khu vực {bases} — các chiến sĩ hãy nhanh chóng tiêu diệt!';

const DEFAULT_PIRATE_LEADERS = [
  'Kael Vex',
  'Draxen Kor',
  'Rhea Vane',
  'Torin Skull',
  'Marek Fang',
];

const DEFAULT_PIRATE_FLEETS = [
  'Huyết Lang',
  'Hắc Điểu',
  'Bão Cát',
  'Lưỡi Hái Đỏ',
  'Sóng Đen',
];

export const DEFAULT_PIRATE_SEASON_ROW: FleetEventRowConfig = {
  id: 'mua_cuop_bien',
  enabled: true,
  name: 'Mùa cướp biển',
  bannerTemplate: DEFAULT_PIRATE_SEASON_BANNER,
  leaderNames: [...DEFAULT_PIRATE_LEADERS],
  fleetNames: [...DEFAULT_PIRATE_FLEETS],
  leaderKind: 'gear',
  leaderAppears: 'final',
  leaderRow: 'any',
  poolStartMin: 30,
  poolStartMax: 100,
  poolMaxMult: 2,
  battleMin: 4,
  battleMax: 20,
  battleCapMultOfBase: 2,
  poolLossOnWinPct: 50,
  poolGainOnLossPct: 50,
  finalAt: 10,
  growthAmount: 0,
  growthEveryDays: 0,
  defendWinBonus: 0,
  retreatBonus: 0,
  allowRetreat: false,
  leaderLevelPlus: 3,
  leaderHpMult: 2,
  prizeMult: 5,
  escapePrizeMin: 0,
  escapePrizeMax: 0,
  stunStacks: 10,
  durationDays: 45,
  areaHops: 2,
  spawnChancePctPerDay: 0.55,
  pirateSpawnMult: 2,
  tradeMultPct: 50,
  convoyAmbushBonus: 20,
  pauseTangVien: true,
  allowAllIn: true,
  allInLabel: 'Toàn lực xuất kích',
};

export const DEFAULT_MOTHERSHIP_BANNER =
  'Tàu mẹ {leader} ({fleet}) cùng {count} hộ tống đã xuất hiện tại khu vực {bases}!';

const DEFAULT_MOTHERSHIP_LEADERS = [
  'Leviathan',
  'Aegis Prime',
  'Hyperion',
  'Dreadnought IX',
  'Sovereign',
];

const DEFAULT_MOTHERSHIP_FLEETS = [
  'Hạm đội Hộ vệ Đế quốc',
  'Đoàn Tàu Mẹ Tiên phong',
  'Chiến đoàn Trọng pháo',
  'Hạm đội Bão Thép',
];

export const DEFAULT_MOTHERSHIP_ROW: FleetEventRowConfig = {
  id: 'tau_me',
  enabled: true,
  name: 'Tàu mẹ',
  bannerTemplate: DEFAULT_MOTHERSHIP_BANNER,
  leaderNames: [...DEFAULT_MOTHERSHIP_LEADERS],
  fleetNames: [...DEFAULT_MOTHERSHIP_FLEETS],
  leaderKind: 'mothership',
  leaderAppears: 'always',
  leaderRow: 'rear',
  poolStartMin: 30,
  poolStartMax: 30,
  poolMaxMult: 2,
  battleMin: 10,
  battleMax: 30,
  battleCapMultOfBase: 0,
  poolLossOnWinPct: 50,
  poolGainOnLossPct: 50,
  finalAt: 0,
  growthAmount: 1,
  growthEveryDays: 3,
  defendWinBonus: 5,
  retreatBonus: 3,
  allowRetreat: true,
  leaderLevelPlus: 3,
  leaderHpMult: 30,
  prizeMult: 10,
  escapePrizeMin: 3,
  escapePrizeMax: 5,
  stunStacks: 12,
  durationDays: 30,
  areaHops: 2,
  spawnChancePctPerDay: 0,
  pirateSpawnMult: 1,
  tradeMultPct: 100,
  convoyAmbushBonus: 0,
  pauseTangVien: false,
  allowAllIn: true,
  allInLabel: 'Toàn lực xuất kích',
  minWorldYear: 3,
  cost: 800,
  maxPerFaction: 1,
  auraExtraGear: 2,
  auraDmgPct: 10,
  hostDefendJoinPct: 30,
  hostDefendLowHpPct: 30,
  repairHpPctPerDay: 1,
  repairShieldPctPerDay: 3,
  recentBattleDays: 2,
  recentBattleRepairMultPct: 10,
  deathShieldLossPct: 20,
};

export const DEFAULT_FLEET_EVENTS_CONFIG: FleetEventsConfig = {
  enabled: true,
  rows: [
    {
      ...DEFAULT_PIRATE_SEASON_ROW,
      leaderNames: [...DEFAULT_PIRATE_LEADERS],
      fleetNames: [...DEFAULT_PIRATE_FLEETS],
    },
    {
      ...DEFAULT_MOTHERSHIP_ROW,
      leaderNames: [...DEFAULT_MOTHERSHIP_LEADERS],
      fleetNames: [...DEFAULT_MOTHERSHIP_FLEETS],
    },
  ],
};

let fleetEventSeq = 1;

function clampNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function clampInt(
  value: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  return Math.floor(clampNumber(value, fallback, min, max));
}

function sanitizeStringList(raw: unknown, fallback: string[]): string[] {
  if (!Array.isArray(raw)) return [...fallback];
  const cleaned = raw
    .map((s) => (typeof s === 'string' ? s.trim() : ''))
    .filter((s) => s.length > 0);
  return cleaned.length > 0 ? cleaned : [...fallback];
}

export function cloneFleetEventRow(row: FleetEventRowConfig): FleetEventRowConfig {
  return {
    ...row,
    leaderNames: [...row.leaderNames],
    fleetNames: [...row.fleetNames],
  };
}

export function sanitizeFleetEventRow(
  raw: unknown,
  fallback: FleetEventRowConfig = DEFAULT_PIRATE_SEASON_ROW
): FleetEventRowConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const id =
    typeof r.id === 'string' && r.id.trim().length > 0
      ? r.id.trim()
      : fallback.id;
  const leaderKind: FleetEventLeaderKind =
    r.leaderKind === 'mothership' || r.leaderKind === 'gear'
      ? r.leaderKind
      : fallback.leaderKind;
  const leaderAppears: FleetEventLeaderAppears =
    r.leaderAppears === 'always' || r.leaderAppears === 'final'
      ? r.leaderAppears
      : fallback.leaderAppears;
  const leaderRow: FleetEventLeaderRow =
    r.leaderRow === 'rear' || r.leaderRow === 'any'
      ? r.leaderRow
      : fallback.leaderRow;

  const poolStartMin = clampInt(
    r.poolStartMin,
    fallback.poolStartMin,
    0,
    FLEET_EVENT_MAX_NUMBER
  );
  const poolStartMax = Math.max(
    poolStartMin,
    clampInt(r.poolStartMax, fallback.poolStartMax, 0, FLEET_EVENT_MAX_NUMBER)
  );
  const battleMin = clampInt(
    r.battleMin,
    fallback.battleMin,
    0,
    FLEET_EVENT_MAX_NUMBER
  );
  const battleMax = Math.max(
    battleMin,
    clampInt(r.battleMax, fallback.battleMax, 0, FLEET_EVENT_MAX_NUMBER)
  );
  const escapePrizeMin = clampNumber(
    r.escapePrizeMin,
    fallback.escapePrizeMin,
    0,
    FLEET_EVENT_MAX_NUMBER
  );
  const escapePrizeMax = Math.max(
    escapePrizeMin,
    clampNumber(r.escapePrizeMax, fallback.escapePrizeMax, 0, FLEET_EVENT_MAX_NUMBER)
  );

  const out: FleetEventRowConfig = {
    id,
    enabled: typeof r.enabled === 'boolean' ? r.enabled : fallback.enabled,
    name:
      typeof r.name === 'string' && r.name.trim().length > 0
        ? r.name.trim()
        : fallback.name,
    bannerTemplate:
      typeof r.bannerTemplate === 'string' && r.bannerTemplate.trim().length > 0
        ? r.bannerTemplate
        : fallback.bannerTemplate,
    leaderNames: sanitizeStringList(r.leaderNames, fallback.leaderNames),
    fleetNames: sanitizeStringList(r.fleetNames, fallback.fleetNames),
    leaderKind,
    leaderAppears,
    leaderRow,
    poolStartMin,
    poolStartMax,
    poolMaxMult: clampNumber(r.poolMaxMult, fallback.poolMaxMult, 0, FLEET_EVENT_MAX_NUMBER),
    battleMin,
    battleMax,
    battleCapMultOfBase: clampNumber(
      r.battleCapMultOfBase,
      fallback.battleCapMultOfBase,
      0,
      FLEET_EVENT_MAX_NUMBER
    ),
    poolLossOnWinPct: clampNumber(r.poolLossOnWinPct, fallback.poolLossOnWinPct, 0, 100),
    poolGainOnLossPct: clampNumber(r.poolGainOnLossPct, fallback.poolGainOnLossPct, 0, 100),
    finalAt: clampInt(r.finalAt, fallback.finalAt, 0, FLEET_EVENT_MAX_NUMBER),
    growthAmount: clampInt(r.growthAmount, fallback.growthAmount, 0, FLEET_EVENT_MAX_NUMBER),
    growthEveryDays: clampInt(r.growthEveryDays, fallback.growthEveryDays, 0, FLEET_EVENT_MAX_NUMBER),
    defendWinBonus: clampInt(r.defendWinBonus, fallback.defendWinBonus, 0, FLEET_EVENT_MAX_NUMBER),
    retreatBonus: clampInt(r.retreatBonus, fallback.retreatBonus, 0, FLEET_EVENT_MAX_NUMBER),
    allowRetreat:
      typeof r.allowRetreat === 'boolean' ? r.allowRetreat : fallback.allowRetreat,
    leaderLevelPlus: clampInt(r.leaderLevelPlus, fallback.leaderLevelPlus, 0, FLEET_EVENT_MAX_NUMBER),
    leaderHpMult: clampNumber(r.leaderHpMult, fallback.leaderHpMult, 0, FLEET_EVENT_MAX_NUMBER),
    prizeMult: clampNumber(r.prizeMult, fallback.prizeMult, 0, FLEET_EVENT_MAX_NUMBER),
    escapePrizeMin,
    escapePrizeMax,
    stunStacks: clampInt(r.stunStacks, fallback.stunStacks, 0, FLEET_EVENT_MAX_NUMBER),
    durationDays: clampInt(r.durationDays, fallback.durationDays, 0, FLEET_EVENT_MAX_NUMBER),
    areaHops: clampInt(r.areaHops, fallback.areaHops, 0, FLEET_EVENT_MAX_NUMBER),
    spawnChancePctPerDay: clampNumber(
      r.spawnChancePctPerDay,
      fallback.spawnChancePctPerDay,
      0,
      100
    ),
    pirateSpawnMult: clampNumber(
      r.pirateSpawnMult,
      fallback.pirateSpawnMult,
      0,
      FLEET_EVENT_MAX_NUMBER
    ),
    tradeMultPct: clampNumber(r.tradeMultPct, fallback.tradeMultPct, 0, 100),
    convoyAmbushBonus: clampNumber(r.convoyAmbushBonus, fallback.convoyAmbushBonus, 0, 100),
    pauseTangVien:
      typeof r.pauseTangVien === 'boolean' ? r.pauseTangVien : fallback.pauseTangVien,
    allowAllIn:
      typeof r.allowAllIn === 'boolean' ? r.allowAllIn : fallback.allowAllIn,
    allInLabel:
      typeof r.allInLabel === 'string' && r.allInLabel.trim().length > 0
        ? r.allInLabel.trim()
        : fallback.allInLabel,
  };

  if (r.minWorldYear !== undefined || fallback.minWorldYear !== undefined) {
    out.minWorldYear = clampInt(
      r.minWorldYear,
      fallback.minWorldYear ?? 1,
      0,
      FLEET_EVENT_MAX_NUMBER
    );
  }
  if (r.cost !== undefined || fallback.cost !== undefined) {
    out.cost = clampInt(r.cost, fallback.cost ?? 0, 0, FLEET_EVENT_MAX_NUMBER);
  }
  if (r.maxPerFaction !== undefined || fallback.maxPerFaction !== undefined) {
    out.maxPerFaction = clampInt(
      r.maxPerFaction,
      fallback.maxPerFaction ?? 1,
      0,
      FLEET_EVENT_MAX_NUMBER
    );
  }
  if (r.auraExtraGear !== undefined || fallback.auraExtraGear !== undefined) {
    out.auraExtraGear = clampInt(
      r.auraExtraGear,
      fallback.auraExtraGear ?? 0,
      0,
      FLEET_EVENT_MAX_NUMBER
    );
  }
  if (r.auraDmgPct !== undefined || fallback.auraDmgPct !== undefined) {
    out.auraDmgPct = clampNumber(r.auraDmgPct, fallback.auraDmgPct ?? 0, 0, 100);
  }
  if (r.hostDefendJoinPct !== undefined || fallback.hostDefendJoinPct !== undefined) {
    out.hostDefendJoinPct = clampNumber(
      r.hostDefendJoinPct,
      fallback.hostDefendJoinPct ?? 30,
      0,
      100
    );
  }
  if (r.hostDefendLowHpPct !== undefined || fallback.hostDefendLowHpPct !== undefined) {
    out.hostDefendLowHpPct = clampNumber(
      r.hostDefendLowHpPct,
      fallback.hostDefendLowHpPct ?? 30,
      0,
      100
    );
  }
  if (r.repairHpPctPerDay !== undefined || fallback.repairHpPctPerDay !== undefined) {
    out.repairHpPctPerDay = clampNumber(
      r.repairHpPctPerDay,
      fallback.repairHpPctPerDay ?? 1,
      0,
      100
    );
  }
  if (r.repairShieldPctPerDay !== undefined || fallback.repairShieldPctPerDay !== undefined) {
    out.repairShieldPctPerDay = clampNumber(
      r.repairShieldPctPerDay,
      fallback.repairShieldPctPerDay ?? 3,
      0,
      100
    );
  }
  if (r.recentBattleDays !== undefined || fallback.recentBattleDays !== undefined) {
    out.recentBattleDays = clampInt(
      r.recentBattleDays,
      fallback.recentBattleDays ?? 2,
      0,
      FLEET_EVENT_MAX_NUMBER
    );
  }
  if (r.recentBattleRepairMultPct !== undefined || fallback.recentBattleRepairMultPct !== undefined) {
    out.recentBattleRepairMultPct = clampNumber(
      r.recentBattleRepairMultPct,
      fallback.recentBattleRepairMultPct ?? 10,
      0,
      100
    );
  }
  if (r.deathShieldLossPct !== undefined || fallback.deathShieldLossPct !== undefined) {
    out.deathShieldLossPct = clampNumber(
      r.deathShieldLossPct,
      fallback.deathShieldLossPct ?? 20,
      0,
      100
    );
  }

  return out;
}

export function cloneFleetEventsConfig(
  cfg: FleetEventsConfig = DEFAULT_FLEET_EVENTS_CONFIG
): FleetEventsConfig {
  return {
    enabled: cfg.enabled,
    rows: cfg.rows.map(cloneFleetEventRow),
  };
}

export function sanitizeFleetEventsConfig(raw?: unknown): FleetEventsConfig {
  if (!raw || typeof raw !== 'object') {
    return cloneFleetEventsConfig(DEFAULT_FLEET_EVENTS_CONFIG);
  }
  const obj = raw as Partial<FleetEventsConfig>;
  const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : true;
  if (!Array.isArray(obj.rows)) {
    return {
      enabled,
      rows: DEFAULT_FLEET_EVENTS_CONFIG.rows.map(cloneFleetEventRow),
    };
  }
  const seen = new Set<string>();
  const rows: FleetEventRowConfig[] = [];
  for (const item of obj.rows) {
    const rawId =
      item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string'
        ? (item as { id: string }).id.trim()
        : '';
    const defaultMatch =
      DEFAULT_FLEET_EVENTS_CONFIG.rows.find((d) => d.id === rawId) ??
      DEFAULT_PIRATE_SEASON_ROW;
    const clean = sanitizeFleetEventRow(item, defaultMatch);
    if (seen.has(clean.id)) continue;
    seen.add(clean.id);
    rows.push(clean);
  }
  return { enabled, rows };
}

export function duplicateFleetEventRow(
  rows: readonly FleetEventRowConfig[],
  sourceId: string
): FleetEventRowConfig[] {
  const source = rows.find((r) => r.id === sourceId);
  if (!source) return rows.map(cloneFleetEventRow);
  const existingIds = new Set(rows.map((r) => r.id));
  let idx = 2;
  let nextId = `${source.id}_copy_${idx}`;
  while (existingIds.has(nextId)) {
    idx += 1;
    nextId = `${source.id}_copy_${idx}`;
  }
  const copy: FleetEventRowConfig = {
    ...cloneFleetEventRow(source),
    id: nextId,
    name: `${source.name} (${idx})`,
  };
  return [...rows.map(cloneFleetEventRow), copy];
}

export function deleteFleetEventRow(
  rows: readonly FleetEventRowConfig[],
  rowId: string
): FleetEventRowConfig[] {
  return rows.filter((r) => r.id !== rowId).map(cloneFleetEventRow);
}

export function getFleetEventRow(
  cfg: Partial<FleetEventsConfig> | null | undefined,
  rowId: string
): FleetEventRowConfig | undefined {
  const clean = sanitizeFleetEventsConfig(cfg);
  return clean.rows.find((r) => r.id === rowId);
}

export function sanitizeActiveFleetEvent(raw: unknown): ActiveFleetEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<ActiveFleetEvent>;
  if (
    typeof r.id !== 'string' ||
    !r.id.trim() ||
    typeof r.rowId !== 'string' ||
    !r.rowId.trim() ||
    typeof r.centreSectorId !== 'string' ||
    !r.centreSectorId.trim()
  ) {
    return null;
  }
  const faction: FleetEventFaction =
    r.faction === 'allied' || r.faction === 'hostile' || r.faction === 'pirate'
      ? r.faction
      : 'pirate';
  const leaderKind: FleetEventLeaderKind =
    r.leaderKind === 'mothership' ? 'mothership' : 'gear';
  const areaIds = Array.isArray(r.areaIds)
    ? Array.from(
        new Set(
          r.areaIds.filter(
            (id): id is string => typeof id === 'string' && id.trim().length > 0
          )
        )
      )
    : [r.centreSectorId];
  if (!areaIds.includes(r.centreSectorId)) {
    areaIds.unshift(r.centreSectorId);
  }
  const poolStart = clampInt(r.poolStart, 30, 0, FLEET_EVENT_MAX_NUMBER);
  const poolMax = Math.max(
    poolStart,
    clampInt(r.poolMax, poolStart * 2, 0, FLEET_EVENT_MAX_NUMBER)
  );
  const pool = clampInt(r.pool, poolStart, 0, Math.max(poolMax, FLEET_EVENT_MAX_NUMBER));
  const startDay = clampInt(r.startDay, 0, 0, FLEET_EVENT_MAX_NUMBER);
  const endDay = Math.max(
    startDay,
    clampInt(r.endDay, startDay + 30, 0, FLEET_EVENT_MAX_NUMBER)
  );
  return {
    id: r.id,
    rowId: r.rowId,
    faction,
    name: typeof r.name === 'string' && r.name.trim() ? r.name : 'Sự kiện hạm đội',
    leaderKind,
    leaderName: typeof r.leaderName === 'string' && r.leaderName.trim() ? r.leaderName : 'Kael Vex',
    fleetName: typeof r.fleetName === 'string' && r.fleetName.trim() ? r.fleetName : 'Huyết Lang',
    centreSectorId: r.centreSectorId,
    areaIds,
    startDay,
    endDay,
    pool,
    poolStart,
    poolMax,
    leaderHpPct: clampNumber(r.leaderHpPct, 100, 0, 100),
    ...(r.leaderShieldPct !== undefined
      ? { leaderShieldPct: clampNumber(r.leaderShieldPct, 100, 0, 100) }
      : {}),
    ...(r.mk !== undefined ? { mk: clampInt(r.mk, 1, 1, 10) } : {}),
    ...(r.lastBattleDay !== undefined
      ? { lastBattleDay: clampInt(r.lastBattleDay, 0, 0, FLEET_EVENT_MAX_NUMBER) }
      : {}),
    ...(r.lastGrowthDay !== undefined
      ? { lastGrowthDay: clampInt(r.lastGrowthDay, startDay, 0, FLEET_EVENT_MAX_NUMBER) }
      : {}),
    ...(typeof r.finalMissionId === 'string' && r.finalMissionId.trim()
      ? { finalMissionId: r.finalMissionId.trim() }
      : {}),
    status: r.status === 'ended' ? 'ended' : 'active',
    ...(r.endReason === 'killed' || r.endReason === 'escaped' || r.endReason === 'expired'
      ? { endReason: r.endReason }
      : {}),
  };
}

export function sanitizePilotFleetEvents(
  raw: unknown
): PilotFleetEventsState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<PilotFleetEventsState>;
  const active: ActiveFleetEvent[] = [];
  const seen = new Set<string>();
  if (Array.isArray(obj.active)) {
    for (const item of obj.active) {
      const clean = sanitizeActiveFleetEvent(item);
      if (!clean || clean.status !== 'active' || seen.has(clean.id)) continue;
      seen.add(clean.id);
      active.push(clean);
    }
  }
  const history: ActiveFleetEvent[] = [];
  if (Array.isArray(obj.history)) {
    for (const item of obj.history) {
      const clean = sanitizeActiveFleetEvent(item);
      if (!clean) continue;
      history.push(clean);
    }
  }
  const mkRaw = obj.mothershipMk;
  const mothershipMk =
    mkRaw && typeof mkRaw === 'object'
      ? {
          allied: clampInt(mkRaw.allied, 1, 1, 10),
          hostile: clampInt(mkRaw.hostile, 1, 1, 10),
        }
      : undefined;
  if (active.length === 0 && history.length === 0 && !mothershipMk) {
    return undefined;
  }
  return {
    active,
    ...(history.length > 0 ? { history: history.slice(-FLEET_EVENT_HISTORY_MAX) } : {}),
    ...(mothershipMk ? { mothershipMk } : {}),
  };
}

export function computeAreaIdsWithinHops(
  centreSectorId: string,
  hops: number
): string[] {
  const safeHops = Math.max(0, Math.floor(hops));
  const visited = new Set<string>([centreSectorId]);
  const queue: Array<{ id: string; dist: number }> = [
    { id: centreSectorId, dist: 0 },
  ];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.dist >= safeHops) continue;
    for (const nid of neighbours(cur.id)) {
      if (visited.has(nid)) continue;
      visited.add(nid);
      queue.push({ id: nid, dist: cur.dist + 1 });
    }
  }
  return Array.from(visited);
}

export function formatFleetEventBanner(
  template: string,
  vars: {
    leader: string;
    fleet: string;
    count: number;
    bases: string;
  }
): string {
  return template
    .replace(/\{leader\}/g, vars.leader)
    .replace(/\{fleet\}/g, vars.fleet)
    .replace(/\{count\}/g, String(vars.count))
    .replace(/\{bases\}/g, vars.bases);
}

function getActiveEvents(
  pilot: Pick<PilotAccount, 'fleetEvents'> | null | undefined
): ActiveFleetEvent[] {
  if (!pilot?.fleetEvents?.active) return [];
  return pilot.fleetEvents.active.filter((e) => e.status === 'active');
}

export function getActiveFleetEventById(
  pilot: Pick<PilotAccount, 'fleetEvents'> | null | undefined,
  eventId: string | null | undefined
): ActiveFleetEvent | null {
  if (!eventId) return null;
  return getActiveEvents(pilot).find((e) => e.id === eventId) ?? null;
}

export function findActiveFleetEventsAtSector(
  pilot: Pick<PilotAccount, 'fleetEvents'> | null | undefined,
  sectorId: string
): ActiveFleetEvent[] {
  return getActiveEvents(pilot).filter((e) => e.areaIds.includes(sectorId));
}

export function getFleetEventPirateSpawnMult(
  pilot: Pick<PilotAccount, 'fleetEvents'> | null | undefined,
  sectorId: string,
  fleetEventsCfg?: Partial<FleetEventsConfig> | null
): number {
  const cfg = sanitizeFleetEventsConfig(fleetEventsCfg);
  if (!cfg.enabled) return 1;
  const active = findActiveFleetEventsAtSector(pilot, sectorId);
  if (active.length === 0) return 1;
  let mult = 1;
  for (const ev of active) {
    const row = cfg.rows.find((r) => r.id === ev.rowId);
    if (!row || !row.enabled) continue;
    if (row.pirateSpawnMult > mult) {
      mult = row.pirateSpawnMult;
    }
  }
  return mult;
}

export function getFleetEventTradeMultPct(
  pilot: Pick<PilotAccount, 'fleetEvents'> | null | undefined,
  path: readonly string[],
  fleetEventsCfg?: Partial<FleetEventsConfig> | null
): number {
  const cfg = sanitizeFleetEventsConfig(fleetEventsCfg);
  if (!cfg.enabled || path.length === 0) return 100;
  const events = getActiveEvents(pilot);
  if (events.length === 0) return 100;
  let multPct = 100;
  for (const ev of events) {
    if (!path.some((nodeId) => ev.areaIds.includes(nodeId))) continue;
    const row = cfg.rows.find((r) => r.id === ev.rowId);
    if (!row || !row.enabled) continue;
    if (row.tradeMultPct < multPct) {
      multPct = row.tradeMultPct;
    }
  }
  return Math.max(0, Math.min(100, multPct));
}

export function getFleetEventConvoyAmbushBonus(
  pilot: Pick<PilotAccount, 'fleetEvents'>,
  sectorId: string,
  fleetEventsCfg?: Partial<FleetEventsConfig> | null
): number {
  const cfg = sanitizeFleetEventsConfig(fleetEventsCfg);
  if (!cfg.enabled) return 0;
  const active = findActiveFleetEventsAtSector(pilot, sectorId);
  let bonus = 0;
  for (const ev of active) {
    const row = cfg.rows.find((r) => r.id === ev.rowId);
    if (!row || !row.enabled) continue;
    bonus += Math.max(0, row.convoyAmbushBonus);
  }
  return Math.min(100, bonus);
}

export function isFleetEventPausingTangVien(
  pilot: Pick<PilotAccount, 'fleetEvents'> | null | undefined,
  sectorId: string,
  fleetEventsCfg?: Partial<FleetEventsConfig> | null
): boolean {
  const cfg = sanitizeFleetEventsConfig(fleetEventsCfg);
  if (!cfg.enabled) return false;
  const active = findActiveFleetEventsAtSector(pilot, sectorId);
  for (const ev of active) {
    const row = cfg.rows.find((r) => r.id === ev.rowId);
    if (row?.enabled && row.pauseTangVien) {
      return true;
    }
  }
  return false;
}

export function computeFleetEventPirateBattleSize(
  pilot: Pick<PilotAccount, 'fleetEvents'> | null | undefined,
  sectorId: string,
  baseSize: number,
  fleetEventsCfg?: Partial<FleetEventsConfig> | null,
  rng: () => number = Math.random
): { event: ActiveFleetEvent; row: FleetEventRowConfig; enemySize: BattleSize } | null {
  const cfg = sanitizeFleetEventsConfig(fleetEventsCfg);
  if (!cfg.enabled) return null;
  const ev = findActiveFleetEventsAtSector(pilot, sectorId).find(
    (e) => e.faction === 'pirate' && e.pool > 0
  );
  if (!ev) return null;
  const row = cfg.rows.find((r) => r.id === ev.rowId);
  if (!row || !row.enabled) return null;

  const minSz = Math.max(1, Math.floor(row.battleMin));
  const maxSz = Math.max(minSz, Math.floor(row.battleMax));
  const span = maxSz - minSz + 1;
  const rolled =
    span <= 1
      ? minSz
      : minSz + Math.floor(Math.max(0, Math.min(0.9999999, rng())) * span);
  const baseCap =
    row.battleCapMultOfBase > 0
      ? Math.max(1, Math.floor(row.battleCapMultOfBase * Math.max(1, baseSize)))
      : FLEET_EVENT_MAX_BATTLE_SIZE;
  const capped = Math.max(
    1,
    Math.min(rolled, baseCap, ev.pool, FLEET_EVENT_MAX_BATTLE_SIZE)
  );
  return {
    event: ev,
    row,
    enemySize: capped as BattleSize,
  };
}

function appendFleetEventNews(
  pilot: PilotAccount,
  entry: WorldNewsEntry,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  const maxNews = Math.max(
    1,
    sanitizeBaseLifeConfig(adminConfig?.baseLife).newsSize
  );
  const prev = Array.isArray(pilot.worldNews) ? pilot.worldNews : [];
  const next = [...prev, entry].slice(-maxNews);
  return {
    ...pilot,
    worldNews: next,
  };
}

function removeMissionById(
  pilot: PilotAccount,
  missionId: string | undefined
): PilotAccount {
  if (!missionId) return pilot;
  let changed = false;
  const nextBaseStates = { ...pilot.baseStates };
  for (const [sectorId, bs] of Object.entries(pilot.baseStates ?? {})) {
    if (!bs?.life?.missions?.some((m) => m.id === missionId)) continue;
    changed = true;
    const remaining = bs.life.missions.filter((m) => m.id !== missionId);
    const nextLife = { ...bs.life };
    if (remaining.length > 0) {
      nextLife.missions = remaining;
    } else {
      delete nextLife.missions;
    }
    nextBaseStates[sectorId] = { ...bs, life: nextLife };
  }
  return changed ? { ...pilot, baseStates: nextBaseStates } : pilot;
}

function pickNearestAlliedBaseForEvent(
  pilot: PilotAccount,
  event: ActiveFleetEvent
): string {
  if (
    getSectorFaction(pilot, event.centreSectorId) === 'allied' &&
    pilot.baseStates?.[event.centreSectorId]?.life
  ) {
    return event.centreSectorId;
  }
  // BFS from centre for nearest allied base with life state
  const visited = new Set<string>([event.centreSectorId]);
  const queue: string[] = [event.centreSectorId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (
      getSectorFaction(pilot, cur) === 'allied' &&
      pilot.baseStates?.[cur]?.life
    ) {
      return cur;
    }
    for (const nid of neighbours(cur)) {
      if (visited.has(nid)) continue;
      visited.add(nid);
      queue.push(nid);
    }
  }
  // Fallback to any allied base or centre
  for (const node of getMapNodes()) {
    if (getSectorFaction(pilot, node.id) === 'allied' && pilot.baseStates?.[node.id]?.life) {
      return node.id;
    }
  }
  return event.centreSectorId;
}

export function ensureFinalMissionForEvent(
  pilot: PilotAccount,
  eventId: string,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  const cfg = sanitizeFleetEventsConfig(adminConfig?.fleetEvents);
  const active = getActiveEvents(pilot);
  const idx = active.findIndex((e) => e.id === eventId);
  if (idx < 0) return pilot;
  const ev = active[idx];
  const row = cfg.rows.find((r) => r.id === ev.rowId);
  if (!row) return pilot;

  const isPirateFinal = ev.leaderKind === 'gear' && ev.pool <= row.finalAt;
  const isMothershipMission = ev.leaderKind === 'mothership' && ev.faction !== 'allied';
  if (!isPirateFinal && !isMothershipMission) return pilot;

  const missionKind = ev.leaderKind === 'mothership' ? 'tau_me' : 'sao_huyet';
  const boardBaseId = pickNearestAlliedBaseForEvent(pilot, ev);
  const boardState = pilot.baseStates?.[boardBaseId];
  if (!boardState?.life) return pilot;

  const desiredSize = Math.max(
    1,
    Math.min(FLEET_EVENT_MAX_BATTLE_SIZE, ev.pool || 1)
  ) as BattleSize;

  // If mission already exists on some base, update its size/expiresDay
  if (ev.finalMissionId) {
    for (const [sid, bs] of Object.entries(pilot.baseStates ?? {})) {
      const existing = bs?.life?.missions?.find((m) => m.id === ev.finalMissionId);
      if (existing) {
        const updatedMissions = bs.life!.missions!.map((m) =>
          m.id === ev.finalMissionId
            ? { ...m, size: desiredSize, expiresDay: ev.endDay, rewardMult: row.prizeMult }
            : m
        );
        return {
          ...pilot,
          baseStates: {
            ...pilot.baseStates,
            [sid]: {
              ...bs,
              life: { ...bs.life!, missions: updatedMissions },
            },
          },
        };
      }
    }
  }

  const missionId = `${FLEET_EVENT_MISSION_PREFIX}${missionKind}_${day}_${fleetEventSeq++}`;
  const mission: BaseMission = {
    id: missionId,
    kind: missionKind,
    targetId: ev.centreSectorId,
    fleetEventId: ev.id,
    rewardMult: row.prizeMult,
    expiresDay: ev.endDay,
    size: desiredSize,
    rewardCredits: Math.round(500 * Math.max(1, row.prizeMult)),
    rewardWp: Math.round(40 * Math.max(1, row.prizeMult)),
  };

  const nextActive = active.map((item, i) =>
    i === idx ? { ...item, finalMissionId: missionId } : item
  );
  const prevMissions = boardState.life.missions ?? [];
  return {
    ...pilot,
    fleetEvents: {
      ...(pilot.fleetEvents ?? { active: [] }),
      active: nextActive,
    },
    baseStates: {
      ...pilot.baseStates,
      [boardBaseId]: {
        ...boardState,
        life: {
          ...boardState.life,
          missions: [...prevMissions, mission],
        },
      },
    },
  };
}

export function spawnFleetEventFromRow(
  pilot: PilotAccount,
  row: FleetEventRowConfig,
  centreSectorId: string,
  day: number,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random,
  opts?: {
    faction?: FleetEventFaction;
    ignoreOverlap?: boolean;
    mk?: number;
    poolOverride?: number;
  }
): { ok: boolean; pilot: PilotAccount; event?: ActiveFleetEvent; reason?: string } {
  const areaIds = computeAreaIdsWithinHops(centreSectorId, row.areaHops);
  const active = getActiveEvents(pilot);
  if (!opts?.ignoreOverlap) {
    const occupied = new Set<string>();
    for (const ev of active) {
      for (const id of ev.areaIds) occupied.add(id);
    }
    if (areaIds.some((id) => occupied.has(id))) {
      return { ok: false, pilot, reason: 'area_overlap' };
    }
  }

  const minPool = Math.max(1, Math.floor(row.poolStartMin));
  const maxPool = Math.max(minPool, Math.floor(row.poolStartMax));
  const span = maxPool - minPool + 1;
  const poolStart =
    opts?.poolOverride !== undefined
      ? Math.max(1, Math.floor(opts.poolOverride))
      : span <= 1
        ? minPool
        : minPool + Math.floor(Math.max(0, Math.min(0.9999999, rng())) * span);
  const poolMax = Math.max(
    poolStart,
    Math.round(poolStart * Math.max(1, row.poolMaxMult))
  );

  const leaderNames =
    row.leaderNames.length > 0 ? row.leaderNames : DEFAULT_PIRATE_LEADERS;
  const fleetNames =
    row.fleetNames.length > 0 ? row.fleetNames : DEFAULT_PIRATE_FLEETS;
  const leaderName =
    leaderNames[
      Math.min(
        leaderNames.length - 1,
        Math.floor(Math.max(0, Math.min(0.9999999, rng())) * leaderNames.length)
      )
    ];
  const fleetName =
    fleetNames[
      Math.min(
        fleetNames.length - 1,
        Math.floor(Math.max(0, Math.min(0.9999999, rng())) * fleetNames.length)
      )
    ];

  const safeDay = Math.max(0, Math.floor(day));
  const event: ActiveFleetEvent = {
    id: `${FLEET_EVENT_ID_PREFIX}${row.id}_${safeDay}_${fleetEventSeq++}`,
    rowId: row.id,
    faction: opts?.faction ?? (row.leaderKind === 'mothership' ? 'hostile' : 'pirate'),
    name: row.name,
    leaderKind: row.leaderKind,
    leaderName,
    fleetName,
    centreSectorId,
    areaIds,
    startDay: safeDay,
    endDay: safeDay + Math.max(1, Math.floor(row.durationDays)),
    pool: poolStart,
    poolStart,
    poolMax,
    leaderHpPct: 100,
    ...(row.leaderKind === 'mothership' ? { leaderShieldPct: 100 } : {}),
    ...(opts?.mk !== undefined ? { mk: Math.max(1, Math.min(10, Math.floor(opts.mk))) } : {}),
    lastGrowthDay: safeDay,
    status: 'active',
  };

  const basesText = areaIds
    .map((id) => getMapNodeById(id)?.name ?? id)
    .slice(0, 6)
    .join(', ');
  const banner = formatFleetEventBanner(row.bannerTemplate, {
    leader: leaderName,
    fleet: fleetName,
    count: poolStart,
    bases: basesText,
  });

  let nextPilot: PilotAccount = {
    ...pilot,
    fleetEvents: {
      ...(pilot.fleetEvents ?? { active: [] }),
      active: [...active, event],
    },
  };

  nextPilot = appendFleetEventNews(
    nextPilot,
    {
      day: safeDay,
      kind: 'fleet_event',
      sectorId: centreSectorId,
      params: {
        eventId: event.id,
        rowId: row.id,
        subtype: 'start',
        banner,
        leaderName,
        fleetName,
        count: poolStart,
        basesText,
        faction: event.faction,
        ...(event.mk !== undefined ? { mk: event.mk } : {}),
      },
    },
    adminConfig
  );

  if (event.pool <= row.finalAt || (event.leaderKind === 'mothership' && event.faction !== 'allied')) {
    nextPilot = ensureFinalMissionForEvent(nextPilot, event.id, safeDay, adminConfig);
  }

  const finalEvent = getActiveFleetEventById(nextPilot, event.id) ?? event;
  return { ok: true, pilot: nextPilot, event: finalEvent };
}

const PIRATE_SEASON_ELIGIBLE_BANDS = new Set<BaseLifeSecurityBandKey>([
  'trung_binh',
  'nguy_hiem',
  'nguy_hiem_cao',
]);

export function findEligibleCentresForFleetEventRow(
  pilot: PilotAccount,
  row: FleetEventRowConfig,
  adminConfig?: Partial<AdminConfig> | null
): string[] {
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const active = getActiveEvents(pilot);
  const occupied = new Set<string>();
  for (const ev of active) {
    for (const id of ev.areaIds) occupied.add(id);
  }

  const candidates: string[] = [];
  for (const node of getMapNodes()) {
    const bs = pilot.baseStates?.[node.id];
    if (!bs?.life) continue;
    const { band } = getSecurityBand(bs.life.score, baseLifeCfg);
    if (!PIRATE_SEASON_ELIGIBLE_BANDS.has(band.key)) continue;
    const areaIds = computeAreaIdsWithinHops(node.id, row.areaHops);
    if (areaIds.some((id) => occupied.has(id))) continue;
    candidates.push(node.id);
  }
  return candidates;
}

export function applyFleetEventBattleOutcome(
  pilot: PilotAccount,
  eventId: string,
  outcome: {
    won: boolean;
    enemyKilled: number;
    allyDestroyed: number;
    leaderHpPctAfter?: number;
    leaderShieldPctAfter?: number;
    leaderKilled?: boolean;
    retreated?: boolean;
    rng?: () => number;
  },
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): {
  pilot: PilotAccount;
  eventEnded: boolean;
  rewardMult: number;
  updatedEvent?: ActiveFleetEvent;
} {
  const cfg = sanitizeFleetEventsConfig(adminConfig?.fleetEvents);
  const active = getActiveEvents(pilot);
  const idx = active.findIndex((e) => e.id === eventId);
  if (idx < 0) {
    return { pilot, eventEnded: false, rewardMult: 1 };
  }
  const ev = active[idx];
  const row = cfg.rows.find((r) => r.id === ev.rowId) ?? DEFAULT_PIRATE_SEASON_ROW;
  const safeDay = Math.max(0, Math.floor(day));

  let nextPool = ev.pool;
  if (outcome.won) {
    const loss = Math.floor(
      (Math.max(0, outcome.enemyKilled) * row.poolLossOnWinPct) / 100
    );
    nextPool = Math.max(0, nextPool - loss);
    if (outcome.retreated && row.retreatBonus > 0) {
      nextPool = Math.min(ev.poolMax, nextPool + row.retreatBonus);
    }
  } else {
    const gain = Math.floor(
      (Math.max(0, outcome.allyDestroyed) * row.poolGainOnLossPct) / 100
    );
    nextPool = Math.min(ev.poolMax, nextPool + gain);
    if (row.defendWinBonus > 0) {
      nextPool = Math.min(ev.poolMax, nextPool + row.defendWinBonus);
    }
  }

  const nextLeaderHpPct =
    outcome.leaderKilled
      ? 0
      : outcome.leaderHpPctAfter !== undefined
        ? Math.max(1, Math.min(100, Math.round(outcome.leaderHpPctAfter)))
        : ev.leaderHpPct;
  const nextLeaderShieldPct =
    outcome.leaderShieldPctAfter !== undefined
      ? Math.max(0, Math.min(100, Math.round(outcome.leaderShieldPctAfter)))
      : ev.leaderShieldPct;

  if (outcome.leaderKilled) {
    const endedEvent: ActiveFleetEvent = {
      ...ev,
      pool: nextPool,
      leaderHpPct: 0,
      ...(nextLeaderShieldPct !== undefined ? { leaderShieldPct: 0 } : {}),
      lastBattleDay: safeDay,
      status: 'ended',
      endReason: 'killed',
    };
    const nextActive = active.filter((e) => e.id !== eventId);
    const nextHistory = [
      ...(pilot.fleetEvents?.history ?? []),
      endedEvent,
    ].slice(-FLEET_EVENT_HISTORY_MAX);
    let nextMkMap = pilot.fleetEvents?.mothershipMk;
    if (
      ev.leaderKind === 'mothership' &&
      (ev.faction === 'allied' || ev.faction === 'hostile')
    ) {
      const curMk = ev.mk ?? getFactionMothershipMk(pilot, ev.faction);
      const step = (outcome.rng ?? Math.random)() < 0.5 ? 1 : 2;
      const bumpedMk = Math.max(1, Math.min(10, curMk + step));
      nextMkMap = {
        allied: getFactionMothershipMk(pilot, 'allied'),
        hostile: getFactionMothershipMk(pilot, 'hostile'),
        [ev.faction]: bumpedMk,
      };
    }
    let nextPilot: PilotAccount = {
      ...pilot,
      fleetEvents: {
        ...(pilot.fleetEvents ?? { active: [] }),
        active: nextActive,
        history: nextHistory,
        ...(nextMkMap ? { mothershipMk: nextMkMap } : {}),
      },
    };
    nextPilot = removeMissionById(nextPilot, ev.finalMissionId);

    // EVENT2-C: Mothership death strips -20% siege shield from its faction's bases in areaIds
    if (
      ev.leaderKind === 'mothership' &&
      (ev.faction === 'allied' || ev.faction === 'hostile')
    ) {
      const shieldLossPct = Math.max(0, Math.min(100, row.deathShieldLossPct ?? 20));
      if (shieldLossPct > 0) {
        const nextStates = { ...nextPilot.baseStates };
        let statesChanged = false;
        for (const sid of ev.areaIds) {
          if (getSectorFaction(nextPilot, sid) !== ev.faction) continue;
          const st = nextStates[sid];
          if (!st) continue;
          const node = getMapNodeById(sid);
          const siege = getBaseSiege(
            st,
            node?.baseType ?? 'outpost',
            adminConfig?.baseSiege,
            adminConfig?.baseLife,
            adminConfig?.baseTypes,
            node?.baseTypeVariant
          );
          const loss = Math.round((siege.maxShield * shieldLossPct) / 100);
          const nextShield = Math.max(0, siege.shield - loss);
          if (nextShield !== siege.shield) {
            nextStates[sid] = {
              ...st,
              siegeShield: nextShield,
              siegeMaxSnapshot: { hp: siege.maxHp, shield: siege.maxShield },
            };
            statesChanged = true;
          }
        }
        if (statesChanged) {
          nextPilot = { ...nextPilot, baseStates: nextStates };
        }
      }
    }

    nextPilot = appendFleetEventNews(
      nextPilot,
      {
        day: safeDay,
        kind: 'fleet_event',
        sectorId: ev.centreSectorId,
        params: {
          eventId: ev.id,
          rowId: ev.rowId,
          subtype: 'killed',
          leaderName: ev.leaderName,
          fleetName: ev.fleetName,
          eventName: ev.name,
          prizeMult: row.prizeMult,
        },
      },
      adminConfig
    );
    return {
      pilot: nextPilot,
      eventEnded: true,
      rewardMult: row.prizeMult,
      updatedEvent: endedEvent,
    };
  }

  const updatedEvent: ActiveFleetEvent = {
    ...ev,
    pool: nextPool,
    leaderHpPct: nextLeaderHpPct,
    ...(nextLeaderShieldPct !== undefined
      ? { leaderShieldPct: nextLeaderShieldPct }
      : {}),
    lastBattleDay: safeDay,
  };
  const nextActive = active.map((e, i) => (i === idx ? updatedEvent : e));
  let nextPilot: PilotAccount = {
    ...pilot,
    fleetEvents: {
      ...(pilot.fleetEvents ?? { active: [] }),
      active: nextActive,
    },
  };

  if (outcome.retreated) {
    nextPilot = appendFleetEventNews(
      nextPilot,
      {
        day: safeDay,
        kind: 'fleet_event',
        sectorId: ev.centreSectorId,
        params: {
          eventId: ev.id,
          rowId: ev.rowId,
          subtype: 'retreat',
          leaderName: ev.leaderName,
          fleetName: ev.fleetName,
          pool: nextPool,
          leaderHpPct: nextLeaderHpPct,
        },
      },
      adminConfig
    );
  }

  if (ev.leaderKind === 'gear' && nextPool <= row.finalAt) {
    nextPilot = ensureFinalMissionForEvent(nextPilot, ev.id, safeDay, adminConfig);
  }

  return {
    pilot: nextPilot,
    eventEnded: false,
    rewardMult: 1,
    updatedEvent: getActiveFleetEventById(nextPilot, ev.id) ?? updatedEvent,
  };
}

export interface AllInAttackPlan {
  ok: boolean;
  reason?: string;
  event?: ActiveFleetEvent;
  row?: FleetEventRowConfig;
  fromSectorId: string;
  targetSectorId: string;
  launchingReady: number;
  adjacentAssault: number;
  byBase: Record<string, number>;
  allySize: BattleSize;
  enemySize: BattleSize;
  includeLeader: boolean;
}

/**
 * EVENT2-B: All-in ("Toàn lực xuất kích") force assembly.
 * Gathers all ready GEAR of the launching base + adjacent own 'Tấn công' rows up to 50.
 * Defender answers min(pool, 50).
 */
export function computeAllInAttackPlan(
  pilot: PilotAccount,
  eventId: string,
  fromSectorId: string,
  adminConfig?: Partial<AdminConfig> | null
): AllInAttackPlan {
  const cfg = sanitizeFleetEventsConfig(adminConfig?.fleetEvents);
  const ev = getActiveFleetEventById(pilot, eventId);
  const empty: AllInAttackPlan = {
    ok: false,
    fromSectorId,
    targetSectorId: ev?.centreSectorId ?? fromSectorId,
    launchingReady: 0,
    adjacentAssault: 0,
    byBase: {},
    allySize: 1,
    enemySize: 1,
    includeLeader: false,
  };
  if (!cfg.enabled || !ev) {
    return { ...empty, reason: 'event_inactive' };
  }
  const row = cfg.rows.find((r) => r.id === ev.rowId) ?? DEFAULT_PIRATE_SEASON_ROW;
  if (!row.allowAllIn) {
    return { ...empty, reason: 'all_in_disabled' };
  }
  const launchBase = pilot.baseStates?.[fromSectorId];
  if (
    !launchBase ||
    launchBase.status !== 'operational' ||
    getSectorFaction(pilot, fromSectorId) !== 'allied'
  ) {
    return { ...empty, reason: 'invalid_launch_base' };
  }

  const day = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const launchingReady = Math.max(
    0,
    Math.floor(launchBase.life?.garrison.ready ?? 0)
  );
  const byBase: Record<string, number> = { [fromSectorId]: launchingReady };
  let adjacentAssault = 0;

  for (const nid of [...neighbours(fromSectorId)].sort()) {
    const nState = pilot.baseStates?.[nid];
    if (
      !nState ||
      nState.status !== 'operational' ||
      getSectorFaction(pilot, nid) !== 'allied'
    ) {
      continue;
    }
    const groups = computeCommittedGroupsForAuto(
      pilot,
      nid,
      'assault',
      day,
      adminConfig
    );
    const count = groups.reduce((sum, g) => sum + g.total, 0);
    if (count > 0) {
      byBase[nid] = count;
      adjacentAssault += count;
    }
  }

  const totalGathered = launchingReady + adjacentAssault;
  if (totalGathered <= 0) {
    return { ...empty, reason: 'no_ready_gear' };
  }

  const allySize = Math.max(
    1,
    Math.min(FLEET_EVENT_MAX_BATTLE_SIZE, totalGathered)
  ) as BattleSize;
  const enemySize = Math.max(
    1,
    Math.min(FLEET_EVENT_MAX_BATTLE_SIZE, Math.max(1, ev.pool))
  ) as BattleSize;
  const includeLeader =
    row.leaderAppears === 'always' || ev.pool <= row.finalAt;

  return {
    ok: true,
    event: ev,
    row,
    fromSectorId,
    targetSectorId: ev.centreSectorId,
    launchingReady,
    adjacentAssault,
    byBase,
    allySize,
    enemySize,
    includeLeader,
  };
}

export function runFleetEventsForDay(
  pilot: PilotAccount,
  day: number,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random
): { pilot: PilotAccount; spawnedIds: string[]; endedIds: string[] } {
  const cfg = sanitizeFleetEventsConfig(adminConfig?.fleetEvents);
  if (!cfg.enabled) {
    return { pilot, spawnedIds: [], endedIds: [] };
  }

  const safeDay = Math.max(0, Math.floor(day));
  let workingPilot = pilot;
  const endedIds: string[] = [];
  const spawnedIds: string[] = [];

  // 1. Tick existing active events (expiry & final mission check)
  const currentActive = getActiveEvents(workingPilot);
  const remainingActive: ActiveFleetEvent[] = [];
  const newlyEnded: ActiveFleetEvent[] = [];

  for (const ev of currentActive) {
    const row = cfg.rows.find((r) => r.id === ev.rowId) ?? DEFAULT_PIRATE_SEASON_ROW;
    if (safeDay >= ev.endDay) {
      const isMothership = ev.leaderKind === 'mothership';
      const ended: ActiveFleetEvent = {
        ...ev,
        status: 'ended',
        endReason: isMothership ? 'escaped' : 'expired',
      };
      newlyEnded.push(ended);
      endedIds.push(ev.id);
      workingPilot = removeMissionById(workingPilot, ev.finalMissionId);

      // EVENT2-C: Mothership escape -> holder reward x(3 + (MK-1)/9 * 2) & faction MK -1 (clamp 1..10)
      let escapePrizeMult = 0;
      if (
        isMothership &&
        (ev.faction === 'allied' || ev.faction === 'hostile')
      ) {
        const curMk = ev.mk ?? getFactionMothershipMk(workingPilot, ev.faction);
        const spec = getMothershipMkSpec(curMk, row);
        escapePrizeMult = spec.escapePrizeMult;
        const nextMk = Math.max(1, Math.min(10, curMk - 1));
        workingPilot = setFactionMothershipMk(workingPilot, ev.faction, nextMk);
        const crReward = Math.round(500 * escapePrizeMult);
        const wpReward = Math.round(40 * escapePrizeMult);
        if (ev.faction === 'allied') {
          workingPilot = {
            ...workingPilot,
            credits: workingPilot.credits + crReward,
            warPoints: (workingPilot.warPoints ?? 0) + wpReward,
          };
        } else {
          const hostSt = workingPilot.baseStates?.[ev.centreSectorId];
          if (hostSt?.life) {
            workingPilot = {
              ...workingPilot,
              baseStates: {
                ...workingPilot.baseStates,
                [ev.centreSectorId]: {
                  ...hostSt,
                  life: {
                    ...hostSt.life,
                    fund: hostSt.life.fund + crReward,
                  },
                },
              },
            };
          }
        }
      }

      workingPilot = appendFleetEventNews(
        workingPilot,
        {
          day: safeDay,
          kind: 'fleet_event',
          sectorId: ev.centreSectorId,
          params: {
            eventId: ev.id,
            rowId: ev.rowId,
            subtype: ended.endReason ?? 'expired',
            leaderName: ev.leaderName,
            fleetName: ev.fleetName,
            eventName: ev.name,
            ...(escapePrizeMult > 0 ? { escapePrizeMult } : {}),
          },
        },
        adminConfig
      );
      continue;
    }

    // Optional periodic pool growth (+1 per 3 days for mothership)
    let nextEv = ev;
    if (row.growthAmount > 0 && row.growthEveryDays > 0) {
      const lastGrowth = ev.lastGrowthDay ?? ev.startDay;
      if (safeDay - lastGrowth >= row.growthEveryDays) {
        const nextPool = Math.min(ev.poolMax, ev.pool + row.growthAmount);
        nextEv = {
          ...nextEv,
          pool: nextPool,
          lastGrowthDay: safeDay,
        };
      }
    }

    // EVENT2-C: Mothership daily repair (HP +1%/day, shield +3%/day; 10% rate within 2 days after a battle)
    if (ev.leaderKind === 'mothership') {
      const recentWindow = Math.max(0, Math.floor(row.recentBattleDays ?? 2));
      const isRecentBattle =
        ev.lastBattleDay !== undefined &&
        safeDay - ev.lastBattleDay >= 0 &&
        safeDay - ev.lastBattleDay <= recentWindow;
      const rateMult = isRecentBattle
        ? Math.max(0, (row.recentBattleRepairMultPct ?? 10) / 100)
        : 1;
      const hpAdd = (row.repairHpPctPerDay ?? 1) * rateMult;
      const shieldAdd = (row.repairShieldPctPerDay ?? 3) * rateMult;
      const nextHpPct = Math.min(100, Number((nextEv.leaderHpPct + hpAdd).toFixed(2)));
      const nextShieldPct = Math.min(
        100,
        Number(((nextEv.leaderShieldPct ?? 100) + shieldAdd).toFixed(2))
      );
      if (
        nextHpPct !== nextEv.leaderHpPct ||
        nextShieldPct !== nextEv.leaderShieldPct
      ) {
        nextEv = {
          ...nextEv,
          leaderHpPct: nextHpPct,
          leaderShieldPct: nextShieldPct,
        };
      }
    }

    remainingActive.push(nextEv);
  }

  if (newlyEnded.length > 0 || remainingActive.length !== currentActive.length || currentActive.some((e, i) => remainingActive[i] !== e)) {
    const nextHistory = [
      ...(workingPilot.fleetEvents?.history ?? []),
      ...newlyEnded,
    ].slice(-FLEET_EVENT_HISTORY_MAX);
    workingPilot = {
      ...workingPilot,
      fleetEvents: {
        ...(workingPilot.fleetEvents ?? { active: [] }),
        active: remainingActive,
        ...(nextHistory.length > 0 ? { history: nextHistory } : {}),
      },
    };
  }

  for (const ev of remainingActive) {
    const row = cfg.rows.find((r) => r.id === ev.rowId);
    if (row && ev.leaderKind === 'gear' && ev.pool <= row.finalAt && !ev.finalMissionId) {
      workingPilot = ensureFinalMissionForEvent(workingPilot, ev.id, safeDay, adminConfig);
    }
  }

  // 2. Daily spawn roll for enabled pirate/gear rows
  for (const row of cfg.rows) {
    if (!row.enabled || row.leaderKind !== 'gear' || row.spawnChancePctPerDay <= 0) {
      continue;
    }
    const rollPct = Math.max(0, Math.min(0.9999999, rng())) * 100;
    if (rollPct >= row.spawnChancePctPerDay) continue;

    const candidates = findEligibleCentresForFleetEventRow(
      workingPilot,
      row,
      adminConfig
    );
    if (candidates.length === 0) continue;
    const centre =
      candidates[
        Math.min(
          candidates.length - 1,
          Math.floor(Math.max(0, Math.min(0.9999999, rng())) * candidates.length)
        )
      ];
    const spawned = spawnFleetEventFromRow(
      workingPilot,
      row,
      centre,
      safeDay,
      adminConfig,
      rng
    );
    if (spawned.ok && spawned.event) {
      workingPilot = spawned.pilot;
      spawnedIds.push(spawned.event.id);
    }
  }

  return { pilot: workingPilot, spawnedIds, endedIds };
}

// Register convoy ambush bonus provider so supplyConvoys automatically adds +convoyAmbushBonus in active fleet event areas.
registerConvoyAmbushBonusProvider((pilot, sectorId, adminConfig) =>
  getFleetEventConvoyAmbushBonus(pilot, sectorId, adminConfig?.fleetEvents)
);

// ============================================================================
// EVENT2-C: MOTHERSHIP (TÀU MẸ) — BOTH FACTIONS, MK I-X, AURA, DEFENCE, SKILLS
// ============================================================================

const ROMAN_MK_LABELS = [
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
] as const;

export function formatRomanMk(mk: number): string {
  const idx = Math.max(1, Math.min(10, Math.floor(mk || 1))) - 1;
  return ROMAN_MK_LABELS[idx] ?? 'I';
}

export interface MothershipMkSpec {
  mk: number;
  roman: string;
  hpMult: number;
  escortsStart: number;
  stunStacks: number;
  escapePrizeMult: number;
  skillIds: string[];
}

export function getMothershipMkSpec(
  mkInput: number,
  row: FleetEventRowConfig = DEFAULT_MOTHERSHIP_ROW
): MothershipMkSpec {
  const mk = Math.max(1, Math.min(10, Math.floor(mkInput || 1)));
  const factor = Math.pow(1.2, mk - 1);
  const baseHpMult = Math.max(1, row.leaderHpMult || 30);
  const baseEscorts = Math.max(1, row.poolStartMin || 30);
  const escapeMin = Math.max(0, row.escapePrizeMin ?? 3);
  const escapeMax = Math.max(escapeMin, row.escapePrizeMax ?? 5);
  return {
    mk,
    roman: formatRomanMk(mk),
    hpMult: Number((baseHpMult * factor).toFixed(4)),
    escortsStart: Math.round(baseEscorts * factor),
    stunStacks: 10 + 2 * mk,
    escapePrizeMult: Number(
      (escapeMin + ((mk - 1) / 9) * (escapeMax - escapeMin)).toFixed(4)
    ),
    skillIds: getMothershipSkillsForMk(mk).map((s) => s.id),
  };
}

export function getFactionMothershipMk(
  pilot: Pick<PilotAccount, 'fleetEvents'> | null | undefined,
  faction: 'allied' | 'hostile'
): number {
  const raw = pilot?.fleetEvents?.mothershipMk?.[faction];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 1;
  return Math.max(1, Math.min(10, Math.floor(raw)));
}

export function setFactionMothershipMk(
  pilot: PilotAccount,
  faction: 'allied' | 'hostile',
  mk: number
): PilotAccount {
  const clamped = Math.max(1, Math.min(10, Math.floor(mk || 1)));
  const prev = pilot.fleetEvents;
  return {
    ...pilot,
    fleetEvents: {
      active: prev?.active ?? [],
      ...(prev?.history ? { history: prev.history } : {}),
      mothershipMk: {
        allied: getFactionMothershipMk(pilot, 'allied'),
        hostile: getFactionMothershipMk(pilot, 'hostile'),
        [faction]: clamped,
      },
    },
  };
}

export function getActiveMothershipForFaction(
  pilot: Pick<PilotAccount, 'fleetEvents'> | null | undefined,
  faction: 'allied' | 'hostile'
): ActiveFleetEvent | null {
  return (
    getActiveEvents(pilot).find(
      (e) => e.leaderKind === 'mothership' && e.faction === faction
    ) ?? null
  );
}

export function findStrongestOwnFrontlineBase(
  pilot: PilotAccount,
  faction: 'allied' | 'hostile',
  excludeSectorId?: string
): string | null {
  const ownOperational = getMapNodes().filter((node) => {
    if (node.id === excludeSectorId) return false;
    const st = pilot.baseStates?.[node.id];
    return (
      st &&
      st.status === 'operational' &&
      getSectorFaction(pilot, node.id) === faction
    );
  });
  if (ownOperational.length === 0) return null;

  const frontline = ownOperational.filter((node) =>
    neighbours(node.id).some((nid) => getSectorFaction(pilot, nid) !== faction)
  );
  const pool = frontline.length > 0 ? frontline : ownOperational;

  let best = pool[0];
  let bestScore = -1;
  for (const node of pool) {
    const st = pilot.baseStates?.[node.id];
    const ready = st?.life?.garrison.ready ?? 0;
    const tier = st?.life?.tier ?? 1;
    const score = ready * 10 + tier * 5;
    if (score > bestScore || (score === bestScore && node.id < best.id)) {
      best = node;
      bestScore = score;
    }
  }
  return best.id;
}

export function computeWorldYearNumber(
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): number {
  const daysPerMonth = Math.max(
    1,
    Math.floor(adminConfig?.worldTime?.daysPerMonth ?? 30)
  );
  const daysPerYear = daysPerMonth * 12;
  return Math.floor(Math.max(0, day) / daysPerYear) + 1;
}

export function launchMothershipForFaction(
  pilot: PilotAccount,
  faction: 'allied' | 'hostile',
  day: number,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random,
  opts?: {
    rowId?: string;
    hostSectorId?: string;
    skipYearCheck?: boolean;
    skipCostCheck?: boolean;
  }
): {
  ok: boolean;
  pilot: PilotAccount;
  event?: ActiveFleetEvent;
  reason?: string;
} {
  const cfg = sanitizeFleetEventsConfig(adminConfig?.fleetEvents);
  if (!cfg.enabled) return { ok: false, pilot, reason: 'disabled' };
  const row =
    cfg.rows.find((r) => r.id === (opts?.rowId ?? 'tau_me')) ??
    cfg.rows.find((r) => r.leaderKind === 'mothership') ??
    DEFAULT_MOTHERSHIP_ROW;
  if (!row.enabled) return { ok: false, pilot, reason: 'row_disabled' };

  const minYear = Math.max(1, Math.floor(row.minWorldYear ?? 3));
  const curYear = computeWorldYearNumber(day, adminConfig);
  if (!opts?.skipYearCheck && curYear < minYear) {
    return { ok: false, pilot, reason: 'world_year_too_early' };
  }

  const maxPerFaction = Math.max(1, Math.floor(row.maxPerFaction ?? 1));
  const activeForFaction = getActiveEvents(pilot).filter(
    (e) => e.leaderKind === 'mothership' && e.faction === faction
  );
  if (activeForFaction.length >= maxPerFaction) {
    return { ok: false, pilot, reason: 'max_per_faction_reached' };
  }

  const hostSectorId =
    opts?.hostSectorId ?? findStrongestOwnFrontlineBase(pilot, faction);
  if (!hostSectorId) {
    return { ok: false, pilot, reason: 'no_own_base' };
  }

  const mk = getFactionMothershipMk(pilot, faction);
  const spec = getMothershipMkSpec(mk, row);

  const spawned = spawnFleetEventFromRow(
    pilot,
    row,
    hostSectorId,
    day,
    adminConfig,
    rng,
    {
      faction,
      mk,
      poolOverride: spec.escortsStart,
      ignoreOverlap: true,
    }
  );
  if (!spawned.ok || !spawned.event) {
    return { ok: false, pilot, reason: spawned.reason ?? 'spawn_failed' };
  }

  // Ensure poolMax is escortsStart * poolMaxMult (2x)
  const desiredMax = Math.max(
    spec.escortsStart,
    Math.round(spec.escortsStart * Math.max(1, row.poolMaxMult))
  );
  const nextActive = getActiveEvents(spawned.pilot).map((e) =>
    e.id === spawned.event!.id ? { ...e, poolMax: desiredMax } : e
  );
  const nextPilot: PilotAccount = {
    ...spawned.pilot,
    fleetEvents: {
      ...(spawned.pilot.fleetEvents ?? { active: [] }),
      active: nextActive,
    },
  };
  return {
    ok: true,
    pilot: nextPilot,
    event: getActiveFleetEventById(nextPilot, spawned.event.id) ?? spawned.event,
  };
}

export function getMothershipAuraForSector(
  pilot: Pick<PilotAccount, 'fleetEvents'> | null | undefined,
  sectorId: string,
  side: CombatSide,
  adminConfig?: Partial<AdminConfig> | null
): {
  active: boolean;
  extraGear: number;
  dmgPct: number;
  eventId?: string;
} {
  const cfg = sanitizeFleetEventsConfig(adminConfig?.fleetEvents);
  if (!cfg.enabled) {
    return { active: false, extraGear: 0, dmgPct: 0 };
  }
  const targetFaction: FleetEventFaction =
    side === 'ally' ? 'allied' : 'hostile';
  const match = findActiveFleetEventsAtSector(pilot, sectorId).find(
    (ev) => ev.leaderKind === 'mothership' && ev.faction === targetFaction
  );
  if (!match) {
    return { active: false, extraGear: 0, dmgPct: 0 };
  }
  const row =
    cfg.rows.find((r) => r.id === match.rowId) ?? DEFAULT_MOTHERSHIP_ROW;
  if (!row.enabled) {
    return { active: false, extraGear: 0, dmgPct: 0 };
  }
  return {
    active: true,
    extraGear: Math.max(0, Math.floor(row.auraExtraGear ?? 2)),
    dmgPct: Math.max(0, row.auraDmgPct ?? 10),
    eventId: match.id,
  };
}

export function evaluateMothershipHostDefense(
  pilot: PilotAccount,
  sectorId: string,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random
): {
  event: ActiveFleetEvent;
  row: FleetEventRowConfig;
  escortsToJoin: number;
  mothershipJoins: boolean;
} | null {
  const cfg = sanitizeFleetEventsConfig(adminConfig?.fleetEvents);
  if (!cfg.enabled) return null;
  const hostEv = getActiveEvents(pilot).find(
    (e) => e.leaderKind === 'mothership' && e.centreSectorId === sectorId
  );
  if (!hostEv) return null;
  const row =
    cfg.rows.find((r) => r.id === hostEv.rowId) ?? DEFAULT_MOTHERSHIP_ROW;
  if (!row.enabled) return null;

  const escortsToJoin = Math.max(
    0,
    Math.min(
      Math.max(1, Math.floor(row.battleMax || 30)),
      Math.max(0, hostEv.pool)
    )
  );
  const hostNode = getMapNodeById(sectorId);
  const siege = getBaseSiege(
    pilot.baseStates?.[sectorId],
    hostNode?.baseType ?? 'outpost',
    adminConfig?.baseSiege,
    adminConfig?.baseLife,
    adminConfig?.baseTypes,
    hostNode?.baseTypeVariant
  );
  const hpPct =
    siege.maxHp > 0 ? (Math.max(0, siege.hp) / siege.maxHp) * 100 : 100;
  const lowHpThresh = Math.max(0, Math.min(100, row.hostDefendLowHpPct ?? 30));
  const joinPct = Math.max(0, Math.min(100, row.hostDefendJoinPct ?? 30));
  const mothershipJoins =
    hpPct <= lowHpThresh
      ? true
      : Math.max(0, Math.min(0.9999999, rng())) * 100 < joinPct;

  return {
    event: hostEv,
    row,
    escortsToJoin,
    mothershipJoins,
  };
}

export function relocateMothershipOnHostCaptured(
  pilot: PilotAccount,
  capturedSectorId: string,
  previousOwnerFaction: 'allied' | 'hostile',
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): { pilot: PilotAccount; relocated: boolean; newHostId?: string } {
  const cfg = sanitizeFleetEventsConfig(adminConfig?.fleetEvents);
  const active = getActiveEvents(pilot);
  const idx = active.findIndex(
    (e) =>
      e.leaderKind === 'mothership' &&
      e.faction === previousOwnerFaction &&
      e.centreSectorId === capturedSectorId
  );
  if (idx < 0) {
    return { pilot, relocated: false };
  }
  const ev = active[idx];
  const row =
    cfg.rows.find((r) => r.id === ev.rowId) ?? DEFAULT_MOTHERSHIP_ROW;

  // Find nearest own frontline base (BFS from capturedSectorId), fallback to strongest own base
  const visited = new Set<string>([capturedSectorId]);
  const queue: string[] = [capturedSectorId];
  let nearestFrontline: string | null = null;
  let nearestAnyOwn: string | null = null;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur !== capturedSectorId) {
      const st = pilot.baseStates?.[cur];
      if (
        st &&
        st.status === 'operational' &&
        getSectorFaction(pilot, cur) === previousOwnerFaction
      ) {
        if (!nearestAnyOwn) nearestAnyOwn = cur;
        const isFront = neighbours(cur).some(
          (nid) => getSectorFaction(pilot, nid) !== previousOwnerFaction
        );
        if (isFront) {
          nearestFrontline = cur;
          break;
        }
      }
    }
    for (const nid of neighbours(cur)) {
      if (visited.has(nid)) continue;
      visited.add(nid);
      queue.push(nid);
    }
  }

  const newHostId =
    nearestFrontline ??
    nearestAnyOwn ??
    findStrongestOwnFrontlineBase(pilot, previousOwnerFaction, capturedSectorId);

  if (!newHostId) {
    const ended: ActiveFleetEvent = {
      ...ev,
      status: 'ended',
      endReason: 'expired',
    };
    const remaining = active.filter((e) => e.id !== ev.id);
    let nextPilot: PilotAccount = {
      ...pilot,
      fleetEvents: {
        ...(pilot.fleetEvents ?? { active: [] }),
        active: remaining,
        history: [...(pilot.fleetEvents?.history ?? []), ended].slice(
          -FLEET_EVENT_HISTORY_MAX
        ),
      },
    };
    nextPilot = removeMissionById(nextPilot, ev.finalMissionId);
    return { pilot: nextPilot, relocated: false };
  }

  const nextPool = Math.floor(ev.pool * 0.8);
  const nextAreaIds = computeAreaIdsWithinHops(newHostId, row.areaHops);
  const updated: ActiveFleetEvent = {
    ...ev,
    centreSectorId: newHostId,
    areaIds: nextAreaIds,
    pool: nextPool,
  };
  let nextPilot: PilotAccount = {
    ...pilot,
    fleetEvents: {
      ...(pilot.fleetEvents ?? { active: [] }),
      active: active.map((e, i) => (i === idx ? updated : e)),
    },
  };
  if (ev.faction !== 'allied') {
    nextPilot = ensureFinalMissionForEvent(nextPilot, ev.id, day, adminConfig);
  }
  return { pilot: nextPilot, relocated: true, newHostId };
}

export interface MothershipPassiveMods {
  /** MK I: escorts take -10% damage (0.9) */
  escortDmgTakenMult: number;
  /** MK II: escorts +10% hit & +10% crit */
  escortHitBonusPct: number;
  escortCritBonus: number;
  /** MK V: mothership max shield +30% */
  mothershipShieldMult: number;
  /** MK VII: enemy hit -10% */
  enemyHitDeltaPct: number;
  /** MK IX: escorts +2 level */
  escortLevelBonus: number;
}

export function getMothershipPassiveMods(mk: number): MothershipPassiveMods {
  const clamped = Math.max(1, Math.min(10, Math.floor(mk || 1)));
  return {
    escortDmgTakenMult: clamped >= 1 ? 0.9 : 1,
    escortHitBonusPct: clamped >= 2 ? 10 : 0,
    escortCritBonus: clamped >= 2 ? 0.1 : 0,
    mothershipShieldMult: clamped >= 5 ? 1.3 : 1,
    enemyHitDeltaPct: clamped >= 7 ? -10 : 0,
    escortLevelBonus: clamped >= 9 ? 2 : 0,
  };
}

export function shouldMothershipRetreatNow(
  units: readonly CombatUnit[],
  fleetEventPoolRemaining: number | undefined
): boolean {
  const ms = units.find((u) => u.isMothership && u.alive && u.hp > 0);
  if (!ms) return false;
  const remainingPool = Math.max(0, Math.floor(fleetEventPoolRemaining ?? 0));
  if (remainingPool <= 0) return false;
  const aliveEscorts = units.filter(
    (u) =>
      u.side === ms.side &&
      u.id !== ms.id &&
      u.alive &&
      u.hp > 0 &&
      u.isMothershipEscort
  );
  return aliveEscorts.length === 0;
}

export interface MothershipTurnActionResult {
  units: CombatUnit[];
  fleetEventPoolRemaining: number;
  triggeredSkills: string[];
  damageDealtByTarget: Record<string, number>;
  summonedCount: number;
  healedAmount: number;
}

/**
 * Resolves a Mothership's active skills on its turn (MK III, IV, VI, VIII, X):
 * - MK VI: once heal 15% when under 30% HP
 * - MK IV: call 2 escorts from pool into free slots, cooldown 4
 * - MK X: one ultimate per battle (2.2x AoE)
 * - MK VIII: area attack every 4 turns (1.35x AoE)
 * - MK III: heavy shot every 3 turns (1.8x single target)
 */
export function resolveMothershipTurnSkills(params: {
  units: CombatUnit[];
  mothershipId: string;
  fleetEventPoolRemaining: number;
  battleCeiling?: number;
}): MothershipTurnActionResult {
  const ceiling = params.battleCeiling ?? FLEET_EVENT_MAX_BATTLE_SIZE;
  let units = params.units.map((u) => ({
    ...u,
    skillCooldowns: { ...u.skillCooldowns },
  }));
  const msIdx = units.findIndex((u) => u.id === params.mothershipId);
  if (msIdx < 0 || !units[msIdx].alive || !units[msIdx].isMothership) {
    return {
      units,
      fleetEventPoolRemaining: params.fleetEventPoolRemaining,
      triggeredSkills: [],
      damageDealtByTarget: {},
      summonedCount: 0,
      healedAmount: 0,
    };
  }

  let ms = units[msIdx];
  const mk = Math.max(1, Math.min(10, Math.floor(ms.mothershipMk ?? 1)));
  const turnCount = (ms.mothershipTurnCount ?? 0) + 1;
  const nextCooldowns = { ...ms.skillCooldowns };
  for (const k of Object.keys(nextCooldowns)) {
    if (nextCooldowns[k] > 0) nextCooldowns[k] -= 1;
  }
  ms = { ...ms, mothershipTurnCount: turnCount, skillCooldowns: nextCooldowns };
  units[msIdx] = ms;

  const triggeredSkills: string[] = [];
  const damageDealtByTarget: Record<string, number> = {};
  let poolRemaining = Math.max(0, Math.floor(params.fleetEventPoolRemaining));
  let summonedCount = 0;
  let healedAmount = 0;

  // MK VI: once heal 15% when under 30% HP
  if (
    mk >= 6 &&
    !ms.mothershipHealUsed &&
    ms.derived.maxHp > 0 &&
    ms.hp / ms.derived.maxHp < 0.3
  ) {
    healedAmount = Math.max(1, Math.round(ms.derived.maxHp * 0.15));
    ms = {
      ...ms,
      hp: Math.min(ms.derived.maxHp, ms.hp + healedAmount),
      mothershipHealUsed: true,
    };
    units[msIdx] = ms;
    triggeredSkills.push('ms_mk6');
  }

  // MK IV: call 2 escorts from pool into free slots, cooldown 4
  if (mk >= 4 && poolRemaining > 0 && (ms.skillCooldowns['ms_mk4'] ?? 0) <= 0) {
    const sideCount = units.filter((u) => u.side === ms.side && u.alive).length;
    const freeSlots = Math.max(0, ceiling - sideCount);
    const toSummon = Math.min(2, poolRemaining, freeSlots);
    if (toSummon > 0) {
      const template =
        units.find(
          (u) => u.side === ms.side && u.id !== ms.id && u.isMothershipEscort
        ) ?? units.find((u) => u.side === ms.side && u.id !== ms.id);
      for (let i = 0; i < toSummon; i++) {
        const cloneId = `${ms.id}_summon_${turnCount}_${i + 1}`;
        const baseMaxHp = template
          ? template.derived.maxHp
          : Math.max(100, Math.round(ms.derived.maxHp / 30));
        const baseMaxShield = template
          ? template.derived.maxShield
          : Math.round(baseMaxHp * 0.3);
        const summoned: CombatUnit = template
          ? {
              ...template,
              id: cloneId,
              name: `${template.name} +`,
              row: 'front',
              hp: baseMaxHp,
              shield: baseMaxShield,
              alive: true,
              isMothership: false,
              isMothershipEscort: true,
              statuses: [],
              skillCooldowns: {},
              usedOnceSkills: [],
            }
          : {
              ...ms,
              id: cloneId,
              name: 'Mothership Escort',
              callsign: `ESC-${turnCount}-${i + 1}`,
              row: 'front',
              isBoss: false,
              isMothership: false,
              isMothershipEscort: true,
              pinnedRearRow: false,
              derived: {
                ...ms.derived,
                maxHp: baseMaxHp,
                maxShield: baseMaxShield,
              },
              hp: baseMaxHp,
              shield: baseMaxShield,
              alive: true,
              statuses: [],
              skillCooldowns: {},
              usedOnceSkills: [],
            };
        units.push(summoned);
        summonedCount += 1;
        poolRemaining -= 1;
      }
      ms = {
        ...ms,
        skillCooldowns: { ...ms.skillCooldowns, ms_mk4: 4 },
      };
      units[msIdx] = ms;
      triggeredSkills.push('ms_mk4');
    }
  }

  const applyHit = (targetIdx: number, mult: number) => {
    const t = units[targetIdx];
    if (!t || !t.alive) return;
    const rawDmg = Math.max(1, Math.round(ms.derived.attackPower * mult));
    const shieldAbsorb = Math.min(t.shield, rawDmg);
    const hpDmg = Math.max(0, rawDmg - shieldAbsorb);
    const nextHp = Math.max(0, t.hp - hpDmg);
    units[targetIdx] = {
      ...t,
      shield: Math.max(0, t.shield - shieldAbsorb),
      hp: nextHp,
      alive: nextHp > 0,
    };
    damageDealtByTarget[t.id] = (damageDealtByTarget[t.id] ?? 0) + rawDmg;
  };

  const oppIndices = units
    .map((u, i) => ({ u, i }))
    .filter(({ u }) => u.side !== ms.side && u.alive);

  // MK X: one ultimate per battle (2.2x AoE)
  if (mk >= 10 && !ms.mothershipUltimateUsed && oppIndices.length > 0) {
    for (const { i } of oppIndices) {
      applyHit(i, 2.2);
    }
    ms = { ...ms, mothershipUltimateUsed: true };
    units[msIdx] = ms;
    triggeredSkills.push('ms_mk10');
  } else if (mk >= 8 && turnCount % 4 === 0 && oppIndices.length > 0) {
    // MK VIII: area attack every 4 turns
    for (const { i } of oppIndices) {
      applyHit(i, 1.35);
    }
    triggeredSkills.push('ms_mk8');
  } else if (mk >= 3 && turnCount % 3 === 0 && oppIndices.length > 0) {
    // MK III: heavy shot every 3 turns
    applyHit(oppIndices[0].i, 1.8);
    triggeredSkills.push('ms_mk3');
  }

  return {
    units,
    fleetEventPoolRemaining: poolRemaining,
    triggeredSkills,
    damageDealtByTarget,
    summonedCount,
    healedAmount,
  };
}
