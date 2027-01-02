/**
 * P2-6a — Refugee Camp (Trại tạm cư), Marginal Feeding Cost, Social Fund (Quỹ xã hội hóa),
 * Government Auto-Upgrade & Monthly Relief Requests.
 *
 * Pure engine module (no UI, handles 100.000.000+ pop per base via plain arithmetic + carry).
 * Both factions ('allied' and 'hostile') run the exact same rules; neutral bases only hold people.
 * When baseLife.camp.enabled is false, all camp rules are no-ops and P2-5 behavior is unchanged.
 */

import {
  DEFAULT_BASE_BUILDINGS,
  getBuildingLevelEffectRows,
} from '../data/baseBuildings';
import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  BaseLifeBuildingDef,
  BaseLifeCampConfig,
  BaseLifeConfig,
  BaseLifeState,
  BaseRefugeeCampState,
  BaseRuntimeState,
  BaseType,
  NationBuffsConfig,
  NationConfig,
  PilotAccount,
  SectorDefinition,
  WorldNewsEntry,
  WorldTimeConfig,
} from '../types/game';
import { startBaseBuild } from './baseBuildingsEngine';
import { estimateBaseMonthlyUpkeep } from './baseJobs';
import {
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeCampConfig,
  sanitizeBaseLifeConfig,
  sanitizeBaseLifeMoodConfig,
  sanitizeCapitalScaleConfig,
} from './baseLifeConfig';
import { computeBaseMonthlyCrShare } from './baseEconomy';
import { getBaseEffectivePopCap, isCapitalScaled } from './capitalScale';
import { getSectorFaction, neighbours } from './frontline';
import { sanitizeNationConfig } from './nationConfig';
import { createInboxItem } from './nationInbox';

export const TRAI_TAM_CU_ID = 'trai_tam_cu';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * P2-6a ITEM 1 / EVENT3-ALL hook: External event multiplier for social fund donations (1 + sum(donationPct)/100).
 */
export function getDonationEventMult(
  pilot?: Pick<PilotAccount, 'baseStates'> | null,
  sectorId?: string
): number {
  if (!pilot || !sectorId) return 1;
  const rows = pilot.baseStates?.[sectorId]?.life?.effectRows;
  if (!Array.isArray(rows) || rows.length === 0) return 1;
  let sum = 0;
  for (const r of rows) {
    if (r.key === 'donationPct' && Number.isFinite(r.value)) {
      sum += r.value;
    }
  }
  return Math.max(0, 1 + sum / 100);
}

export function getCampBuildingDef(
  rawCfg?: Partial<BaseLifeConfig> | null
): BaseLifeBuildingDef | undefined {
  const catalog = rawCfg?.buildings?.catalog;
  if (Array.isArray(catalog) && catalog.length > 0) {
    const found = catalog.find((b) => b.id === TRAI_TAM_CU_ID);
    if (found) return found;
  }
  return DEFAULT_BASE_BUILDINGS.find((b) => b.id === TRAI_TAM_CU_ID);
}

export function getCampBuildingLevel(
  life: Pick<BaseLifeState, 'buildings'> | null | undefined
): number {
  if (!life || !Array.isArray(life.buildings)) return 0;
  const row = life.buildings.find((b) => b.id === TRAI_TAM_CU_ID);
  if (!row || !Number.isFinite(row.level)) return 0;
  return Math.max(0, Math.floor(row.level));
}

export function isCampUpgrading(
  life: Pick<BaseLifeState, 'buildings'> | null | undefined
): boolean {
  if (!life || !Array.isArray(life.buildings)) return false;
  const row = life.buildings.find((b) => b.id === TRAI_TAM_CU_ID);
  return Boolean(row && row.doneDay !== null);
}

/**
 * Capacity % for a given trai_tam_cu level (L1 = 30%, +10/level, +7.5/bậc, L15 = 200%).
 */
export function getCampCapacityPctForLevel(
  level: number,
  rawCfg?: Partial<BaseLifeConfig> | null
): number {
  const safeLv = Math.max(0, Math.floor(Number.isFinite(level) ? level : 0));
  if (safeLv <= 0) return 0;
  const def = getCampBuildingDef(rawCfg);
  if (!def) return 0;
  const rows = getBuildingLevelEffectRows(def, safeLv);
  const capRow = rows.find((r) => r.key === 'campCapacityPct');
  return capRow && Number.isFinite(capRow.value) ? Math.max(0, capRow.value) : 0;
}

/**
 * Current camp capacity in people = round(maxPop * campCapacityPct / 100).
 * Pass `levelOverride` (e.g. 1) to evaluate capacity before auto-deploying Lv1.
 */
export function getBaseCampCapacity(
  life: Pick<BaseLifeState, 'buildings'> | null | undefined,
  maxPop: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  levelOverride?: number
): number {
  const safeMax = Math.max(0, Number.isFinite(maxPop) ? maxPop : 0);
  if (safeMax <= 0) return 0;
  const lv =
    typeof levelOverride === 'number' && Number.isFinite(levelOverride)
      ? Math.max(0, Math.floor(levelOverride))
      : getCampBuildingLevel(life);
  if (lv <= 0) return 0;
  const pct = getCampCapacityPctForLevel(lv, rawCfg);
  return Math.max(0, Math.round(safeMax * (pct / 100)));
}

/**
 * Total residents at a base including active camp residents (counts in faction totals, not pop/cap).
 */
export function getBaseTotalPopWithCamp(
  life: Pick<BaseLifeState, 'pop' | 'camp'> | null | undefined
): number {
  if (!life) return 0;
  const basePop =
    typeof life.pop === 'number' && Number.isFinite(life.pop)
      ? Math.max(0, Math.floor(life.pop))
      : 0;
  const campPop =
    typeof life.camp?.pop === 'number' && Number.isFinite(life.camp.pop)
      ? Math.max(0, Math.floor(life.camp.pop))
      : 0;
  return basePop + campPop;
}

export interface CampOccupancyInfo {
  occupancyPct: number;
  occupancy10: number;
}

export function getCampOccupancy(
  campPop: number,
  capacity: number
): CampOccupancyInfo {
  const safePop = Math.max(0, Number.isFinite(campPop) ? campPop : 0);
  const safeCap = Math.max(0, Number.isFinite(capacity) ? capacity : 0);
  if (safePop <= 0) return { occupancyPct: 0, occupancy10: 0 };
  if (safeCap <= 0) return { occupancyPct: 100, occupancy10: 10 };
  const ratio = safePop / safeCap;
  return {
    occupancyPct: ratio * 100,
    occupancy10: clamp(Math.floor(ratio * 10), 0, 10),
  };
}

export interface CampEffectsView {
  enabled: boolean;
  active: boolean;
  campPop: number;
  capacity: number;
  occupancyPct: number;
  occupancy10: number;
  /** Signed happiness target delta (e.g. -5 at 50% occupancy). */
  happinessTerm: number;
  /** Supply decay multiplier (e.g. 1.25 at 50% occupancy). */
  supplyDecayMult: number;
  /** Camp death rate multiplier (e.g. 1.05 at 50% occupancy). */
  deathRateMult: number;
}

export function getCampEffectsForBase(
  life: Pick<BaseLifeState, 'buildings' | 'camp'> | null | undefined,
  maxPop: number,
  rawCfg?: Partial<BaseLifeConfig> | null
): CampEffectsView {
  const campCfg = sanitizeBaseLifeCampConfig(rawCfg?.camp);
  const campPop =
    typeof life?.camp?.pop === 'number' && Number.isFinite(life.camp.pop)
      ? Math.max(0, Math.floor(life.camp.pop))
      : 0;
  if (!campCfg.enabled || campPop <= 0) {
    return {
      enabled: campCfg.enabled,
      active: false,
      campPop,
      capacity: getBaseCampCapacity(life, maxPop, rawCfg),
      occupancyPct: 0,
      occupancy10: 0,
      happinessTerm: 0,
      supplyDecayMult: 1,
      deathRateMult: 1,
    };
  }
  const capacity = getBaseCampCapacity(life, maxPop, rawCfg);
  const { occupancyPct, occupancy10 } = getCampOccupancy(campPop, capacity);
  return {
    enabled: true,
    active: true,
    campPop,
    capacity,
    occupancyPct,
    occupancy10,
    happinessTerm: occupancy10 * campCfg.happinessPer10Pct,
    supplyDecayMult: Math.max(
      0,
      1 + (occupancy10 * campCfg.supplyDecayPer10Pct) / 100
    ),
    deathRateMult: Math.max(
      0,
      1 + (occupancy10 * campCfg.deathRatePer10Pct) / 100
    ),
  };
}

export interface CampFeedCostResult {
  dailyCost: number;
  exactCost: number;
  socialShare: number;
  baseShare: number;
  campSharePct: number;
  occupancyPct: number;
  occupancy10: number;
}

/**
 * Most CR a base spends per day on its camp. A capital can shelter billions of people, far more
 * than its income feeds, so its camp gets a share of that income. Other bases have no limit.
 */
export function getCampDailyBudget(
  sectorId: string,
  life: BaseLifeState,
  cfg: BaseLifeConfig
): number {
  const node = getMapNodeById(sectorId);
  if (!node || !isCapitalScaled(life, node.baseType, cfg)) return Infinity;
  const { campIncomePct } = sanitizeCapitalScaleConfig(cfg.capitalScale);
  const monthlyIncome = computeBaseMonthlyCrShare(
    node,
    {
      faction: 'allied',
      status: 'operational',
      repairMonthsRemaining: 0,
      underAttack: false,
      attackCountdownMonths: 0,
      attackFromSectorId: null,
      life,
    },
    cfg
  );
  return Math.floor((monthlyIncome * campIncomePct) / 100 / 30);
}

/**
 * P2-6a ITEM 1 & 2: MARGINAL tiered daily feeding cost + social/base fund split.
 * Example: capacity 100,000, campPop 60,000 -> 100 + 100 + 66.6667 + 20 = 286.6667 -> ceil = 287 CR/day
 * (at 70% share: 201 social + 86 base).
 */
export function getCampFeedCost(
  campPop: number,
  capacity: number,
  rawCampCfg?: Partial<BaseLifeCampConfig> | null,
  campSharePctOverride?: number,
  dailyBudget = Infinity
): CampFeedCostResult {
  const campCfg = sanitizeBaseLifeCampConfig(rawCampCfg);
  const safePop = Math.max(0, Number.isFinite(campPop) ? campPop : 0);
  const safeCap = Math.max(0, Number.isFinite(capacity) ? capacity : 0);
  const sharePct = clamp(
    typeof campSharePctOverride === 'number' &&
      Number.isFinite(campSharePctOverride)
      ? campSharePctOverride
      : campCfg.socialFund.campShareDefaultPct,
    0,
    100
  );
  const { occupancyPct, occupancy10 } = getCampOccupancy(safePop, safeCap);
  if (safePop <= 0) {
    return {
      dailyCost: 0,
      exactCost: 0,
      socialShare: 0,
      baseShare: 0,
      campSharePct: sharePct,
      occupancyPct: 0,
      occupancy10: 0,
    };
  }

  const tiers = campCfg.feedTiers;
  let remaining = safePop;
  let prevPct = 0;
  let exactCost = 0;

  if (safeCap > 0) {
    for (const tier of tiers) {
      if (remaining <= 0) break;
      const bandPct = Math.max(0, tier.upToPct - prevPct);
      prevPct = Math.max(prevPct, tier.upToPct);
      if (bandPct <= 0) continue;
      const bandPeople = safeCap * (bandPct / 100);
      const inBand = Math.min(remaining, bandPeople);
      exactCost += inBand / Math.max(1, tier.peoplePerCr);
      remaining -= inBand;
    }
  }
  if (remaining > 0) {
    const lastRate =
      tiers.length > 0 ? Math.max(1, tiers[tiers.length - 1].peoplePerCr) : 1000;
    exactCost += remaining / lastRate;
  }

  exactCost = Math.min(exactCost, dailyBudget);
  const dailyCost = exactCost <= 0 ? 0 : Math.ceil(exactCost - 1e-9);
  const socialShare = campCfg.socialFund.enabled
    ? Math.min(dailyCost, Math.max(0, Math.round(dailyCost * (sharePct / 100))))
    : 0;
  const baseShare = Math.max(0, dailyCost - socialShare);

  return {
    dailyCost,
    exactCost,
    socialShare,
    baseShare,
    campSharePct: sharePct,
    occupancyPct,
    occupancy10,
  };
}

/**
 * P2-6a ITEM 1: Yearly donation pool per base = pop/1000 * 30 * (0.5 + happiness/100).
 */
export function computeYearlySocialPool(
  pop: number,
  happiness: number
): number {
  const safePop = Math.max(0, Number.isFinite(pop) ? pop : 0);
  const safeH = clamp(Number.isFinite(happiness) ? happiness : 50, 0, 100);
  return Math.max(0, Math.round((safePop / 1000) * 30 * (0.5 + safeH / 100)));
}

export interface SocialFundInflowResult {
  mood: number;
  residentInflow: number;
  bizInflow: number;
  totalInflow: number;
  nextPool: number;
}

/**
 * P2-6a ITEM 1: Monthly social fund inflow from residents (drawn from remaining yearly pool)
 * + businesses (from monthly tax income, not drawn from pool).
 */
export function computeSocialFundMonthlyInflow(params: {
  remainingPool: number;
  happiness: number;
  loyaltyPct: number;
  taxIncome: number;
  isFrontline: boolean;
  rawCampCfg?: Partial<BaseLifeCampConfig> | null;
  eventMult?: number;
}): SocialFundInflowResult {
  const campCfg = sanitizeBaseLifeCampConfig(params.rawCampCfg);
  const sf = campCfg.socialFund;
  const safePool = Math.max(
    0,
    Number.isFinite(params.remainingPool) ? params.remainingPool : 0
  );
  if (!campCfg.enabled || !sf.enabled) {
    return {
      mood: 0,
      residentInflow: 0,
      bizInflow: 0,
      totalInflow: 0,
      nextPool: safePool,
    };
  }

  const safeH = clamp(
    Number.isFinite(params.happiness) ? params.happiness : 50,
    0,
    100
  );
  const safeL = clamp(
    Number.isFinite(params.loyaltyPct) ? params.loyaltyPct : 50,
    0,
    100
  );
  const safeTax = Math.max(
    0,
    Number.isFinite(params.taxIncome) ? params.taxIncome : 0
  );
  const eventMult =
    typeof params.eventMult === 'number' && Number.isFinite(params.eventMult)
      ? Math.max(0, params.eventMult)
      : getDonationEventMult();

  const mood = (safeH / 50) * (0.5 + safeL / 100);
  const frontlineMult = params.isFrontline && safeL >= 40 ? 2 : 1;
  const happyMult = safeH >= 70 ? 1.3 : 1;

  const rawResident =
    safePool *
    (sf.monthlyPoolPct / 100) *
    mood *
    frontlineMult *
    happyMult *
    eventMult;
  const residentInflow = Math.min(
    safePool,
    Math.max(0, Math.round(rawResident))
  );
  const nextPool = Math.max(0, Math.round(safePool - residentInflow));
  const bizInflow = Math.max(
    0,
    Math.round(safeTax * (sf.bizDonationPct / 100) * mood)
  );

  return {
    mood,
    residentInflow,
    bizInflow,
    totalInflow: residentInflow + bizInflow,
    nextPool,
  };
}

export interface SocialFundView {
  enabled: boolean;
  nameVi: string;
  balance: number;
  yearlyPool: number;
  remainingPool: number;
  poolYear: number | undefined;
  campSharePct: number;
  campShareManual: boolean;
  mood: number;
  estimatedResidentInflow: number;
  estimatedBizInflow: number;
  estimatedTotalInflow: number;
}

/**
 * P2-6a ITEM 2: Pure view of a base's social fund state and estimated monthly inflow.
 */
export function getSocialFundView(
  life: Partial<BaseLifeState> | null | undefined,
  rawCfg?: Partial<BaseLifeConfig> | null,
  opts?: {
    isFrontline?: boolean;
    taxIncome?: number;
    loyaltyPct?: number;
    eventMult?: number;
  }
): SocialFundView {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const campCfg = sanitizeBaseLifeCampConfig(cfg.camp);
  const moodCfg = sanitizeBaseLifeMoodConfig(cfg.mood);
  const safePop =
    typeof life?.pop === 'number' && Number.isFinite(life.pop)
      ? Math.max(0, Math.floor(life.pop))
      : 0;
  const happiness =
    typeof life?.happiness === 'number' && Number.isFinite(life.happiness)
      ? clamp(life.happiness, 0, 100)
      : moodCfg.startHappiness;
  const balance =
    typeof life?.socialFund === 'number' && Number.isFinite(life.socialFund)
      ? Math.max(0, Math.round(life.socialFund))
      : 0;
  const yearlyPool = computeYearlySocialPool(safePop, happiness);
  const remainingPool =
    typeof life?.socialFundPool === 'number' &&
    Number.isFinite(life.socialFundPool)
      ? Math.max(0, Math.round(life.socialFundPool))
      : yearlyPool;
  const campSharePct =
    typeof life?.campSharePct === 'number' &&
    Number.isFinite(life.campSharePct)
      ? clamp(life.campSharePct, 0, 100)
      : campCfg.socialFund.campShareDefaultPct;
  const taxIncome =
    typeof opts?.taxIncome === 'number' && Number.isFinite(opts.taxIncome)
      ? Math.max(0, opts.taxIncome)
      : Math.max(0, life?.lastJobsMonth?.taxIncome ?? 0);
  const loyaltyPct =
    typeof opts?.loyaltyPct === 'number' && Number.isFinite(opts.loyaltyPct)
      ? clamp(opts.loyaltyPct, 0, 100)
      : 50;

  const inflow = computeSocialFundMonthlyInflow({
    remainingPool,
    happiness,
    loyaltyPct,
    taxIncome,
    isFrontline: Boolean(opts?.isFrontline),
    rawCampCfg: campCfg,
    eventMult: opts?.eventMult,
  });

  return {
    enabled: campCfg.enabled && campCfg.socialFund.enabled,
    nameVi: campCfg.socialFund.nameVi,
    balance,
    yearlyPool,
    remainingPool,
    poolYear: life?.socialFundPoolYear,
    campSharePct,
    campShareManual: life?.campShareManual === true,
    mood: inflow.mood,
    estimatedResidentInflow: inflow.residentInflow,
    estimatedBizInflow: inflow.bizInflow,
    estimatedTotalInflow: inflow.totalInflow,
  };
}

/**
 * True when the base has at least one direct neighbor owned by the opposing faction.
 */
export function isBaseTouchingOpposingFaction(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  faction: 'allied' | 'hostile'
): boolean {
  const opposing = faction === 'allied' ? 'hostile' : 'allied';
  return neighbours(sectorId).some((nid) => getSectorFaction(pilot, nid) === opposing);
}

export interface DeployCampResult {
  life: BaseLifeState;
  deployedNew: boolean;
  paidFromBase: number;
  unpaidCost: number;
}

/**
 * P2-6a ITEM 2: Auto-deploy trai_tam_cu at Lv1 (no slot, no build time, cost from base fund,
 * unpaid part routed to relief ITEM 4) and add overflowing refugees into life.camp.pop.
 */
export function deployRefugeeCampOnOverflow(
  life: BaseLifeState,
  overflowCount: number,
  day: number,
  rawCfg?: Partial<BaseLifeConfig> | null
): DeployCampResult {
  const count = Math.max(0, Math.floor(overflowCount));
  if (count <= 0) {
    return { life, deployedNew: false, paidFromBase: 0, unpaidCost: 0 };
  }

  const safeDay = Math.max(0, Math.floor(day));
  const curLv = getCampBuildingLevel(life);
  let nextBuildings = life.buildings;
  let nextFund = Math.max(0, Math.round(life.fund));
  let deployedNew = false;
  let paidFromBase = 0;
  let unpaidCost = 0;

  if (curLv <= 0) {
    deployedNew = true;
    const def = getCampBuildingDef(rawCfg);
    const costL1 = Math.max(0, Math.round(def?.costL1 ?? 3000));
    paidFromBase = Math.min(nextFund, costL1);
    unpaidCost = Math.max(0, costL1 - paidFromBase);
    nextFund = Math.max(0, Math.round(nextFund - paidFromBase));

    const existingIdx = life.buildings.findIndex((b) => b.id === TRAI_TAM_CU_ID);
    if (existingIdx >= 0) {
      nextBuildings = life.buildings.map((b, i) =>
        i === existingIdx ? { ...b, level: 1, doneDay: null, prebuilt: false } : b
      );
    } else {
      nextBuildings = [
        ...life.buildings,
        { id: TRAI_TAM_CU_ID, level: 1, doneDay: null, prebuilt: false },
      ];
    }
  }

  const prevCamp = life.camp;
  const nextCamp: BaseRefugeeCampState = {
    pop: Math.max(0, Math.floor(prevCamp?.pop ?? 0)) + count,
    openedDay: prevCamp ? prevCamp.openedDay : safeDay,
    ...(prevCamp?.deathCarry !== undefined ? { deathCarry: prevCamp.deathCarry } : {}),
    ...(prevCamp?.lastReliefMonth !== undefined
      ? { lastReliefMonth: prevCamp.lastReliefMonth }
      : {}),
  };

  return {
    life: {
      ...life,
      fund: nextFund,
      buildings: nextBuildings,
      camp: nextCamp,
    },
    deployedNew,
    paidFromBase,
    unpaidCost,
  };
}

/**
 * P2-6a ITEM 2 action: Chỉ huy sets campSharePct (0..100) for a base.
 */
export function setCampShare(
  pilot: PilotAccount,
  sectorId: string,
  pct: number
): PilotAccount {
  const st = pilot.baseStates?.[sectorId];
  if (!st || !st.life) return pilot;
  const clamped = clamp(Math.round(Number.isFinite(pct) ? pct : 70), 0, 100);
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...st,
        life: {
          ...st.life,
          campSharePct: clamped,
          campShareManual: true,
        },
      },
    },
  };
}

export interface TransferSocialFundResult {
  ok: boolean;
  pilot: PilotAccount;
  moved: number;
}

/**
 * P2-6a ITEM 2 action: Transfer CR from a base's socialFund to its base fund.
 * - Commander: may move any available amount.
 * - Government: ONLY allowed when base fund < monthlyUpkeep (capped to upkeep shortfall).
 * Writes a base log line into pilot.worldNews.
 */
export function transferSocialToBaseFund(
  pilot: PilotAccount,
  sectorId: string,
  amount: number,
  opts?: {
    actor?: 'commander' | 'government';
    day?: number;
    monthlyUpkeep?: number;
    rawCfg?: Partial<BaseLifeConfig> | null;
  }
): TransferSocialFundResult {
  const st = pilot.baseStates?.[sectorId];
  if (!st || !st.life) return { ok: false, pilot, moved: 0 };

  const cfg = sanitizeBaseLifeConfig(opts?.rawCfg);
  const actor = opts?.actor ?? 'commander';
  const req = Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0));
  const availSocial = Math.max(0, Math.round(st.life.socialFund ?? 0));
  if (req <= 0 || availSocial <= 0) return { ok: false, pilot, moved: 0 };

  let maxAllowed = req;
  if (actor === 'government') {
    const upkeep =
      typeof opts?.monthlyUpkeep === 'number' && Number.isFinite(opts.monthlyUpkeep)
        ? Math.max(0, Math.round(opts.monthlyUpkeep))
        : estimateBaseMonthlyUpkeep(st.life, cfg);
    const shortfall = Math.max(0, upkeep - Math.max(0, Math.round(st.life.fund)));
    if (shortfall <= 0) return { ok: false, pilot, moved: 0 };
    maxAllowed = Math.min(req, shortfall);
  }

  const moved = Math.min(availSocial, maxAllowed);
  if (moved <= 0) return { ok: false, pilot, moved: 0 };

  const day = Math.max(
    0,
    Math.floor(opts?.day ?? pilot.worldClock?.worldDay ?? st.life.lastUpdateDay ?? 0)
  );
  const newsCap = Math.max(10, cfg.newsSize ?? 120);
  const logEntry: WorldNewsEntry = {
    day,
    kind: 'residents',
    sectorId,
    params: {
      type: 'social_transfer',
      amount: moved,
      actor,
    },
  };

  return {
    ok: true,
    moved,
    pilot: {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [sectorId]: {
          ...st,
          life: {
            ...st.life,
            socialFund: Math.max(0, availSocial - moved),
            fund: Math.max(0, Math.round(st.life.fund)) + moved,
          },
        },
      },
      worldNews: [...(pilot.worldNews ?? []), logEntry].slice(-newsCap),
    },
  };
}

export interface DailyCampStepResult {
  life: BaseLifeState;
  campDeaths: number;
  movedToHousing: number;
  dailyFeedCost: number;
  paidSocial: number;
  paidBase: number;
  closed: boolean;
  news: WorldNewsEntry[];
}

/**
 * P2-6a ITEM 2: Per-update daily camp tick:
 * 1) Camp deaths scaled by (1 + occupancy10 * deathRatePer10Pct/100) using Math.floor + carry.
 * 2) Daily feed cost split between socialFund & base fund; government auto-adjusts campSharePct.
 * 3) Free housing moves camp residents into base pop first (caller adds movedToHousing as newcomers).
 * 4) camp.pop === 0 closes the camp (building keeps its level) with a base log line.
 */
export function runDailyCampStep(params: {
  life: BaseLifeState;
  sectorId: string;
  maxPop: number;
  popAfterStep: number;
  days: number;
  day: number;
  deathPctMod: number;
  cfg: BaseLifeConfig;
}): DailyCampStepResult {
  const { life, sectorId, maxPop, popAfterStep, days, day, deathPctMod, cfg } =
    params;
  const campCfg = sanitizeBaseLifeCampConfig(cfg.camp);
  if (!campCfg.enabled || !life.camp || life.camp.pop <= 0 || days <= 0) {
    return {
      life,
      campDeaths: 0,
      movedToHousing: 0,
      dailyFeedCost: 0,
      paidSocial: 0,
      paidBase: 0,
      closed: false,
      news: [],
    };
  }

  const safeDays = Math.max(1, Math.floor(days));
  let campPop = Math.max(0, Math.floor(life.camp.pop));
  const capacity = getBaseCampCapacity(life, maxPop, cfg);
  const effects = getCampEffectsForBase(life, maxPop, cfg);

  // 1) Camp deaths (plain arithmetic + carry, no per-person loop)
  const baseDeathRatePerDay =
    (cfg.population.deathPctPerMonth / 30 / 100) *
    Math.max(0, 1 + (Number.isFinite(deathPctMod) ? deathPctMod : 0) / 100);
  const campDeathRatePerDay = baseDeathRatePerDay * effects.deathRateMult;
  const rawDeaths = campPop * campDeathRatePerDay * safeDays + (life.camp.deathCarry ?? 0);
  const campDeaths = Math.min(campPop, Math.max(0, Math.floor(rawDeaths)));
  const nextDeathCarry = Math.max(0, rawDeaths - campDeaths);
  campPop = Math.max(0, campPop - campDeaths);

  // 2) Government auto-adjust campSharePct + daily feeding cost split
  let sharePct =
    typeof life.campSharePct === 'number' && Number.isFinite(life.campSharePct)
      ? clamp(life.campSharePct, 0, 100)
      : campCfg.socialFund.campShareDefaultPct;
  const dailyBudget = getCampDailyBudget(sectorId, life, cfg);
  const feedBeforeAdjust = getCampFeedCost(campPop, capacity, campCfg, sharePct, dailyBudget);
  let socialFund = Math.max(0, Math.round(life.socialFund ?? 0));
  let baseFund = Math.max(0, Math.round(life.fund));

  if (!life.campShareManual && campCfg.socialFund.enabled && campPop > 0) {
    const monthlyUpkeep = estimateBaseMonthlyUpkeep(life, cfg);
    if (monthlyUpkeep > 0 && baseFund < 3 * monthlyUpkeep) {
      sharePct = Math.min(100, Math.round(sharePct + 10));
    } else if (
      feedBeforeAdjust.socialShare > 0 &&
      socialFund < 7 * feedBeforeAdjust.socialShare
    ) {
      sharePct = Math.max(0, Math.round(sharePct - 10));
    }
  }

  const feed = getCampFeedCost(campPop, capacity, campCfg, sharePct, dailyBudget);
  const totalSocialTarget = feed.socialShare * safeDays;
  const totalCost = feed.dailyCost * safeDays;
  const paidSocial = Math.min(socialFund, totalSocialTarget);
  socialFund = Math.max(0, socialFund - paidSocial);
  const baseTarget = Math.max(0, totalCost - paidSocial);
  const paidBase = Math.min(baseFund, baseTarget);
  baseFund = Math.max(0, baseFund - paidBase);

  // 3) Free housing moves camp people into pop first
  const freeHousing = Math.max(0, Math.floor(maxPop - popAfterStep));
  const movedToHousing = Math.min(freeHousing, campPop);
  campPop = Math.max(0, campPop - movedToHousing);

  // 4) Close camp if empty (building keeps its level)
  const news: WorldNewsEntry[] = [];
  let closed = false;
  let nextCamp: BaseRefugeeCampState | undefined;
  if (campPop <= 0) {
    closed = true;
    nextCamp = undefined;
    news.push({
      day: Math.max(0, Math.floor(day)),
      kind: 'residents',
      sectorId,
      params: { type: 'camp_closed' },
    });
  } else {
    nextCamp = {
      pop: campPop,
      openedDay: life.camp.openedDay,
      ...(nextDeathCarry > 1e-9 ? { deathCarry: nextDeathCarry } : {}),
      ...(life.camp.lastReliefMonth !== undefined
        ? { lastReliefMonth: life.camp.lastReliefMonth }
        : {}),
    };
  }

  const nextLife: BaseLifeState = {
    ...life,
    fund: baseFund,
    socialFund,
    campSharePct: sharePct,
    ...(nextCamp ? { camp: nextCamp } : { camp: undefined }),
  };
  if (!nextCamp) {
    delete nextLife.camp;
  }

  return {
    life: nextLife,
    campDeaths,
    movedToHousing,
    dailyFeedCost: feed.dailyCost,
    paidSocial,
    paidBase,
    closed,
    news,
  };
}

/**
 * P2-6a ITEM 3: Government auto-queues next trai_tam_cu level when occupancy exceeds
 * autoUpgradeFrontlinePct (touches opposing faction) or autoUpgradeInteriorPct (interior),
 * using normal build rules & construction crews (`startBaseBuild`).
 */
export function maybeQueueCampAutoUpgrade(
  pilot: PilotAccount,
  sectorId: string,
  day: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  opts?: {
    maxPop?: number;
    nationBuffsCfg?: Partial<NationBuffsConfig> | null;
  }
): { pilot: PilotAccount; queued: boolean } {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const campCfg = sanitizeBaseLifeCampConfig(cfg.camp);
  if (!campCfg.enabled || !cfg.switches.buildings) {
    return { pilot, queued: false };
  }

  const st = pilot.baseStates?.[sectorId];
  const node = getMapNodeById(sectorId);
  if (
    !st ||
    !node ||
    !st.life ||
    (st.faction !== 'allied' && st.faction !== 'hostile') ||
    st.status !== 'operational'
  ) {
    return { pilot, queued: false };
  }

  const life = st.life;
  const campPop = Math.max(0, Math.floor(life.camp?.pop ?? 0));
  if (campPop <= 0) return { pilot, queued: false };
  if (getCampBuildingLevel(life) <= 0 || isCampUpgrading(life)) {
    return { pilot, queued: false };
  }

  const maxPop =
    typeof opts?.maxPop === 'number' && Number.isFinite(opts.maxPop) && opts.maxPop > 0
      ? opts.maxPop
      : getBaseEffectivePopCap(life, node.baseType, cfg, 100);
  const capacity = getBaseCampCapacity(life, maxPop, cfg);
  const { occupancyPct } = getCampOccupancy(campPop, capacity);

  const isFrontline = isBaseTouchingOpposingFaction(pilot, sectorId, st.faction);
  const threshold = isFrontline
    ? campCfg.autoUpgradeFrontlinePct
    : campCfg.autoUpgradeInteriorPct;
  if (occupancyPct <= threshold) {
    return { pilot, queued: false };
  }

  const res = startBaseBuild(pilot, sectorId, TRAI_TAM_CU_ID, 'base', cfg, day, {
    allowAnyFaction: true,
    nationBuffsCfg: opts?.nationBuffsCfg,
  });
  if (res.ok && res.pilot) {
    return { pilot: res.pilot, queued: true };
  }
  return { pilot, queued: false };
}

/**
 * P2-6a ITEM 4: Relief request when base fund < 30 days of camp cost (or unpaid deploy cost > 0).
 * - At most 1 request per world month per base.
 * - Allied: creates a 'subsidy' inbox item with reason "Cứu trợ trại tạm cư <căn cứ>" and priority ("Khẩn cấp" / "Cao").
 * - Hostile: enemy nation fund pays directly into base fund.
 */
export function maybeRequestCampRelief(
  pilot: PilotAccount,
  sectorId: string,
  day: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  opts?: {
    maxPop?: number;
    extraUnpaidCost?: number;
    nationCfg?: Partial<NationConfig> | null;
    worldTimeCfg?: Partial<WorldTimeConfig> | null;
  }
): { pilot: PilotAccount; requested: boolean; amount: number; priority?: 'Khẩn cấp' | 'Cao' } {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const campCfg = sanitizeBaseLifeCampConfig(cfg.camp);
  if (!campCfg.enabled) return { pilot, requested: false, amount: 0 };

  const st = pilot.baseStates?.[sectorId];
  const node = getMapNodeById(sectorId);
  if (
    !st ||
    !node ||
    !st.life ||
    (st.faction !== 'allied' && st.faction !== 'hostile') ||
    st.status !== 'operational' ||
    !st.life.camp ||
    st.life.camp.pop <= 0
  ) {
    return { pilot, requested: false, amount: 0 };
  }

  const life = st.life;
  const camp = life.camp!;
  const safeDay = Math.max(0, Math.floor(day));
  const daysPerMonth = Math.max(
    1,
    Math.floor(opts?.worldTimeCfg?.daysPerMonth ?? 30)
  );
  const worldMonth = Math.floor(safeDay / daysPerMonth) + 1;
  const extraUnpaid = Math.max(0, Math.round(opts?.extraUnpaidCost ?? 0));

  if (camp.lastReliefMonth === worldMonth && extraUnpaid <= 0) {
    return { pilot, requested: false, amount: 0 };
  }

  const maxPop =
    typeof opts?.maxPop === 'number' && Number.isFinite(opts.maxPop) && opts.maxPop > 0
      ? opts.maxPop
      : getBaseEffectivePopCap(life, node.baseType, cfg, 100);
  const capacity = getBaseCampCapacity(life, maxPop, cfg);
  const feed = getCampFeedCost(
    camp.pop,
    capacity,
    campCfg,
    life.campSharePct,
    getCampDailyBudget(sectorId, life, cfg)
  );
  const thirtyDayCost = feed.dailyCost * 30;
  const baseFund = Math.max(0, Math.round(life.fund));

  if (baseFund >= thirtyDayCost && extraUnpaid <= 0) {
    return { pilot, requested: false, amount: 0 };
  }

  // A letter never asks the nation for more than it may give one base
  const nationFund = Math.max(
    0,
    Math.round(
      (st.faction === 'allied' ? pilot.nationFund : pilot.enemyFaction?.fund) ?? 0
    )
  );
  const { autoMaxPctOfFund } = sanitizeNationConfig(opts?.nationCfg).inbox;
  const amount = Math.min(
    thirtyDayCost + extraUnpaid,
    Math.floor((nationFund * autoMaxPctOfFund) / 100)
  );
  if (amount <= 0) return { pilot, requested: false, amount: 0 };

  const priority: 'Khẩn cấp' | 'Cao' =
    feed.occupancyPct >= 100 ? 'Khẩn cấp' : 'Cao';
  const baseName = node.name || sectorId;
  const reason = `Cứu trợ trại tạm cư ${baseName} (${priority})`;

  const updatedCamp: BaseRefugeeCampState = {
    ...camp,
    lastReliefMonth: worldMonth,
  };

  if (st.faction === 'allied') {
    const withMark: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [sectorId]: {
          ...st,
          life: {
            ...life,
            camp: updatedCamp,
          },
        },
      },
    };
    const created = createInboxItem(
      withMark,
      {
        kind: 'subsidy',
        action: 'subsidy_over_cap',
        sectorId,
        amount,
        createdDay: safeDay,
        councilPick: 'approve',
        risk: priority === 'Khẩn cấp' ? 'danger' : 'medium',
        payload: {
          campRelief: true,
          reason,
          priority,
          baseName,
          occupancyPct: Math.round(feed.occupancyPct),
        },
      },
      opts?.nationCfg
    );
    return { pilot: created.pilot, requested: true, amount, priority };
  }

  // Hostile bases: enemy nation fund pays directly
  const enemyFund = Math.max(0, Math.round(pilot.enemyFaction?.fund ?? 0));
  const paid = Math.min(enemyFund, amount);
  return {
    pilot: {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [sectorId]: {
          ...st,
          life: {
            ...life,
            fund: baseFund + paid,
            camp: updatedCamp,
          },
        },
      },
      ...(pilot.enemyFaction
        ? {
            enemyFaction: {
              ...pilot.enemyFaction,
              fund: Math.max(0, enemyFund - paid),
            },
          }
        : {}),
    },
    requested: true,
    amount: paid,
    priority,
  };
}

/**
 * P2-6a ITEM 1: Monthly social fund inflow for all operational allied & hostile bases.
 * Also initializes or resets the yearly pool when `worldYear` changes.
 */
export function applyMonthlySocialFundTick(
  pilot: PilotAccount,
  worldYear: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  opts?: {
    nodes?: readonly SectorDefinition[];
    getLoyaltyPctForBase?: (life: BaseLifeState, baseType: BaseType) => number;
  }
): PilotAccount {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const campCfg = sanitizeBaseLifeCampConfig(cfg.camp);
  if (!campCfg.enabled || !campCfg.socialFund.enabled) return pilot;

  const moodCfg = sanitizeBaseLifeMoodConfig(cfg.mood);
  const nodes = opts?.nodes ?? getMapNodes();
  const nextBaseStates: Record<string, BaseRuntimeState> = { ...pilot.baseStates };
  let changed = false;

  for (const node of nodes) {
    const st = nextBaseStates[node.id];
    if (
      !st ||
      (st.faction !== 'allied' && st.faction !== 'hostile') ||
      st.status !== 'operational' ||
      !st.life
    ) {
      continue;
    }

    const life = st.life;
    const happiness =
      typeof life.happiness === 'number' && Number.isFinite(life.happiness)
        ? clamp(life.happiness, 0, 100)
        : moodCfg.startHappiness;

    let pool =
      typeof life.socialFundPool === 'number' &&
      Number.isFinite(life.socialFundPool)
        ? Math.max(0, Math.round(life.socialFundPool))
        : computeYearlySocialPool(life.pop, happiness);
    let poolYear = life.socialFundPoolYear;

    if (poolYear === undefined || poolYear !== worldYear) {
      pool = computeYearlySocialPool(life.pop, happiness);
      poolYear = worldYear;
    }

    const loyaltyPct = opts?.getLoyaltyPctForBase
      ? opts.getLoyaltyPctForBase(life, node.baseType)
      : 50;
    const taxIncome = Math.max(0, life.lastJobsMonth?.taxIncome ?? 0);
    const isFrontline = isBaseTouchingOpposingFaction(pilot, node.id, st.faction);
    const inflow = computeSocialFundMonthlyInflow({
      remainingPool: pool,
      happiness,
      loyaltyPct,
      taxIncome,
      isFrontline,
      rawCampCfg: campCfg,
      eventMult: getDonationEventMult(pilot, node.id),
    });

    const prevSocial = Math.max(0, Math.round(life.socialFund ?? 0));
    nextBaseStates[node.id] = {
      ...st,
      life: {
        ...life,
        socialFund: prevSocial + inflow.totalInflow,
        socialFundPool: inflow.nextPool,
        socialFundPoolYear: poolYear,
      },
    };
    changed = true;
  }

  if (!changed) return pilot;
  return {
    ...pilot,
    baseStates: nextBaseStates,
  };
}

export { DEFAULT_BASE_LIFE_CONFIG };
