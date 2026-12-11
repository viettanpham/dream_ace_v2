import { getMapNodeById, getSectorById } from '../data/maps';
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
  NationConfig,
  PilotAccount,
  WorldNewsEntry,
} from '../types/game';
import { onBaseFactionChanged } from './baseBuffs';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getBaseSiege, sanitizeBaseSiegeConfig } from './baseSiege';
import { getBaseLevel, getBaseMk } from './baseTypes';
import { initEnemyFactionState } from './enemyFaction';
import { sanitizeNationConfig } from './nationConfig';
import { appendNationLedger } from './nationInbox';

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
    firstStepPct: 20,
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

export function sanitizeBaseCaptureConfig(
  raw: unknown
): BaseCaptureConfig {
  const def = DEFAULT_BASE_CAPTURE_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneBaseCaptureConfig(def);
  }
  const src = raw as Partial<BaseCaptureConfig>;
  const rawLost =
    src.lost && typeof src.lost === 'object'
      ? (src.lost as Partial<BaseCaptureLostConfig>)
      : {};
  const rawTakeover =
    src.takeover && typeof src.takeover === 'object'
      ? (src.takeover as Partial<BaseCaptureTakeoverConfig>)
      : {};

  return {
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
      firstStepPct: clampPct(
        rawTakeover.firstStepPct,
        def.takeover.firstStepPct
      ),
      defPct: clampNonNegNum(rawTakeover.defPct, def.takeover.defPct),
      evaPct: clampNonNegNum(rawTakeover.evaPct, def.takeover.evaPct),
    },
  };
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

export type BaseOwnerChangeCause = 'assault' | 'raid_strike' | 'npc_raid';

export interface BaseOwnerChangeOptions {
  baseCaptureCfg?: Partial<BaseCaptureConfig> | null;
  baseSiegeCfg?: Partial<BaseSiegeConfig> | null;
  baseLifeCfg?: Partial<BaseLifeConfig> | null;
  baseTypesCfg?: Partial<BaseTypesConfig> | null;
  baseBuffsCfg?: Partial<BaseBuffsConfig> | null;
  nationCfg?: Partial<NationConfig> | null;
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
        evacuatedCr,
        fundWpPct: cfg.lost.fundWpPct,
        wpLostAll: cfg.lost.fundWpPct >= 100,
        popPct: cfg.lost.popPct,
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

  // (d) Trigger BR-5 buffs reset + neighbour Hậu thuẫn
  nextPilot = onBaseFactionChanged(
    nextPilot,
    sectorId,
    prevFaction,
    newFaction,
    safeDay,
    opts?.baseBuffsCfg as BaseBuffsConfig | null | undefined
  );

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
 * Super-repair percentage for step `k` (1..steps) of max HP AND of max shield.
 * Formula: firstStepPct * (steps - k + 1) / steps. Defaults (20, 3) -> 20, 13.33..., 6.66...
 */
export function getTakeoverStepPct(
  stepIndex1Based: number,
  firstStepPct: number,
  steps: number
): number {
  const safeSteps = Math.max(0, Math.floor(steps));
  const k = Math.floor(stepIndex1Based);
  if (safeSteps <= 0 || k < 1 || k > safeSteps) return 0;
  return (Math.max(0, firstStepPct) * (safeSteps - k + 1)) / safeSteps;
}

export type TakeoverRepairMode = 'player' | 'auto';

export type TakeoverRepairFailReason =
  | 'switch_off'
  | 'no_takeover'
  | 'not_allied'
  | 'expired'
  | 'no_steps_left'
  | 'not_open_yet';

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
 * BR-7 ITEM 3: Applies the next super-repair step (stepsUsed + 1) for a base in takeover.
 * - `mode === 'player'`: requires allied base and step open today (`d >= openDay`).
 * - If both HP and shield are already at max: skipped silently (counts as used, no log).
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

  const nextStep = takeover.stepsUsed + 1;
  if (nextStep > cfg.takeover.steps) {
    return { ok: false, reason: 'no_steps_left' };
  }

  const openDay = getTakeoverStepOpenDay(
    nextStep,
    cfg.takeover.days,
    cfg.takeover.steps
  );
  if (openDay === null || d < openDay) {
    return { ok: false, reason: 'not_open_yet' };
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
  const stepPct = getTakeoverStepPct(
    nextStep,
    cfg.takeover.firstStepPct,
    cfg.takeover.steps
  );

  // If both HP and shield are already full, skip silently (counts as used, no log).
  if (siege.hp >= siege.maxHp && siege.shield >= siege.maxShield) {
    const nextBase: BaseRuntimeState = {
      ...baseState,
      takeover: {
        ...takeover,
        stepsUsed: nextStep,
      },
    };
    const nextPilot: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [sectorId]: nextBase,
      },
    };
    return {
      ok: true,
      skipped: true,
      pilot: nextPilot,
      news: [],
      step: nextStep,
      stepPct: round2(stepPct),
    };
  }

  const hpGain = Math.round((siege.maxHp * stepPct) / 100);
  const shieldGain = Math.round((siege.maxShield * stepPct) / 100);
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
      stepsUsed: nextStep,
    },
  };

  const entry: WorldNewsEntry = {
    day: safeDay,
    kind: 'takeover',
    sectorId,
    params: {
      scope: 'base',
      phase: 'step',
      step: nextStep,
      totalSteps: cfg.takeover.steps,
      hpPct: Math.round(stepPct),
      shieldPct: Math.round(stepPct),
      stepPct: round2(stepPct),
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
    step: nextStep,
    stepPct: round2(stepPct),
  };
}

export interface TakeoverDailyTickResult {
  pilot: PilotAccount;
  news: WorldNewsEntry[];
  changed: boolean;
}

/**
 * BR-7 ITEM 3: Daily takeover tick called at the START of `runLifeUpdate` BEFORE clashes.
 * For each base with active `takeover`:
 * 1. Settles any unpressed step whose opening day ended (`openDay < d`) automatically (log "tự động").
 * 2. First check at start of day `d`: if HP and shield are both at max -> end now (one summary log).
 * 3. If `d > days` -> end now (one timeout summary log).
 * 4. Else apply passive daily regen (+regenPctPerDay% of max HP and max shield, clamped).
 *    For non-allied bases, auto-press any step opening today (`openDay <= d`).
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

  const { days, regenPctPerDay, steps, firstStepPct } = cfg.takeover;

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

    // 1. Auto-apply any unpressed step whose opening day has ended (openDay < d).
    while (stepsUsed < steps) {
      const k = stepsUsed + 1;
      const openDay = getTakeoverStepOpenDay(k, days, steps);
      if (openDay === null || openDay >= d) break;
      const stepPct = getTakeoverStepPct(k, firstStepPct, steps);
      stepsUsed = k;
      if (curHp >= maxHp && curShield >= maxShield) {
        // Skipped silently (counts as used, no log).
        continue;
      }
      curHp = Math.min(maxHp, curHp + Math.round((maxHp * stepPct) / 100));
      curShield = Math.min(
        maxShield,
        curShield + Math.round((maxShield * stepPct) / 100)
      );
      const stepDay = Math.max(0, takeover.startDay + openDay - 1);
      emittedNews.push({
        day: stepDay,
        kind: 'takeover',
        sectorId,
        params: {
          scope: 'base',
          phase: 'step',
          step: k,
          totalSteps: steps,
          hpPct: Math.round(stepPct),
          shieldPct: Math.round(stepPct),
          stepPct: round2(stepPct),
          mode: 'auto',
        },
      });
    }

    // 2. First check: HP and shield both at max -> end takeover now with ONE summary log.
    if (curHp >= maxHp && curShield >= maxShield) {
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
        },
      });
      changed = true;
      continue;
    }

    // 3. End when d > days (timeout summary log).
    if (days <= 0 || d > days) {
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
        },
      });
      changed = true;
      continue;
    }

    // 4. Passive daily regen (+regenPctPerDay% of max HP and max shield, clamped).
    const hpRegen = Math.round((maxHp * regenPctPerDay) / 100);
    const shieldRegen = Math.round((maxShield * regenPctPerDay) / 100);
    curHp = Math.min(maxHp, curHp + hpRegen);
    curShield = Math.min(maxShield, curShield + shieldRegen);

    // 5. Enemy (non-allied) side auto-presses any step open today (openDay <= d).
    if (rawBase.faction !== 'allied') {
      while (stepsUsed < steps) {
        const k = stepsUsed + 1;
        const openDay = getTakeoverStepOpenDay(k, days, steps);
        if (openDay === null || openDay > d) break;
        const stepPct = getTakeoverStepPct(k, firstStepPct, steps);
        stepsUsed = k;
        if (curHp >= maxHp && curShield >= maxShield) {
          continue;
        }
        curHp = Math.min(maxHp, curHp + Math.round((maxHp * stepPct) / 100));
        curShield = Math.min(
          maxShield,
          curShield + Math.round((maxShield * stepPct) / 100)
        );
        emittedNews.push({
          day: safeDay,
          kind: 'takeover',
          sectorId,
          params: {
            scope: 'base',
            phase: 'step',
            step: k,
            totalSteps: steps,
            hpPct: Math.round(stepPct),
            shieldPct: Math.round(stepPct),
            stepPct: round2(stepPct),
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
  nextStepDay: number | null;
  canPressNow: boolean;
  nextStepPct: number;
  defPct: number;
  evaPct: number;
}

/**
 * BR-7 ITEM 5: Read helper for BR-8 UI showing takeover status, step schedule, and current fading DEF/EVA.
 */
export function getTakeoverView(
  pilot: PilotAccount,
  sectorId: string,
  baseCaptureCfg?: Partial<BaseCaptureConfig> | null,
  dayOverride?: number
): TakeoverView {
  const cfg = sanitizeBaseCaptureConfig(baseCaptureCfg);
  const { days, steps, firstStepPct } = cfg.takeover;
  const inactive: TakeoverView = {
    active: false,
    dayIndex: 0,
    daysLeft: 0,
    stepsUsed: 0,
    steps,
    nextStepDay: null,
    canPressNow: false,
    nextStepPct: 0,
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
  const nextStep = stepsUsed + 1 <= steps ? stepsUsed + 1 : null;
  const nextStepDay =
    nextStep !== null ? getTakeoverStepOpenDay(nextStep, days, steps) : null;
  const nextStepPct =
    nextStep !== null
      ? round2(getTakeoverStepPct(nextStep, firstStepPct, steps))
      : 0;
  const canPressNow =
    baseState.faction === 'allied' &&
    nextStep !== null &&
    nextStepDay !== null &&
    dayIndex >= nextStepDay;

  return {
    active: true,
    dayIndex,
    daysLeft,
    stepsUsed,
    steps,
    nextStepDay,
    canPressNow,
    nextStepPct,
    defPct: bonus?.defPct ?? 0,
    evaPct: bonus?.evaPct ?? 0,
  };
}
