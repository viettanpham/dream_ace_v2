import { getBuildingBac } from '../data/baseBuildings';
import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseRuntimeState,
  CruiseMissileConfig,
  PilotAccount,
  WorldNewsEntry,
} from '../types/game';

type FactionSide = BaseRuntimeState['faction'];
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getBaseSiege, getSiegePct } from './baseSiege';
import { getHopsMapFrom, getSectorFaction } from './frontline';

export const CRUISE_MISSILE_BUILDING_ID = 'ten_lua_hanh_trinh';
export const CRUISE_MISSILE_AA_BUILDING_ID = 'be_ten_lua_phong_khong';

const MAX_NUM = 999_999_999;

export const DEFAULT_CRUISE_MISSILE_CONFIG: CruiseMissileConfig = {
  switchOn: true,
  rangeHops: 2,
  dmgPctPerBac: 3,
  cooldownDays: 60,
  cooldownMinusDaysPer3Levels: 5,
  nmPerBac: 2000,
  interceptPctPerBac: 10,
  autoFire: true,
};

function clampNum(raw: unknown, fallback: number, min: number, max: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, raw));
}

function clampInt(raw: unknown, fallback: number, min: number, max: number): number {
  return Math.round(clampNum(raw, fallback, min, max));
}

export function cloneCruiseMissileConfig(
  cfg: CruiseMissileConfig = DEFAULT_CRUISE_MISSILE_CONFIG
): CruiseMissileConfig {
  return {
    switchOn: cfg.switchOn !== false,
    rangeHops: cfg.rangeHops,
    dmgPctPerBac: cfg.dmgPctPerBac,
    cooldownDays: cfg.cooldownDays,
    cooldownMinusDaysPer3Levels: cfg.cooldownMinusDaysPer3Levels,
    nmPerBac: cfg.nmPerBac,
    interceptPctPerBac: cfg.interceptPctPerBac,
    autoFire: cfg.autoFire !== false,
  };
}

export function sanitizeCruiseMissileConfig(
  raw?: Partial<CruiseMissileConfig> | null
): CruiseMissileConfig {
  const def = DEFAULT_CRUISE_MISSILE_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneCruiseMissileConfig(def);
  }
  return {
    switchOn: raw.switchOn !== false,
    rangeHops: clampInt(raw.rangeHops, def.rangeHops, 0, MAX_NUM),
    dmgPctPerBac: clampNum(raw.dmgPctPerBac, def.dmgPctPerBac, 0, 100),
    cooldownDays: clampInt(raw.cooldownDays, def.cooldownDays, 0, MAX_NUM),
    cooldownMinusDaysPer3Levels: clampInt(
      raw.cooldownMinusDaysPer3Levels,
      def.cooldownMinusDaysPer3Levels,
      0,
      MAX_NUM
    ),
    nmPerBac: clampInt(raw.nmPerBac, def.nmPerBac, 0, MAX_NUM),
    interceptPctPerBac: clampNum(raw.interceptPctPerBac, def.interceptPctPerBac, 0, 100),
    autoFire: raw.autoFire !== false,
  };
}

export function getCruiseMissileBuildingLevel(
  baseState: BaseRuntimeState | undefined | null
): number {
  const entry = baseState?.life?.buildings?.find(
    (b) => b.id === CRUISE_MISSILE_BUILDING_ID && b.level >= 1
  );
  return entry ? Math.floor(entry.level) : 0;
}

export function getCruiseMissileCooldownDays(
  level: number,
  cfg?: Partial<CruiseMissileConfig> | null
): number {
  const safeCfg = sanitizeCruiseMissileConfig(cfg);
  const safeL = Math.max(1, Math.floor(level));
  const reductions = Math.floor(safeL / 3);
  return Math.max(
    0,
    Math.round(safeCfg.cooldownDays - safeCfg.cooldownMinusDaysPer3Levels * reductions)
  );
}

export function getCruiseMissileNmCost(
  level: number,
  cfg?: Partial<CruiseMissileConfig> | null
): number {
  const safeCfg = sanitizeCruiseMissileConfig(cfg);
  if (level < 1) return 0;
  const bac = getBuildingBac(level);
  return Math.max(0, Math.round(safeCfg.nmPerBac * bac));
}

export function getCruiseMissileInterceptChancePct(
  targetBaseState: BaseRuntimeState | undefined | null,
  cfg?: Partial<CruiseMissileConfig> | null
): number {
  const safeCfg = sanitizeCruiseMissileConfig(cfg);
  const aa = targetBaseState?.life?.buildings?.find(
    (b) => b.id === CRUISE_MISSILE_AA_BUILDING_ID && b.level >= 1
  );
  if (!aa) return 0;
  const aaBac = getBuildingBac(aa.level);
  return Math.max(0, Math.min(100, safeCfg.interceptPctPerBac * aaBac));
}

export interface CruiseMissileReadyInfo {
  switchOn: boolean;
  built: boolean;
  level: number;
  bac: number;
  ready: boolean;
  readyDay: number;
  remainingDays: number;
  nmCost: number;
  nmStock: number;
  hasEnoughNm: boolean;
  rangeHops: number;
  cooldownDays: number;
  dmgPct: number;
}

export function getCruiseMissileReadyInfo(
  baseState: BaseRuntimeState | undefined | null,
  worldDay: number,
  cfg?: Partial<CruiseMissileConfig> | null
): CruiseMissileReadyInfo {
  const safeCfg = sanitizeCruiseMissileConfig(cfg);
  const safeDay = Math.max(0, Math.floor(Number.isFinite(worldDay) ? worldDay : 0));
  const level = getCruiseMissileBuildingLevel(baseState);
  const built = level >= 1;
  const bac = built ? getBuildingBac(level) : 0;
  const readyDay = Math.max(0, Math.floor(baseState?.life?.cruiseReadyDay ?? 0));
  const remainingDays = Math.max(0, readyDay - safeDay);
  const nmCost = built ? getCruiseMissileNmCost(level, safeCfg) : 0;
  const nmStock = Math.max(0, Math.round(baseState?.life?.nmStock ?? 0));
  const cooldownDays = built ? getCruiseMissileCooldownDays(level, safeCfg) : safeCfg.cooldownDays;
  const dmgPct = built ? Math.max(0, Math.min(100, safeCfg.dmgPctPerBac * bac)) : 0;

  return {
    switchOn: safeCfg.switchOn,
    built,
    level,
    bac,
    ready: built && remainingDays === 0,
    readyDay,
    remainingDays,
    nmCost,
    nmStock,
    hasEnoughNm: nmStock >= nmCost,
    rangeHops: safeCfg.rangeHops,
    cooldownDays,
    dmgPct,
  };
}

export interface CruiseTargetInfo {
  sectorId: string;
  name: string;
  faction: FactionSide;
  hops: number;
  hp: number;
  maxHp: number;
  hpPct: number;
  shield: number;
  maxShield: number;
  shieldPct: number;
  isBesieged: boolean;
  interceptPct: number;
}

function isTargetBesiegedBySide(
  pilot: PilotAccount,
  firingFaction: 'allied' | 'hostile',
  targetSectorId: string,
  targetState: BaseRuntimeState | undefined
): boolean {
  if (targetState?.underAttack) {
    return true;
  }
  const sideFleets =
    firingFaction === 'allied'
      ? (pilot.fleets?.ally ?? [])
      : (pilot.fleets?.enemy ?? []);
  for (const f of sideFleets) {
    if (f.role !== 'assault') continue;
    if (f.targetId === targetSectorId || f.locationId === targetSectorId) {
      return true;
    }
  }
  if (firingFaction === 'allied' && Array.isArray(pilot.taskForces)) {
    for (const tf of pilot.taskForces) {
      if (
        tf.role === 'assault' &&
        tf.targetSectorId === targetSectorId &&
        (tf.status === 'active' || tf.status === 'gathering')
      ) {
        return true;
      }
    }
  }
  return false;
}

export function getCruiseTargets(
  pilot: PilotAccount,
  fromSectorId: string,
  adminConfig?: Partial<AdminConfig> | null
): CruiseTargetInfo[] {
  const cfg = sanitizeCruiseMissileConfig(adminConfig?.cruiseMissile);
  if (!cfg.switchOn || cfg.rangeHops <= 0) return [];
  const fromNode = getMapNodeById(fromSectorId);
  if (!fromNode) return [];
  const firingFaction = getSectorFaction(pilot, fromSectorId);
  if (firingFaction !== 'allied' && firingFaction !== 'hostile') return [];
  const enemyFaction: FactionSide =
    firingFaction === 'allied' ? 'hostile' : 'allied';

  const hopsMap = getHopsMapFrom(fromSectorId, cfg.rangeHops);
  const targets: CruiseTargetInfo[] = [];

  for (const [sectorId, hops] of hopsMap.entries()) {
    if (hops < 1 || hops > cfg.rangeHops) continue;
    const targetNode = getMapNodeById(sectorId);
    if (!targetNode) continue;
    const targetFaction = getSectorFaction(pilot, sectorId);
    if (targetFaction !== enemyFaction) continue;

    const targetState = pilot.baseStates?.[sectorId];
    const siege = getBaseSiege(
      targetState,
      targetNode.baseType,
      adminConfig?.baseSiege,
      adminConfig?.baseLife,
      adminConfig?.baseTypes,
      targetNode.baseTypeVariant
    );
    const pct = getSiegePct(siege);
    const isBesieged = isTargetBesiegedBySide(
      pilot,
      firingFaction,
      sectorId,
      targetState
    );
    const interceptPct = getCruiseMissileInterceptChancePct(targetState, cfg);

    targets.push({
      sectorId,
      name: targetNode.name,
      faction: targetFaction,
      hops,
      hp: siege.hp,
      maxHp: siege.maxHp,
      hpPct: pct.hpPct,
      shield: siege.shield,
      maxShield: siege.maxShield,
      shieldPct: pct.shieldPct,
      isBesieged,
      interceptPct,
    });
  }

  targets.sort((a, b) => {
    if (a.isBesieged !== b.isBesieged) return a.isBesieged ? -1 : 1;
    if (a.hpPct !== b.hpPct) return a.hpPct - b.hpPct;
    if (a.shieldPct !== b.shieldPct) return a.shieldPct - b.shieldPct;
    if (a.hops !== b.hops) return a.hops - b.hops;
    return a.sectorId.localeCompare(b.sectorId);
  });

  return targets;
}

export type CruiseLaunchReason =
  | 'disabled'
  | 'invalid_base'
  | 'not_allied'
  | 'no_building'
  | 'not_ready'
  | 'not_enough_nm'
  | 'out_of_range';

export interface CruiseLaunchCheck {
  ok: boolean;
  reason?: CruiseLaunchReason;
  nmCost: number;
  remainingDays: number;
  cooldownDays: number;
  level: number;
  bac: number;
  hops: number;
}

export function canLaunchCruiseMissile(
  pilot: PilotAccount,
  fromSectorId: string,
  targetSectorId: string,
  worldDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: { requireAllied?: boolean }
): CruiseLaunchCheck {
  const cfg = sanitizeCruiseMissileConfig(adminConfig?.cruiseMissile);
  const safeDay = Math.max(0, Math.floor(Number.isFinite(worldDay) ? worldDay : 0));
  const empty: CruiseLaunchCheck = {
    ok: false,
    nmCost: 0,
    remainingDays: 0,
    cooldownDays: cfg.cooldownDays,
    level: 0,
    bac: 0,
    hops: Number.POSITIVE_INFINITY,
  };

  if (!cfg.switchOn) {
    return { ...empty, reason: 'disabled' };
  }
  const fromNode = getMapNodeById(fromSectorId);
  const fromState = pilot.baseStates?.[fromSectorId];
  if (!fromNode || !fromState) {
    return { ...empty, reason: 'invalid_base' };
  }
  const firingFaction = getSectorFaction(pilot, fromSectorId);
  if (opts?.requireAllied && firingFaction !== 'allied') {
    return { ...empty, reason: 'not_allied' };
  }
  if (firingFaction !== 'allied' && firingFaction !== 'hostile') {
    return { ...empty, reason: 'invalid_base' };
  }

  const readyInfo = getCruiseMissileReadyInfo(fromState, safeDay, cfg);
  if (!readyInfo.built) {
    return { ...empty, reason: 'no_building' };
  }

  const targetNode = getMapNodeById(targetSectorId);
  const targetFaction = targetNode ? getSectorFaction(pilot, targetSectorId) : null;
  const enemyFaction: FactionSide =
    firingFaction === 'allied' ? 'hostile' : 'allied';
  const hopsMap = getHopsMapFrom(fromSectorId, cfg.rangeHops);
  const hops = hopsMap.get(targetSectorId) ?? Number.POSITIVE_INFINITY;

  const baseCheck: Omit<CruiseLaunchCheck, 'ok' | 'reason'> = {
    nmCost: readyInfo.nmCost,
    remainingDays: readyInfo.remainingDays,
    cooldownDays: readyInfo.cooldownDays,
    level: readyInfo.level,
    bac: readyInfo.bac,
    hops,
  };

  if (!readyInfo.ready) {
    return { ...baseCheck, ok: false, reason: 'not_ready' };
  }
  if (!readyInfo.hasEnoughNm) {
    return { ...baseCheck, ok: false, reason: 'not_enough_nm' };
  }
  if (
    !targetNode ||
    targetFaction !== enemyFaction ||
    hops < 1 ||
    hops > cfg.rangeHops
  ) {
    return { ...baseCheck, ok: false, reason: 'out_of_range' };
  }

  return { ...baseCheck, ok: true };
}

export interface CruiseLaunchResult {
  ok: boolean;
  reason?: CruiseLaunchReason;
  pilot: PilotAccount;
  intercepted?: boolean;
  interceptChancePct?: number;
  nmSpent?: number;
  shieldDmg?: number;
  hpDmg?: number;
  nextReadyDay?: number;
  news?: WorldNewsEntry;
}

function appendNewsCapped(
  existing: WorldNewsEntry[] | undefined,
  entries: WorldNewsEntry[],
  newsSize: number
): WorldNewsEntry[] {
  const cap = Math.max(0, Math.floor(newsSize));
  const combined = [...(existing ?? []), ...entries];
  if (cap === 0) return [];
  return combined.length > cap ? combined.slice(combined.length - cap) : combined;
}

export function fireCruiseMissile(
  pilot: PilotAccount,
  fromSectorId: string,
  targetSectorId: string,
  worldDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: {
    rng?: () => number;
    requireAllied?: boolean;
    skipWorldNewsAppend?: boolean;
    newsSeq?: number;
  }
): CruiseLaunchResult {
  const cfg = sanitizeCruiseMissileConfig(adminConfig?.cruiseMissile);
  const safeDay = Math.max(0, Math.floor(Number.isFinite(worldDay) ? worldDay : 0));
  const check = canLaunchCruiseMissile(
    pilot,
    fromSectorId,
    targetSectorId,
    safeDay,
    adminConfig,
    { requireAllied: opts?.requireAllied }
  );
  if (!check.ok) {
    return { ok: false, reason: check.reason, pilot };
  }

  const fromState = pilot.baseStates[fromSectorId];
  const targetNode = getMapNodeById(targetSectorId)!;
  const targetState = pilot.baseStates?.[targetSectorId];
  const firingFaction = getSectorFaction(pilot, fromSectorId);
  const rng = opts?.rng ?? Math.random;

  const nmSpent = check.nmCost;
  const nextNmStock = Math.max(
    0,
    Math.round((fromState.life?.nmStock ?? 0) - nmSpent)
  );
  const nextReadyDay = safeDay + check.cooldownDays;

  const updatedFromState: BaseRuntimeState = {
    ...fromState,
    life: fromState.life
      ? {
          ...fromState.life,
          nmStock: nextNmStock,
          cruiseReadyDay: nextReadyDay,
        }
      : undefined,
  };

  const interceptChancePct = getCruiseMissileInterceptChancePct(targetState, cfg);
  const intercepted =
    interceptChancePct > 0 && rng() * 100 < interceptChancePct;

  const siegeBefore = getBaseSiege(
    targetState,
    targetNode.baseType,
    adminConfig?.baseSiege,
    adminConfig?.baseLife,
    adminConfig?.baseTypes,
    targetNode.baseTypeVariant
  );

  let shieldDmg = 0;
  let hpDmg = 0;
  let nextShield = siegeBefore.shield;
  let nextHp = siegeBefore.hp;

  if (!intercepted) {
    const rawDmg = Math.round(
      (siegeBefore.maxHp + siegeBefore.maxShield) *
        ((cfg.dmgPctPerBac * check.bac) / 100)
    );
    shieldDmg = Math.min(siegeBefore.shield, Math.max(0, rawDmg));
    nextShield = Math.max(0, siegeBefore.shield - shieldDmg);
    const leftover = Math.max(0, rawDmg - shieldDmg);

    // Home base (capital) floor: 10% of max HP; other bases: 1 HP. A missile NEVER captures.
    const hpFloor =
      targetNode.baseType === 'capital'
        ? Math.max(1, Math.ceil(siegeBefore.maxHp * 0.1))
        : Math.min(siegeBefore.maxHp, 1);

    if (leftover > 0 && siegeBefore.hp > hpFloor) {
      nextHp = Math.max(hpFloor, siegeBefore.hp - leftover);
      hpDmg = Math.max(0, siegeBefore.hp - nextHp);
    }
  }

  const nextTargetBaseState: BaseRuntimeState = targetState
    ? {
        ...targetState,
        siegeShield: nextShield,
        siegeHp: nextHp,
        siegeMaxSnapshot: {
          hp: siegeBefore.maxHp,
          shield: siegeBefore.maxShield,
        },
      }
    : {
        faction: getSectorFaction(pilot, targetSectorId),
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
        siegeShield: nextShield,
        siegeHp: nextHp,
        siegeMaxSnapshot: {
          hp: siegeBefore.maxHp,
          shield: siegeBefore.maxShield,
        },
      };

  const pctAfter = getSiegePct({
    shield: nextShield,
    hp: nextHp,
    maxShield: siegeBefore.maxShield,
    maxHp: siegeBefore.maxHp,
  });

  const news: WorldNewsEntry = {
    day: safeDay,
    kind: 'cruise_missile',
    sectorId: fromSectorId,
    otherId: targetSectorId,
    params: {
      faction: firingFaction,
      intercepted: intercepted ? 1 : 0,
      interceptPct: Math.round(interceptChancePct),
      shieldDmg,
      hpDmg,
      hpPctAfter: pctAfter.hpPct,
      shieldPctAfter: pctAfter.shieldPct,
      bac: check.bac,
    },
  };

  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const nextWorldNews = opts?.skipWorldNewsAppend
    ? pilot.worldNews
    : appendNewsCapped(pilot.worldNews, [news], lifeCfg.newsSize);

  const nextPilot: PilotAccount = {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [fromSectorId]: updatedFromState,
      [targetSectorId]: nextTargetBaseState,
    },
    ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
  };

  return {
    ok: true,
    pilot: nextPilot,
    intercepted,
    interceptChancePct,
    nmSpent,
    shieldDmg,
    hpDmg,
    nextReadyDay,
    news,
  };
}

export interface CruiseAutoFireResult {
  pilot: PilotAccount;
  firedCount: number;
  news: WorldNewsEntry[];
}

export function runDailyCruiseMissileAutoFire(
  pilot: PilotAccount,
  worldDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: {
    rng?: () => number;
    skipWorldNewsAppend?: boolean;
  }
): CruiseAutoFireResult {
  const cfg = sanitizeCruiseMissileConfig(adminConfig?.cruiseMissile);
  if (!cfg.switchOn || !cfg.autoFire) {
    return { pilot, firedCount: 0, news: [] };
  }
  const safeDay = Math.max(0, Math.floor(Number.isFinite(worldDay) ? worldDay : 0));
  const rng = opts?.rng ?? Math.random;

  let curPilot = pilot;
  const emittedNews: WorldNewsEntry[] = [];
  let firedCount = 0;

  for (const node of getMapNodes()) {
    const baseState = curPilot.baseStates?.[node.id];
    if (!baseState) continue;
    const faction = getSectorFaction(curPilot, node.id);
    if (faction !== 'allied' && faction !== 'hostile') continue;

    const readyInfo = getCruiseMissileReadyInfo(baseState, safeDay, cfg);
    if (!readyInfo.built || !readyInfo.ready || !readyInfo.hasEnoughNm) continue;

    const targets = getCruiseTargets(curPilot, node.id, adminConfig);
    if (targets.length === 0) continue;

    const chosen = targets[0];
    const res = fireCruiseMissile(
      curPilot,
      node.id,
      chosen.sectorId,
      safeDay,
      adminConfig,
      {
        rng,
        skipWorldNewsAppend: true,
        newsSeq: firedCount,
      }
    );
    if (res.ok) {
      curPilot = res.pilot;
      firedCount += 1;
      if (res.news) {
        emittedNews.push(res.news);
      }
    }
  }

  if (!opts?.skipWorldNewsAppend && emittedNews.length > 0) {
    const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
    curPilot = {
      ...curPilot,
      worldNews: appendNewsCapped(curPilot.worldNews, emittedNews, lifeCfg.newsSize),
    };
  }

  return {
    pilot: curPilot,
    firedCount,
    news: emittedNews,
  };
}
