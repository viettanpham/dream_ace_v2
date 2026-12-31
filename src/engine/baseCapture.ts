import { getMapNodeById, getSectorById } from '../data/maps';
import { getCachedConfig, setCachedConfig } from './configCache';
import type {
  BaseBuffsConfig,
  BaseCaptureConfig,
  BaseCaptureLostConfig,
  BaseCaptureTakeoverConfig,
  BaseFaction,
  BaseLifeBuildingState,
  BaseLifeConfig,
  BaseRuntimeState,
  BaseSiegeConfig,
  BaseTakeoverState,
  BaseTypesConfig,
  NationBuffsConfig,
  NationConfig,
  PilotAccount,
  WorldNewsEntry,
} from '../types/game';
import { onBaseFactionChanged } from './baseBuffs';
import { onBaseCapturedOrLostForEvents } from './event3';
import { relocateMothershipOnHostCaptured } from './fleetEvents';
import { onNationBuffsBaseOwnerChange } from './nationBuffs';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getBaseSiege, sanitizeBaseSiegeConfig } from './baseSiege';
import { getBaseLevel, getBaseMk } from './baseTypes';
import { initEnemyFactionState } from './enemyFaction';
import { sanitizeNationConfig } from './nationConfig';
import { appendNationLedger } from './nationInbox';
import { applyCaptureResidentUnrest } from './residentMood';
import { cancelSocialFundCampaignOnLoss } from './socialFundCampaign';

const MAX_ADMIN_NUMBER = 999_999_999;

export const DEFAULT_BASE_CAPTURE_CONFIG: BaseCaptureConfig = {
  switchOn: true,
  lost: {
    buildingsPct: 30,
    fundCrPct: 40,
    fundWpPct: 100,
    popPct: 30,
  },
  lootToCapturerPct: 0,
  evacuationPct: 50,
  takeover: {
    switchOn: true,
    startHpPct: 30,
    startShieldPct: 30,
    days: 10,
    regenPctPerDay: 10,
    steps: 3,
    chargePct: 13.3,
    autoUsePct: 70,
    defPct: 15,
    evaPct: 9,
  },
};

function clampPct(raw: unknown, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(0, Math.min(100, raw));
}

function clampNonNegInt(raw: unknown, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(0, Math.min(MAX_ADMIN_NUMBER, Math.floor(raw)));
}

function clampNonNegNum(raw: unknown, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(0, Math.min(MAX_ADMIN_NUMBER, raw));
}

export function cloneBaseCaptureConfig(
  cfg: BaseCaptureConfig = DEFAULT_BASE_CAPTURE_CONFIG
): BaseCaptureConfig {
  return {
    switchOn: cfg.switchOn,
    lost: { ...cfg.lost },
    lootToCapturerPct: cfg.lootToCapturerPct,
    evacuationPct: cfg.evacuationPct,
    takeover: { ...cfg.takeover },
  };
}

const baseCaptureConfigCache = new WeakMap<object, BaseCaptureConfig>();

export function sanitizeBaseCaptureConfig(
  raw: unknown
): BaseCaptureConfig {
  const def = DEFAULT_BASE_CAPTURE_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneBaseCaptureConfig(def);
  }
  const cached = getCachedConfig(baseCaptureConfigCache, raw);
  if (cached) return cached;
  const src = raw as Partial<BaseCaptureConfig>;
  const rawLost =
    src.lost && typeof src.lost === 'object'
      ? (src.lost as Partial<BaseCaptureLostConfig>)
      : {};
  const rawTakeover =
    src.takeover && typeof src.takeover === 'object'
      ? (src.takeover as Partial<BaseCaptureTakeoverConfig>)
      : {};

  return setCachedConfig(baseCaptureConfigCache, raw, {
    switchOn: typeof src.switchOn === 'boolean' ? src.switchOn : def.switchOn,
    lost: {
      buildingsPct: clampPct(rawLost.buildingsPct, def.lost.buildingsPct),
      fundCrPct: clampPct(rawLost.fundCrPct, def.lost.fundCrPct),
      fundWpPct: clampPct(rawLost.fundWpPct, def.lost.fundWpPct),
      popPct: clampPct(rawLost.popPct, def.lost.popPct),
    },
    lootToCapturerPct: clampPct(src.lootToCapturerPct, def.lootToCapturerPct),
    evacuationPct: clampPct(src.evacuationPct, def.evacuationPct),
    takeover: {
      switchOn:
        typeof rawTakeover.switchOn === 'boolean'
          ? rawTakeover.switchOn
          : def.takeover.switchOn,
      startHpPct: clampPct(rawTakeover.startHpPct, def.takeover.startHpPct),
      startShieldPct: clampPct(
        rawTakeover.startShieldPct,
        def.takeover.startShieldPct
      ),
      days: clampNonNegInt(rawTakeover.days, def.takeover.days),
      regenPctPerDay: clampPct(
        rawTakeover.regenPctPerDay,
        def.takeover.regenPctPerDay
      ),
      steps: clampNonNegInt(rawTakeover.steps, def.takeover.steps),
      chargePct: clampPct(rawTakeover.chargePct, def.takeover.chargePct),
      autoUsePct: clampPct(rawTakeover.autoUsePct, def.takeover.autoUsePct),
      defPct: clampNonNegNum(rawTakeover.defPct, def.takeover.defPct),
      evaPct: clampNonNegNum(rawTakeover.evaPct, def.takeover.evaPct),
    },
  });
}

export function sanitizeBaseTakeoverState(
  raw: unknown
): BaseTakeoverState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Partial<BaseTakeoverState>;
  const faction: BaseFaction | null =
    src.faction === 'allied' ||
    src.faction === 'hostile' ||
    src.faction === 'neutral'
      ? src.faction
      : null;
  if (!faction) return undefined;
  if (
    typeof src.startDay !== 'number' ||
    !Number.isFinite(src.startDay) ||
    src.startDay < 0
  ) {
    return undefined;
  }
  const stepsUsed =
    typeof src.stepsUsed === 'number' && Number.isFinite(src.stepsUsed)
      ? Math.max(0, Math.min(MAX_ADMIN_NUMBER, Math.floor(src.stepsUsed)))
      : 0;
  const lastTickDay =
    typeof src.lastTickDay === 'number' &&
    Number.isFinite(src.lastTickDay) &&
    src.lastTickDay >= 0
      ? Math.floor(src.lastTickDay)
      : undefined;

  return {
    faction,
    startDay: Math.floor(src.startDay),
    stepsUsed,
    ...(lastTickDay !== undefined ? { lastTickDay } : {}),
  };
}

export type BaseOwnerChangeCause =
  | 'assault'
  | 'raid_strike'
  | 'npc_raid'
  | 'fleet_open_road';

export interface BaseOwnerChangeOptions {
  baseCaptureCfg?: Partial<BaseCaptureConfig> | null;
  baseSiegeCfg?: Partial<BaseSiegeConfig> | null;
  baseLifeCfg?: Partial<BaseLifeConfig> | null;
  baseTypesCfg?: Partial<BaseTypesConfig> | null;
  baseBuffsCfg?: Partial<BaseBuffsConfig> | null;
  nationCfg?: Partial<NationConfig> | null;
  nationBuffsCfg?: Partial<NationBuffsConfig> | null;
  month?: number;
  /** Caller appends returned `news` into `pilot.worldNews` itself. */
  skipWorldNewsAppend?: boolean;
}

export interface BaseOwnerChangeResult {
  pilot: PilotAccount;
  changed: boolean;
  news: WorldNewsEntry[];
  evacuatedCr: number;
  lootCr: number;
  newMaxHp: number;
  newMaxShield: number;
  newLevel: number;
  newMk: number;
}

function appendWorldNewsCapped(
  existing: readonly WorldNewsEntry[] | undefined,
  incoming: readonly WorldNewsEntry[],
  newsSize: number
): WorldNewsEntry[] | undefined {
  if (incoming.length === 0) return existing ? [...existing] : undefined;
  const cap = Math.max(0, Math.floor(newsSize));
  if (cap === 0) return [];
  const merged = [...(existing ?? []), ...incoming];
  return merged.length > cap ? merged.slice(merged.length - cap) : merged;
}

/**
 * BR-7 ITEM 2: Single canonical owner-change handler called by all 3 capture paths
 * (player assault, monthly raid strike, daily NPC raid).
 * Allied capital still NEVER flips.
 */
export function applyBaseOwnerChange(
  pilot: PilotAccount,
  sectorId: string,
  newFaction: BaseFaction,
  day: number,
  cause: BaseOwnerChangeCause,
  opts?: BaseOwnerChangeOptions
): BaseOwnerChangeResult {
  const sector = getMapNodeById(sectorId) ?? getSectorById(sectorId);
  const curBase: BaseRuntimeState | undefined = pilot.baseStates?.[sectorId];
  const prevFaction: BaseFaction = curBase?.faction ?? sector.initialFaction;

  // Hard guard: allied capital NEVER flips.
  if (
    (sector.baseType === 'capital' && prevFaction === 'allied') ||
    prevFaction === newFaction
  ) {
    const curSiege = getBaseSiege(
      curBase,
      sector.baseType,
      opts?.baseSiegeCfg,
      opts?.baseLifeCfg,
      opts?.baseTypesCfg,
      sector.baseTypeVariant
    );
    return {
      pilot,
      changed: false,
      news: [],
      evacuatedCr: 0,
      lootCr: 0,
      newMaxHp: curSiege.maxHp,
      newMaxShield: curSiege.maxShield,
      newLevel: curBase?.life ? getBaseLevel(curBase.life) : 1,
      newMk: curBase?.life ? getBaseMk(curBase.life, sector.baseType) : 0,
    };
  }

  const cfg = sanitizeBaseCaptureConfig(opts?.baseCaptureCfg);
  const siegeCfg = sanitizeBaseSiegeConfig(opts?.baseSiegeCfg);
  const lifeCfg = sanitizeBaseLifeConfig(opts?.baseLifeCfg);
  const nationCfg = sanitizeNationConfig(opts?.nationCfg);
  const safeDay = Math.max(0, Math.floor(day));
  const curMonth = Math.max(
    1,
    Math.floor(opts?.month ?? pilot.campaignMonth ?? 1)
  );

  let nextLife = curBase?.life;
  let lostCr = 0;
  let lostPop = 0;
  let evacuatedCr = 0;
  let lootCr = 0;
  let nextNationFund = pilot.nationFund;
  let nextNationLedger = pilot.nationLedger;
  let nextEnemyFaction = pilot.enemyFaction;

  if (cfg.switchOn && nextLife) {
    // (a) LOST ratios
    const nextBuildings: BaseLifeBuildingState[] = [];
    for (const b of nextLife.buildings) {
      const nextLevel = Math.max(
        0,
        Math.round((b.level * (100 - cfg.lost.buildingsPct)) / 100)
      );
      const isRunningBuild = b.doneDay !== null && b.doneDay !== undefined;
      if (nextLevel <= 0 && !isRunningBuild) {
        continue;
      }
      nextBuildings.push({
        ...b,
        level: nextLevel,
      });
    }

    const oldFundCr = Math.max(0, Math.round(nextLife.fund ?? 0));
    const keptFundCr = Math.max(
      0,
      Math.round((oldFundCr * (100 - cfg.lost.fundCrPct)) / 100)
    );
    lostCr = Math.max(0, oldFundCr - keptFundCr);

    const oldFundWp = Math.max(0, Math.round(nextLife.fundWp ?? 0));
    const keptFundWp = Math.max(
      0,
      Math.round((oldFundWp * (100 - cfg.lost.fundWpPct)) / 100)
    );

    const oldPop = Math.max(0, Math.round(nextLife.pop ?? 0));
    const keptPop = Math.max(
      0,
      Math.round((oldPop * (100 - cfg.lost.popPct)) / 100)
    );
    lostPop = Math.max(0, oldPop - keptPop);

    nextLife = {
      ...nextLife,
      buildings: nextBuildings,
      fund: keptFundCr,
      ...(nextLife.fundWp !== undefined || keptFundWp > 0
        ? { fundWp: keptFundWp }
        : {}),
      pop: keptPop,
      popCarry: 0,
    };

    // Capturer loot = lootToCapturerPct of lost CR (default 0)
    lootCr = Math.max(
      0,
      Math.round((lostCr * cfg.lootToCapturerPct) / 100)
    );
    if (lootCr > 0) {
      if (newFaction === 'allied') {
        nextNationFund = Math.max(
          0,
          Math.round((nextNationFund ?? 0) + lootCr)
        );
      } else if (newFaction === 'hostile') {
        const baseEf =
          nextEnemyFaction ??
          initEnemyFactionState({
            seed: pilot.name || 'default',
            baseStates: pilot.baseStates,
            month: curMonth,
            nationCfg,
          });
        nextEnemyFaction = {
          ...baseEf,
          treasuryCr: Math.max(0, Math.round((baseEf.treasuryCr ?? 0) + lootCr)),
        };
      }
    }

    // (b) Evacuation = lost CR * evacuationPct / 100 -> LOSER's national fund
    evacuatedCr = Math.max(
      0,
      Math.round((lostCr * cfg.evacuationPct) / 100)
    );
    if (evacuatedCr > 0) {
      if (prevFaction === 'allied') {
        nextNationFund = Math.max(
          0,
          Math.round((nextNationFund ?? 0) + evacuatedCr)
        );
        nextNationLedger = appendNationLedger(
          nextNationLedger,
          {
            day: safeDay,
            kind: 'evacuation',
            amount: evacuatedCr,
            sectorId,
          },
          nationCfg.ledgerSize
        );
      } else if (prevFaction === 'hostile') {
        const baseEf =
          nextEnemyFaction ??
          initEnemyFactionState({
            seed: pilot.name || 'default',
            baseStates: pilot.baseStates,
            month: curMonth,
            nationCfg,
          });
        nextEnemyFaction = {
          ...baseEf,
          treasuryCr: Math.max(
            0,
            Math.round((baseEf.treasuryCr ?? 0) + evacuatedCr)
          ),
        };
      }
    }
  }

  // P2-4 ITEM 6: Capture resident unrest (after existing takeover pop losses)
  let cancelledCampaignNews: WorldNewsEntry | null = null;
  if (nextLife) {
    nextLife = applyCaptureResidentUnrest(nextLife, lifeCfg);
    const cancelRes = cancelSocialFundCampaignOnLoss(nextLife, sectorId, safeDay);
    nextLife = cancelRes.life;
    cancelledCampaignNews = cancelRes.news;
  }

  // (c) Level & MK recomputed by BR-3a helpers from updated buildings
  const newLevel = nextLife ? getBaseLevel(nextLife) : 1;
  const newMk = nextLife ? getBaseMk(nextLife, sector.baseType) : 0;

  // (e) Siege pool from new level/MK; start at startHpPct% / startShieldPct% when takeover ON
  const freshMax = getBaseSiege(
    {
      faction: newFaction,
      status: 'damaged',
      repairMonthsRemaining: 0,
      underAttack: false,
      attackCountdownMonths: 0,
      attackFromSectorId: null,
      ...(nextLife ? { life: nextLife } : {}),
    },
    sector.baseType,
    siegeCfg,
    opts?.baseLifeCfg,
    opts?.baseTypesCfg,
    sector.baseTypeVariant
  );

  const takeoverActive = cfg.switchOn && cfg.takeover.switchOn;
  const startHp = takeoverActive
    ? Math.max(
        1,
        Math.min(
          freshMax.maxHp,
          Math.round((freshMax.maxHp * cfg.takeover.startHpPct) / 100)
        )
      )
    : freshMax.maxHp;
  const startShield = takeoverActive
    ? Math.max(
        0,
        Math.min(
          freshMax.maxShield,
          Math.round((freshMax.maxShield * cfg.takeover.startShieldPct) / 100)
        )
      )
    : freshMax.maxShield;

  // (f) Takeover state
  const nextTakeover: BaseTakeoverState | undefined = takeoverActive
    ? {
        faction: newFaction,
        startDay: safeDay,
        stepsUsed: 0,
      }
    : undefined;

  const updatedBase: BaseRuntimeState = {
    faction: newFaction,
    status: 'damaged',
    repairMonthsRemaining: 0,
    underAttack: false,
    attackCountdownMonths: 0,
    attackFromSectorId: null,
    siegeShield: startShield,
    siegeHp: startHp,
    siegeMaxSnapshot: {
      hp: freshMax.maxHp,
      shield: freshMax.maxShield,
    },
    lastAttackedMonth: curMonth,
    ...(nextLife ? { life: nextLife } : {}),
    ...(nextTakeover ? { takeover: nextTakeover } : {}),
  };

  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...pilot.baseStates,
    [sectorId]: updatedBase,
  };

  // (g) News: 'capture' + takeover start ('takeover', scope: 'nation')
  const emittedNews: WorldNewsEntry[] = [];
  if (cancelledCampaignNews) {
    emittedNews.push(cancelledCampaignNews);
  }
  if (cfg.switchOn) {
    emittedNews.push({
      day: safeDay,
      kind: 'capture',
      sectorId,
      params: {
        winnerFaction: newFaction,
        loserFaction: prevFaction,
        cause,
        buildingsPct: cfg.lost.buildingsPct,
        fundCrPct: cfg.lost.fundCrPct,
        lostCr,
        evacuatedCr,
        fundWpPct: cfg.lost.fundWpPct,
        wpLostAll: cfg.lost.fundWpPct >= 100,
        popPct: cfg.lost.popPct,
        lostPop,
      },
    });
    if (takeoverActive) {
      emittedNews.push({
        day: safeDay,
        kind: 'takeover',
        sectorId,
        params: {
          scope: 'nation',
          phase: 'start',
          maxDays: cfg.takeover.days,
          faction: newFaction,
        },
      });
    }
  }

  const nextWorldNews = opts?.skipWorldNewsAppend
    ? pilot.worldNews
    : appendWorldNewsCapped(pilot.worldNews, emittedNews, lifeCfg.newsSize);

  let nextPilot: PilotAccount = {
    ...pilot,
    baseStates: nextBaseStates,
    ...(nextNationFund !== undefined ? { nationFund: nextNationFund } : {}),
    ...(nextNationLedger !== undefined
      ? { nationLedger: nextNationLedger }
      : {}),
    ...(nextEnemyFaction !== undefined
      ? { enemyFaction: nextEnemyFaction }
      : {}),
    ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
  };

  // (d) Trigger BR-15 national buffs (momentum +1 / loss -> 0, support jump on loss)
  // Run BEFORE BR-5 neighbour Hậu thuẫn so newly jumped Support rank applies to Hậu thuẫn gain!
  const nbRes = onNationBuffsBaseOwnerChange(
    nextPilot,
    sectorId,
    prevFaction,
    newFaction,
    safeDay,
    opts?.nationBuffsCfg,
    {
      newsSize: lifeCfg.newsSize,
      skipWorldNewsAppend: opts?.skipWorldNewsAppend,
    }
  );
  nextPilot = nbRes.pilot;
  if (nbRes.news.length > 0) {
    emittedNews.push(...nbRes.news);
  }

  // (e) Trigger BR-5 buffs reset + neighbour Hậu thuẫn
  nextPilot = onBaseFactionChanged(
    nextPilot,
    sectorId,
    prevFaction,
    newFaction,
    safeDay,
    opts?.baseBuffsCfg as BaseBuffsConfig | null | undefined,
    opts?.nationCfg,
    opts?.nationBuffsCfg
  );

  // EVENT2-C: If captured base was a Mothership host, relocate to nearest own frontline base (-20% pool)
  if (prevFaction === 'allied' || prevFaction === 'hostile') {
    nextPilot = relocateMothershipOnHostCaptured(
      nextPilot,
      sectorId,
      prevFaction,
      safeDay,
      {
        ...(opts?.baseLifeCfg ? { baseLife: opts.baseLifeCfg as never } : {}),
      }
    ).pilot;
  }

  // EVENT3-ALL: Capture/loss nation events (Mừng chiến thắng, Quốc tang, Ủng hộ tiền tuyến)
  const ev3Res = onBaseCapturedOrLostForEvents(
    nextPilot,
    sectorId,
    newFaction,
    prevFaction,
    safeDay,
    {
      ...(opts?.baseLifeCfg ? { baseLife: opts.baseLifeCfg as never } : {}),
      ...(opts?.nationCfg ? { nation: opts.nationCfg as never } : {}),
    }
  );
  nextPilot = ev3Res.pilot;
  if (ev3Res.news.length > 0) {
    emittedNews.push(...ev3Res.news);
  }

  return {
    pilot: nextPilot,
    changed: true,
    news: emittedNews,
    evacuatedCr,
    lootCr,
    newMaxHp: freshMax.maxHp,
    newMaxShield: freshMax.maxShield,
    newLevel,
    newMk,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * 1-based day index within the takeover when super-repair step `k` (1..steps) opens.
 * Formula: 1 + floor((k - 1) * days / steps). Defaults (days=10, steps=3) -> 1, 4, 7.
 */
export function getTakeoverStepOpenDay(
  stepIndex1Based: number,
  days: number,
  steps: number
): number | null {
  const safeSteps = Math.max(0, Math.floor(steps));
  const safeDays = Math.max(0, Math.floor(days));
  const k = Math.floor(stepIndex1Based);
  if (safeSteps <= 0 || safeDays <= 0 || k < 1 || k > safeSteps) {
    return null;
  }
  return 1 + Math.floor(((k - 1) * safeDays) / safeSteps);
}

/**
 * BR-7b ITEM 2: Equal repair percentage (0-100) for every takeover super-repair charge.
 */
export function getTakeoverChargePct(
  cfg?: Partial<BaseCaptureConfig> | BaseCaptureTakeoverConfig | null
): number {
  if (!cfg || typeof cfg !== 'object') {
    return DEFAULT_BASE_CAPTURE_CONFIG.takeover.chargePct;
  }
  if ('chargePct' in cfg) {
    return clampPct(
      (cfg as Partial<BaseCaptureTakeoverConfig>).chargePct,
      DEFAULT_BASE_CAPTURE_CONFIG.takeover.chargePct
    );
  }
  return sanitizeBaseCaptureConfig(cfg).takeover.chargePct;
}

/**
 * BR-7b ITEM 2: Number of charges arrived by 1-based takeover day `dayIndex` (capped 0..steps).
 */
export function getTakeoverChargesArrived(
  dayIndex: number,
  days: number,
  steps: number
): number {
  const safeDays = Math.max(0, Math.floor(days));
  const safeSteps = Math.max(0, Math.floor(steps));
  const d = Math.floor(dayIndex);
  if (safeDays <= 0 || safeSteps <= 0 || d < 1) return 0;
  let arrived = 0;
  for (let k = 1; k <= safeSteps; k++) {
    const openDay = getTakeoverStepOpenDay(k, safeDays, safeSteps);
    if (openDay !== null && openDay <= d) {
      arrived += 1;
    }
  }
  return Math.min(safeSteps, arrived);
}

/**
 * BR-7b ITEM 2: Available banked charges on `dayIndex` = arrived - stepsUsed, clamped 0..steps.
 */
export function getTakeoverChargesAvailable(
  dayIndex: number,
  stepsUsed: number,
  days: number,
  steps: number
): number {
  const safeSteps = Math.max(0, Math.floor(steps));
  if (safeSteps <= 0) return 0;
  const arrived = getTakeoverChargesArrived(dayIndex, days, safeSteps);
  const used = Math.max(0, Math.floor(stepsUsed));
  return Math.max(0, Math.min(safeSteps, arrived - used));
}

/**
 * BR-7b ITEM 5: 1-based takeover day index of the next charge arrival strictly after `dayIndex`, or null.
 */
export function getTakeoverNextChargeDay(
  dayIndex: number,
  days: number,
  steps: number
): number | null {
  const safeDays = Math.max(0, Math.floor(days));
  const safeSteps = Math.max(0, Math.floor(steps));
  const d = Math.floor(dayIndex);
  if (safeDays <= 0 || safeSteps <= 0) return null;
  for (let k = 1; k <= safeSteps; k++) {
    const openDay = getTakeoverStepOpenDay(k, safeDays, safeSteps);
    if (openDay !== null && openDay > d) {
      return openDay;
    }
  }
  return null;
}

export type TakeoverRepairMode = 'player' | 'auto';

export type TakeoverRepairFailReason =
  | 'switch_off'
  | 'no_takeover'
  | 'not_allied'
  | 'expired'
  | 'no_charge'
  | 'already_full';

export interface TakeoverRepairOptions {
  baseCaptureCfg?: Partial<BaseCaptureConfig> | null;
  baseSiegeCfg?: Partial<BaseSiegeConfig> | null;
  baseLifeCfg?: Partial<BaseLifeConfig> | null;
  baseTypesCfg?: Partial<BaseTypesConfig> | null;
  skipWorldNewsAppend?: boolean;
}

export interface TakeoverRepairResult {
  ok: boolean;
  skipped?: boolean;
  reason?: TakeoverRepairFailReason;
  pilot?: PilotAccount;
  news?: WorldNewsEntry[];
  step?: number;
  stepPct?: number;
}

/**
 * BR-7b ITEM 3: Uses 1 banked super-repair charge for a base in takeover.
 * - Requires available > 0 (else `'no_charge'`).
 * - `mode === 'player'`: our (allied) base only, any time while takeover is running.
 * - If both HP and shield are already full: returns `'already_full'`, charge NOT consumed, nothing logged.
 */
export function applyTakeoverRepairStep(
  pilot: PilotAccount,
  sectorId: string,
  day: number,
  mode: TakeoverRepairMode = 'player',
  opts?: TakeoverRepairOptions
): TakeoverRepairResult {
  const cfg = sanitizeBaseCaptureConfig(opts?.baseCaptureCfg);
  if (!cfg.switchOn || !cfg.takeover.switchOn) {
    return { ok: false, reason: 'switch_off' };
  }
  const baseState = pilot.baseStates?.[sectorId];
  const takeover = baseState?.takeover;
  if (!baseState || !takeover) {
    return { ok: false, reason: 'no_takeover' };
  }
  if (mode === 'player' && baseState.faction !== 'allied') {
    return { ok: false, reason: 'not_allied' };
  }

  const safeDay = Math.max(0, Math.floor(day));
  const d = safeDay - takeover.startDay + 1;
  if (d < 1 || cfg.takeover.days <= 0 || d > cfg.takeover.days) {
    return { ok: false, reason: 'expired' };
  }

  const available = getTakeoverChargesAvailable(
    d,
    takeover.stepsUsed,
    cfg.takeover.days,
    cfg.takeover.steps
  );
  if (available <= 0) {
    return { ok: false, reason: 'no_charge' };
  }

  const sector = getMapNodeById(sectorId) ?? getSectorById(sectorId);
  const siege = getBaseSiege(
    baseState,
    sector.baseType,
    opts?.baseSiegeCfg,
    opts?.baseLifeCfg,
    opts?.baseTypesCfg,
    sector.baseTypeVariant
  );

  if (siege.hp >= siege.maxHp && siege.shield >= siege.maxShield) {
    return { ok: false, reason: 'already_full' };
  }

  const chargePct = getTakeoverChargePct(cfg);
  const nextUsed = takeover.stepsUsed + 1;
  const hpGain = Math.round((siege.maxHp * chargePct) / 100);
  const shieldGain = Math.round((siege.maxShield * chargePct) / 100);
  const nextHp = Math.min(siege.maxHp, siege.hp + hpGain);
  const nextShield = Math.min(siege.maxShield, siege.shield + shieldGain);

  const nextBase: BaseRuntimeState = {
    ...baseState,
    siegeHp: nextHp,
    siegeShield: nextShield,
    siegeMaxSnapshot: {
      hp: siege.maxHp,
      shield: siege.maxShield,
    },
    takeover: {
      ...takeover,
      stepsUsed: nextUsed,
    },
  };

  const entry: WorldNewsEntry = {
    day: safeDay,
    kind: 'takeover',
    sectorId,
    params: {
      scope: 'base',
      phase: 'step',
      step: nextUsed,
      totalSteps: cfg.takeover.steps,
      hpPct: Math.round(chargePct),
      shieldPct: Math.round(chargePct),
      stepPct: round2(chargePct),
      mode,
    },
  };

  const lifeCfg = sanitizeBaseLifeConfig(opts?.baseLifeCfg);
  const nextWorldNews = opts?.skipWorldNewsAppend
    ? pilot.worldNews
    : appendWorldNewsCapped(pilot.worldNews, [entry], lifeCfg.newsSize);

  const nextPilot: PilotAccount = {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: nextBase,
    },
    ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
  };

  return {
    ok: true,
    skipped: false,
    pilot: nextPilot,
    news: [entry],
    step: nextUsed,
    stepPct: round2(chargePct),
  };
}

export interface TakeoverDailyTickResult {
  pilot: PilotAccount;
  news: WorldNewsEntry[];
  changed: boolean;
}

/**
 * BR-7b ITEM 4: Daily takeover tick called at the START of `runLifeUpdate` BEFORE clashes.
 * Order for each base with active `takeover`:
 * 1. End if HP and shield are both full at day start (one 'nation' summary log with `unusedCharges`).
 * 2. End on timeout (`d > days`) (one 'nation' summary log with `unusedCharges`).
 * 3. Passive daily regen (+regenPctPerDay% of max HP and max shield, clamped).
 * 4. Auto-use banked charges for EVERY base (both allied and hostile): while available > 0,
 *    autoUsePct > 0, avg(HP%, shield%) < autoUsePct, and not both full -> consume 1 charge (mode 'auto').
 */
export function tickTakeoversForDay(
  pilot: PilotAccount,
  day: number,
  opts?: TakeoverRepairOptions
): TakeoverDailyTickResult {
  const cfg = sanitizeBaseCaptureConfig(opts?.baseCaptureCfg);
  if (!cfg.switchOn || !cfg.takeover.switchOn) {
    return { pilot, news: [], changed: false };
  }

  const safeDay = Math.max(0, Math.floor(day));
  const baseStates = pilot.baseStates ?? {};
  const nextBaseStates: Record<string, BaseRuntimeState> = { ...baseStates };
  const emittedNews: WorldNewsEntry[] = [];
  let changed = false;

  const { days, regenPctPerDay, steps, chargePct, autoUsePct } = cfg.takeover;

  for (const [sectorId, rawBase] of Object.entries(baseStates)) {
    const takeover = rawBase?.takeover;
    if (!rawBase || !takeover) continue;
    if (
      takeover.lastTickDay !== undefined &&
      safeDay <= takeover.lastTickDay
    ) {
      continue;
    }

    const d = safeDay - takeover.startDay + 1;
    if (d < 1) continue;

    const sector = getMapNodeById(sectorId) ?? getSectorById(sectorId);
    const siege = getBaseSiege(
      rawBase,
      sector.baseType,
      opts?.baseSiegeCfg,
      opts?.baseLifeCfg,
      opts?.baseTypesCfg,
      sector.baseTypeVariant
    );

    let curHp = siege.hp;
    let curShield = siege.shield;
    const maxHp = siege.maxHp;
    const maxShield = siege.maxShield;
    let stepsUsed = takeover.stepsUsed;

    // 1. End if HP and shield are both full at day start (one summary log).
    if (curHp >= maxHp && curShield >= maxShield) {
      const unusedCharges = getTakeoverChargesAvailable(
        Math.min(d, days),
        stepsUsed,
        days,
        steps
      );
      const { takeover: _clearedTakeover, ...restBase } = rawBase;
      nextBaseStates[sectorId] = {
        ...restBase,
        siegeHp: maxHp,
        siegeShield: maxShield,
        siegeMaxSnapshot: { hp: maxHp, shield: maxShield },
      };
      emittedNews.push({
        day: safeDay,
        kind: 'takeover',
        sectorId,
        params: {
          scope: 'nation',
          phase: 'done_early',
          elapsedDays: Math.max(1, d - 1),
          hpPct: 100,
          shieldPct: 100,
          unusedCharges,
        },
      });
      changed = true;
      continue;
    }

    // 2. End on timeout (d > days) (one summary log).
    if (days <= 0 || d > days) {
      const unusedCharges = getTakeoverChargesAvailable(
        days,
        stepsUsed,
        days,
        steps
      );
      const { takeover: _clearedTakeover, ...restBase } = rawBase;
      const hpPct = maxHp > 0 ? Math.round((curHp / maxHp) * 100) : 100;
      const shieldPct =
        maxShield > 0 ? Math.round((curShield / maxShield) * 100) : 100;
      nextBaseStates[sectorId] = {
        ...restBase,
        siegeHp: curHp,
        siegeShield: curShield,
        siegeMaxSnapshot: { hp: maxHp, shield: maxShield },
      };
      emittedNews.push({
        day: safeDay,
        kind: 'takeover',
        sectorId,
        params: {
          scope: 'nation',
          phase: 'done_timeout',
          maxDays: days,
          hpPct,
          shieldPct,
          unusedCharges,
        },
      });
      changed = true;
      continue;
    }

    // 3. Passive daily regen (+regenPctPerDay% of max HP and max shield, clamped).
    const hpRegen = Math.round((maxHp * regenPctPerDay) / 100);
    const shieldRegen = Math.round((maxShield * regenPctPerDay) / 100);
    curHp = Math.min(maxHp, curHp + hpRegen);
    curShield = Math.min(maxShield, curShield + shieldRegen);

    // 4. Local base command auto-uses banked charges (both allied and hostile) when avg(HP%, shield%) < autoUsePct.
    if (autoUsePct > 0) {
      const getAvgPct = (): number => {
        const hpRatioPct = maxHp > 0 ? (curHp / maxHp) * 100 : 100;
        const shieldRatioPct =
          maxShield > 0 ? (curShield / maxShield) * 100 : 100;
        return (hpRatioPct + shieldRatioPct) / 2;
      };
      while (
        getTakeoverChargesAvailable(d, stepsUsed, days, steps) > 0 &&
        !(curHp >= maxHp && curShield >= maxShield) &&
        getAvgPct() < autoUsePct
      ) {
        stepsUsed += 1;
        curHp = Math.min(maxHp, curHp + Math.round((maxHp * chargePct) / 100));
        curShield = Math.min(
          maxShield,
          curShield + Math.round((maxShield * chargePct) / 100)
        );
        emittedNews.push({
          day: safeDay,
          kind: 'takeover',
          sectorId,
          params: {
            scope: 'base',
            phase: 'step',
            step: stepsUsed,
            totalSteps: steps,
            hpPct: Math.round(chargePct),
            shieldPct: Math.round(chargePct),
            stepPct: round2(chargePct),
            mode: 'auto',
          },
        });
      }
    }

    nextBaseStates[sectorId] = {
      ...rawBase,
      siegeHp: curHp,
      siegeShield: curShield,
      siegeMaxSnapshot: { hp: maxHp, shield: maxShield },
      takeover: {
        ...takeover,
        stepsUsed,
        lastTickDay: safeDay,
      },
    };
    changed = true;
  }

  if (!changed) {
    return { pilot, news: [], changed: false };
  }

  const lifeCfg = sanitizeBaseLifeConfig(opts?.baseLifeCfg);
  const nextWorldNews = opts?.skipWorldNewsAppend
    ? pilot.worldNews
    : appendWorldNewsCapped(pilot.worldNews, emittedNews, lifeCfg.newsSize);

  return {
    pilot: {
      ...pilot,
      baseStates: nextBaseStates,
      ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
    },
    news: emittedNews,
    changed: true,
  };
}

export interface TakeoverBattleBonus {
  defPct: number;
  evaPct: number;
  dayIndex: number;
  daysLeft: number;
  maxDays: number;
}

/**
 * BR-7 ITEM 4: Fading DEF/EVA bonus for the base holder during takeover.
 * Formula: defPct * (days - d) / days, evaPct * (days - d) / days (day 1 of 10: +13.5% / +8.1%, day 10: 0 / 0).
 */
export function getTakeoverBattleBonus(
  pilot: PilotAccount,
  sectorId: string,
  baseCaptureCfg?: Partial<BaseCaptureConfig> | null,
  dayOverride?: number
): TakeoverBattleBonus | null {
  const cfg = sanitizeBaseCaptureConfig(baseCaptureCfg);
  if (!cfg.switchOn || !cfg.takeover.switchOn || cfg.takeover.days <= 0) {
    return null;
  }
  const baseState = pilot.baseStates?.[sectorId];
  const takeover = baseState?.takeover;
  if (!baseState || !takeover) return null;

  const day = Math.max(
    0,
    Math.floor(dayOverride ?? pilot.worldClock?.worldDay ?? takeover.startDay)
  );
  const d = Math.max(1, day - takeover.startDay + 1);
  const maxDays = cfg.takeover.days;
  if (d > maxDays) return null;

  const ratio = Math.max(0, (maxDays - d) / maxDays);
  const defPct = round2(cfg.takeover.defPct * ratio);
  const evaPct = round2(cfg.takeover.evaPct * ratio);
  const daysLeft = Math.max(0, maxDays - d + 1);

  return {
    defPct,
    evaPct,
    dayIndex: d,
    daysLeft,
    maxDays,
  };
}

function formatTakeoverPctNumber(val: number, lang: 'vi' | 'en'): string {
  const fixed = Number.isInteger(val) ? String(val) : String(Number(val.toFixed(1)));
  return lang === 'vi' ? fixed.replace('.', ',') : fixed;
}

export function formatTakeoverEffectText(
  defPct: number,
  evaPct: number,
  lang: 'vi' | 'en' = 'vi'
): string {
  const parts: string[] = [];
  if (defPct > 0) {
    parts.push(`DEF +${formatTakeoverPctNumber(defPct, lang)}%`);
  }
  if (evaPct > 0) {
    parts.push(`EVA +${formatTakeoverPctNumber(evaPct, lang)}%`);
  }
  return parts.join(' · ');
}

export interface TakeoverView {
  active: boolean;
  dayIndex: number;
  daysLeft: number;
  stepsUsed: number;
  steps: number;
  chargesAvailable: number;
  chargesMax: number;
  chargePct: number;
  nextChargeDay: number | null;
  autoUsePct: number;
  canPressNow: boolean;
  defPct: number;
  evaPct: number;
}

/**
 * BR-7b ITEM 5: Read helper for BR-8 UI showing takeover status, banked charges, and current fading DEF/EVA.
 */
export function getTakeoverView(
  pilot: PilotAccount,
  sectorId: string,
  baseCaptureCfg?: Partial<BaseCaptureConfig> | null,
  dayOverride?: number,
  baseSiegeCfg?: Partial<BaseSiegeConfig> | null,
  baseLifeCfg?: Partial<BaseLifeConfig> | null,
  baseTypesCfg?: Partial<BaseTypesConfig> | null
): TakeoverView {
  const cfg = sanitizeBaseCaptureConfig(baseCaptureCfg);
  const { days, steps, chargePct, autoUsePct } = cfg.takeover;
  const inactive: TakeoverView = {
    active: false,
    dayIndex: 0,
    daysLeft: 0,
    stepsUsed: 0,
    steps,
    chargesAvailable: 0,
    chargesMax: steps,
    chargePct: round2(chargePct),
    nextChargeDay: null,
    autoUsePct: round2(autoUsePct),
    canPressNow: false,
    defPct: 0,
    evaPct: 0,
  };

  if (!cfg.switchOn || !cfg.takeover.switchOn || days <= 0) {
    return inactive;
  }
  const baseState = pilot.baseStates?.[sectorId];
  const takeover = baseState?.takeover;
  if (!baseState || !takeover) return inactive;

  const day = Math.max(
    0,
    Math.floor(dayOverride ?? pilot.worldClock?.worldDay ?? takeover.startDay)
  );
  const dayIndex = Math.max(1, day - takeover.startDay + 1);
  if (dayIndex > days) return inactive;

  const bonus = getTakeoverBattleBonus(pilot, sectorId, cfg, day);
  const daysLeft = Math.max(0, days - dayIndex + 1);
  const stepsUsed = Math.max(0, Math.min(steps, takeover.stepsUsed));
  const chargesAvailable = getTakeoverChargesAvailable(
    dayIndex,
    stepsUsed,
    days,
    steps
  );
  const nextChargeDay = getTakeoverNextChargeDay(dayIndex, days, steps);

  const sector = getMapNodeById(sectorId) ?? getSectorById(sectorId);
  const siege = getBaseSiege(
    baseState,
    sector.baseType,
    baseSiegeCfg,
    baseLifeCfg,
    baseTypesCfg,
    sector.baseTypeVariant
  );
  const isBothFull = siege.hp >= siege.maxHp && siege.shield >= siege.maxShield;
  const canPressNow =
    baseState.faction === 'allied' && chargesAvailable > 0 && !isBothFull;

  return {
    active: true,
    dayIndex,
    daysLeft,
    stepsUsed,
    steps,
    chargesAvailable,
    chargesMax: steps,
    chargePct: round2(chargePct),
    nextChargeDay,
    autoUsePct: round2(autoUsePct),
    canPressNow,
    defPct: bonus?.defPct ?? 0,
    evaPct: bonus?.evaPct ?? 0,
  };
}
