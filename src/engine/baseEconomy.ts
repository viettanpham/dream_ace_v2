import {
  DEFAULT_BASE_BUILDINGS,
  getPrebuiltBuildingsForTier,
} from '../data/baseBuildings';
import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  BaseBuffsConfig,
  BaseLifeBuildingDef,
  BaseLifeBuildingState,
  BaseLifeConfig,
  BaseLifeState,
  BaseRuntimeState,
  BaseType,
  EnemyFundLedgerEntry,
  NationBuffsConfig,
  NationConfig,
  NationLedgerEntry,
  PilotAccount,
  SectorDefinition,
  TransferNationToBaseResult,
  TravelConfig,
  WorldNewsEntry,
} from '../types/game';
import { addBaseBuffEvent } from './baseBuffs';
import {
  applyPurchaseTax,
  computeBuildingJobAllocations,
  getBaseJobsView,
} from './baseJobs';
import {
  sanitizeBaseLifeCampConfig,
  sanitizeBaseLifeConfig,
  sanitizeBaseLifeJobsConfig,
  sanitizeCapitalScaleConfig,
} from './baseLifeConfig';
import { getBaseModifiers } from './baseModifiers';
import { getBaseMk } from './baseTypes';
import { getBaseEffectivePopCap, isCapitalScaled } from './capitalScale';
import {
  ENEMY_FUND_LEDGER_CAP,
  getEnemyDoctrineIncomePct,
  getEnemyEconomyReservePct,
  initEnemyFactionState,
} from './enemyFaction';
import { isFrontlineForFaction } from './frontline';
import {
  addIncomingGarrison,
  dropDamagedEntryPair,
  getIncomingGarrisonCount,
} from './gearRecovery';
import {
  applyReductionFloor,
  getSupportFrontFundPct,
  getSupportRecruitCostPct,
} from './nationBuffs';
import { sanitizeNationConfig } from './nationConfig';
import { appendNationLedger } from './nationInbox';
import {
  computeRoute,
  computeShortestMapHops,
  DEFAULT_TRAVEL_CONFIG,
} from './travel';
export { computeMonthlyManagerSalaryTotal } from './managers';
export type { TransferNationToBaseReason, TransferNationToBaseResult } from '../types/game';

export type BaseEconomyPayer = 'base' | 'commander';

export type BaseEconomyActionReason =
  | 'switch_off'
  | 'not_allied'
  | 'cap_reached'
  | 'not_enough_money'
  | 'no_crew'
  | 'invalid_amount';

export interface BaseEconomyActionResult {
  ok: boolean;
  reason?: BaseEconomyActionReason;
  cost?: number;
  pilot?: PilotAccount;
}

export interface MonthlyBaseIncomeBreakdown {
  baseFundEarned: number;
  nationFundEarned: number;
  commanderCreditsEarned: number;
  warPointsEarned: number;
  perBaseFundCredit: Record<string, number>;
  perBaseNationCredit?: Record<string, number>;
  tradeNationCredit?: number;
}

export interface PendingSubsidyInboxDraft {
  sectorId: string;
  amount: number;
  councilAmount: number;
}

export interface BaseMonthlyHistoryDelta {
  crIn: number;
  crOut: number;
  wpIn: number;
}

export interface MonthlyBaseEconomyResult {
  baseStates: Record<string, BaseRuntimeState>;
  nationFund: number;
  creditsEarned: number;
  warPointsEarned: number;
  nationWpEarned?: number;
  baseFundEarned: number;
  nationFundEarned: number;
  commanderCreditsEarned: number;
  upkeepPaid: number;
  subsidyPaid: number;
  desertedSectorIds: string[];
  news: WorldNewsEntry[];
  ledgerEntries?: NationLedgerEntry[];
  pendingSubsidyItems?: PendingSubsidyInboxDraft[];
  nationFundMonthStart?: number;
  perBaseHistory?: Record<string, BaseMonthlyHistoryDelta>;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function toCompletedBuildingInputs(
  buildings: readonly BaseLifeBuildingState[]
): Array<{ id: string; level: number; prebuilt?: boolean }> {
  const out: Array<{ id: string; level: number; prebuilt?: boolean }> = [];
  for (const b of buildings) {
    if (b.level <= 0) continue;
    out.push({ id: b.id, level: b.level, prebuilt: b.prebuilt });
  }
  return out;
}

function getBuildingCatalogMap(
  cfg: BaseLifeConfig
): Map<string, BaseLifeBuildingDef> {
  const catalog =
    cfg.buildings?.catalog && cfg.buildings.catalog.length > 0
      ? cfg.buildings.catalog
      : DEFAULT_BASE_BUILDINGS;
  return new Map(catalog.map((b) => [b.id, b]));
}

/**
 * Total population currently occupied by active buildings' staff + garrison & support GEAR crews.
 */
export function getBasePeopleUsed(
  life: BaseLifeState,
  baseType: BaseType,
  cfg: BaseLifeConfig
): number {
  if (sanitizeBaseLifeJobsConfig(cfg.jobs).enabled) {
    const alloc = computeBuildingJobAllocations(life, baseType, cfg);
    return Math.round(alloc.totalFilled + alloc.gearCrews);
  }
  const effectiveTier = Math.max(
    1,
    Math.min(Math.min(5, cfg.tiers.length), getBaseMk(life, baseType) + 1)
  );
  const isCapital = baseType === 'capital';
  const buildingMap = getBuildingCatalogMap(cfg);
  const prebuiltSet = new Set(getPrebuiltBuildingsForTier(effectiveTier, cfg));

  let buildingStaff = 0;
  for (const inst of toCompletedBuildingInputs(life.buildings)) {
    const def = buildingMap.get(inst.id);
    if (!def) continue;
    if (def.capitalOnly && !isCapital) continue;
    if (def.notForCapital && isCapital) continue;
    const clampedLevel = clamp(Math.round(inst.level), 0, def.maxLevel);
    if (clampedLevel <= 0) continue;
    const isPrebuilt =
      typeof inst.prebuilt === 'boolean'
        ? inst.prebuilt
        : prebuiltSet.has(def.id);

    let effectiveLevel = 0;
    if (cfg.switches.buildings) {
      effectiveLevel = clampedLevel;
    } else if (cfg.switches.life && isPrebuilt) {
      effectiveLevel = Math.min(1, clampedLevel);
    }
    if (effectiveLevel <= 0) continue;
    const perLevelStaff = Math.max(
      0,
      def.staffPerLevel ?? cfg.buildings.staffPerLevel ?? 0
    );
    buildingStaff += perLevelStaff * effectiveLevel;
  }

  const totalGears =
    Math.max(0, life.garrison.ready) +
    life.garrison.damagedUntil.length +
    getIncomingGarrisonCount(life.garrison) +
    Math.max(0, life.support.ready) +
    life.support.damagedUntil.length;
  const gearCrew = totalGears * Math.max(0, cfg.population.crewPerGear);

  return Math.round(buildingStaff + gearCrew);
}

/**
 * FOE-ECON-1 ITEM 0: Finds the active capital sector ID owned by `faction`.
 */
export function findFactionCapitalId(
  pilot: Pick<PilotAccount, 'baseStates'>,
  faction: 'allied' | 'hostile'
): string | null {
  const nodes = getMapNodes();
  for (const node of nodes) {
    if (node.baseType !== 'capital') continue;
    const owner = pilot.baseStates?.[node.id]?.faction ?? node.initialFaction;
    if (owner === faction) return node.id;
  }
  for (const [id, st] of Object.entries(pilot.baseStates ?? {})) {
    if (st?.faction !== faction) continue;
    const node = getMapNodeById(id);
    if (node?.baseType === 'capital') return id;
  }
  // Fallback for compact maps without an explicit `capital` baseType for this faction
  let fallback: { id: string; level: number } | null = null;
  for (const node of nodes) {
    const owner = pilot.baseStates?.[node.id]?.faction ?? node.initialFaction;
    if (owner !== faction) continue;
    if (
      node.initialFaction === faction &&
      (!fallback || node.baseLevel > fallback.level)
    ) {
      fallback = { id: node.id, level: node.baseLevel };
    }
  }
  return fallback?.id ?? null;
}

/**
 * FOE-ECON-1 ITEM 0: Computes travel days for newly recruited garrison GEAR
 * from the faction's own capital to `sectorId`.
 * - Capital recruits instantly (0 days).
 * - `marchDaysPerHop === 0` recruits instantly (0 days).
 * - Uses BR-19 `computeRoute` when connected through own bases; falls back to
 *   `computeShortestMapHops * marchDaysPerHop` if disconnected.
 */
export function computeRecruitTravelDays(
  pilot: Pick<PilotAccount, 'baseStates' | 'admirals'>,
  sectorId: string,
  faction: 'allied' | 'hostile',
  rawCfg?: Partial<BaseLifeConfig> | null,
  rawTravelCfg?: Partial<TravelConfig> | null
): number {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const marchDaysPerHop = Math.max(0, Math.floor(cfg.garrison.marchDaysPerHop ?? 3));
  if (marchDaysPerHop <= 0) return 0;

  const node = getMapNodeById(sectorId);
  if (!node || node.baseType === 'capital') return 0;

  const capitalId = findFactionCapitalId(pilot, faction);
  if (!capitalId || capitalId === sectorId) return 0;

  const route = computeRoute(
    pilot,
    faction === 'allied' ? 'ally' : 'enemy',
    capitalId,
    sectorId,
    null,
    {
      baseLife: cfg,
      travel: {
        ...DEFAULT_TRAVEL_CONFIG,
        ...(rawTravelCfg ?? {}),
        daysPerHop: marchDaysPerHop,
      },
    }
  );
  if (route !== null) {
    return Math.max(0, Math.round(route.totalDays));
  }

  const hops = computeShortestMapHops(capitalId, sectorId);
  if (hops === null || !Number.isFinite(hops) || hops <= 0) return 0;
  return Math.max(0, Math.round(hops * marchDaysPerHop));
}

export function getBaseFreePeople(
  life: BaseLifeState,
  baseType: BaseType,
  cfg: BaseLifeConfig
): number {
  return Math.max(0, Math.round(life.pop) - getBasePeopleUsed(life, baseType, cfg));
}

export function getBaseUnscaledGarrisonCap(
  life: BaseLifeState,
  baseType: BaseType,
  cfg: BaseLifeConfig
): number {
  const mods = getBaseModifiers(
    {
      baseType,
      tier: life.tier,
      traits: life.traits,
      buildings: toCompletedBuildingInputs(life.buildings),
      pop: life.pop,
      effects: life.effectRows,
      mkFloor: life.mkFloor,
      capitalScaled: life.capitalScaled,
    },
    cfg
  );
  const tierRow =
    cfg.tiers[clamp(mods.effectiveTier, 1, cfg.tiers.length) - 1] ?? cfg.tiers[0];
  const tierCap = tierRow?.garrisonCap ?? 0;
  const garrisonCapPct = mods.extra.garrisonCapPct ?? 0;
  const scaledTierCap =
    garrisonCapPct !== 0
      ? Math.round(tierCap * Math.max(0, 1 + garrisonCapPct / 100))
      : tierCap;
  return Math.max(0, Math.round(scaledTierCap + mods.garrisonCapPlus));
}

export function getBaseGarrisonCap(
  life: BaseLifeState,
  baseType: BaseType,
  cfg: BaseLifeConfig
): number {
  const mods = getBaseModifiers(
    {
      baseType,
      tier: life.tier,
      traits: life.traits,
      buildings: toCompletedBuildingInputs(life.buildings),
      pop: life.pop,
      effects: life.effectRows,
      mkFloor: life.mkFloor,
      capitalScaled: life.capitalScaled,
    },
    cfg
  );
  const tierRow =
    cfg.tiers[clamp(mods.effectiveTier, 1, cfg.tiers.length) - 1] ?? cfg.tiers[0];
  const tierCap = tierRow?.garrisonCap ?? 0;
  const garrisonCapPct = mods.extra.garrisonCapPct ?? 0;
  if (isCapitalScaled(life, baseType, cfg)) {
    const cs = sanitizeCapitalScaleConfig(cfg.capitalScale);
    const raw =
      (tierCap * Math.max(0, 1 + garrisonCapPct / 100) + mods.garrisonCapPlus) *
      cs.gearMult;
    return Math.max(0, Math.round(raw));
  }
  const scaledTierCap =
    garrisonCapPct !== 0
      ? Math.round(tierCap * Math.max(0, 1 + garrisonCapPct / 100))
      : tierCap;
  return Math.max(0, Math.round(scaledTierCap + mods.garrisonCapPlus));
}

/**
 * GEAR a base needs, which is what shortages, prices and requests go by. A scaled capital has
 * room for over a million GEAR, but room is not need: it asks for a few normal garrisons.
 */
export function getBaseGarrisonNeed(
  life: BaseLifeState,
  baseType: BaseType,
  cfg: BaseLifeConfig
): number {
  const cap = getBaseGarrisonCap(life, baseType, cfg);
  if (!isCapitalScaled(life, baseType, cfg)) return cap;
  const { gearNeedMult } = sanitizeCapitalScaleConfig(cfg.capitalScale);
  return Math.min(
    cap,
    Math.round(getBaseUnscaledGarrisonCap(life, baseType, cfg) * gearNeedMult)
  );
}

export function getEffectiveRecruitCost(
  life: BaseLifeState,
  baseType: BaseType,
  cfg: BaseLifeConfig,
  extraRecruitPct = 0,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null
): number {
  const baseCost = Math.max(0, cfg.garrison.recruitCost);
  let modsPct = 0;
  if (life.effectRows && life.effectRows.length > 0) {
    const mods = getBaseModifiers(
      {
        baseType,
        tier: life.tier,
        traits: life.traits,
        buildings: toCompletedBuildingInputs(life.buildings),
        pop: life.pop,
        effects: life.effectRows,
      },
      cfg
    );
    modsPct = mods.extra.recruitCostPct ?? 0;
  }
  const totalPct = modsPct + extraRecruitPct;
  return Math.max(
    0,
    Math.round(
      totalPct !== 0
        ? applyReductionFloor(baseCost, totalPct, nationBuffsCfg)
        : baseCost
    )
  );
}

export function getEffectiveSupportHireCost(
  life: BaseLifeState,
  baseType: BaseType,
  cfg: BaseLifeConfig,
  extraRecruitPct = 0,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null
): number {
  const baseCost = Math.max(0, cfg.garrison.supportHireCost);
  let modsPct = 0;
  if (life.effectRows && life.effectRows.length > 0) {
    const mods = getBaseModifiers(
      {
        baseType,
        tier: life.tier,
        traits: life.traits,
        buildings: toCompletedBuildingInputs(life.buildings),
        pop: life.pop,
        effects: life.effectRows,
      },
      cfg
    );
    modsPct = mods.extra.recruitCostPct ?? 0;
  }
  const totalPct = modsPct + extraRecruitPct;
  return Math.max(
    0,
    Math.round(
      totalPct !== 0
        ? applyReductionFloor(baseCost, totalPct, nationBuffsCfg)
        : baseCost
    )
  );
}

export function getEffectiveSupplyBundleCost(
  life: BaseLifeState,
  baseType: BaseType,
  cfg: BaseLifeConfig,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null
): number {
  const baseCost = Math.max(0, cfg.supply.buyCostPer10);
  if (!life.effectRows || life.effectRows.length === 0) {
    return Math.round(baseCost);
  }
  const mods = getBaseModifiers(
    {
      baseType,
      tier: life.tier,
      traits: life.traits,
      buildings: toCompletedBuildingInputs(life.buildings),
      pop: life.pop,
      effects: life.effectRows,
    },
    cfg
  );
  const pct = mods.extra.supplyCostPct ?? 0;
  return Math.max(
    0,
    Math.round(
      pct !== 0 ? applyReductionFloor(baseCost, pct, nationBuffsCfg) : baseCost
    )
  );
}

export function getBaseSupplyCap(
  life: BaseLifeState,
  baseType: BaseType,
  cfg: BaseLifeConfig
): number {
  if (!life.effectRows || life.effectRows.length === 0) return 100;
  const mods = getBaseModifiers(
    {
      baseType,
      tier: life.tier,
      traits: life.traits,
      buildings: toCompletedBuildingInputs(life.buildings),
      pop: life.pop,
      effects: life.effectRows,
    },
    cfg
  );
  return Math.max(0, 100 + (mods.extra.supplyCapPlus ?? 0));
}

export function getBaseSupportCap(
  life: BaseLifeState,
  baseType: BaseType,
  cfg: BaseLifeConfig
): number {
  const mods = getBaseModifiers(
    {
      baseType,
      tier: life.tier,
      traits: life.traits,
      buildings: toCompletedBuildingInputs(life.buildings),
      pop: life.pop,
      effects: life.effectRows,
      mkFloor: life.mkFloor,
      capitalScaled: life.capitalScaled,
    },
    cfg
  );
  const mult = isCapitalScaled(life, baseType, cfg)
    ? sanitizeCapitalScaleConfig(cfg.capitalScale).buildingCapacityMult
    : 1;
  return Math.max(0, Math.floor(mods.supportSlots * mult + 1e-9));
}

/**
 * ITEM 1 helper: computes a single allied operational base's monthly credit income
 * using tier incomeMultPct, effective population ratio, and trait/building incomePct.
 */
function computeBaseLifeIncomeScale(
  sector: SectorDefinition,
  state: BaseRuntimeState,
  cfg: BaseLifeConfig
): number {
  const life = state.life;
  const rawTier = life?.tier ?? cfg.startTierByType[sector.baseType] ?? 1;
  const mods = getBaseModifiers(
    {
      baseType: sector.baseType,
      tier: rawTier,
      traits: life?.traits ?? [],
      buildings: life ? toCompletedBuildingInputs(life.buildings) : [],
      allBuildings: life?.buildings,
      pop: life?.pop,
      effects: life?.effectRows,
      mkFloor: life?.mkFloor,
      capitalScaled: life?.capitalScaled,
    },
    cfg
  );
  const tierRow =
    cfg.tiers[clamp(mods.effectiveTier, 1, cfg.tiers.length) - 1] ?? cfg.tiers[0];
  const tierIncomeMultPct = tierRow ? tierRow.incomeMultPct : 100;
  const popCapEff = Math.max(
    1,
    getBaseEffectivePopCap(
      life ?? { tier: rawTier, buildings: [] },
      sector.baseType,
      cfg,
      mods.popCapMultPct
    )
  );
  const basePopCap = Math.max(
    1,
    getBaseEffectivePopCap(
      life ?? { tier: rawTier, buildings: [] },
      sector.baseType,
      cfg,
      100
    )
  );
  const pop =
    life !== undefined
      ? Math.max(0, life.pop)
      : Math.round(basePopCap * (cfg.population.startPopPct / 100));
  const popRatio = clamp(pop / popCapEff, 0, 1);

  // getBaseModifiers initializes incomePct with tierRow.incomeMultPct, then adds trait & building bonuses.
  const bonusIncomePct = mods.incomePct - tierIncomeMultPct;
  return (
    (tierIncomeMultPct / 100) *
    (0.5 + 0.5 * popRatio) *
    Math.max(0, 1 + bonusIncomePct / 100)
  );
}

/**
 * ITEM 1 helper: computes a single allied operational base's monthly credit income
 * using tier incomeMultPct, effective population ratio, and trait/building incomePct.
 */
export function computeBaseLifeMonthlyCredits(
  sector: SectorDefinition,
  state: BaseRuntimeState,
  cfg: BaseLifeConfig,
  faction: 'allied' | 'hostile' = 'allied'
): number {
  if (state.faction !== faction || state.status !== 'operational') {
    return 0;
  }
  const baseCredits = Math.max(0, sector.monthlyCredits);
  if (baseCredits <= 0) return 0;
  const raw = baseCredits * computeBaseLifeIncomeScale(sector, state, cfg);
  return Math.max(0, Math.round(raw));
}

/**
 * BASE-WP-1 helper: computes a single operational base's monthly WP
 * (before tax split) using the same tier/pop multiplier formula as CR.
 */
export function computeBaseLifeMonthlyWarPoints(
  sector: SectorDefinition,
  state: BaseRuntimeState,
  cfg: BaseLifeConfig,
  mult: number,
  faction: 'allied' | 'hostile' = 'allied'
): number {
  if (state.faction !== faction || state.status !== 'operational') {
    return 0;
  }
  const baseWp = Math.max(0, sector.monthlyWarPoints);
  const safeMult = typeof mult === 'number' && Number.isFinite(mult) ? Math.max(0, mult) : 0;
  if (baseWp <= 0 || safeMult <= 0) return 0;
  // EVENT3-ALL: read baseWpIncomePct from life.effectRows while avoiding double-counting event incomePct on WP
  const effectRows = state.life?.effectRows;
  let baseWpIncomePct = 0;
  let eventIncomePct = 0;
  if (Array.isArray(effectRows) && effectRows.length > 0) {
    for (const r of effectRows) {
      if (r.key === 'baseWpIncomePct' && Number.isFinite(r.value)) {
        baseWpIncomePct += r.value;
      } else if (
        r.key === 'incomePct' &&
        r.src.startsWith('event:') &&
        Number.isFinite(r.value)
      ) {
        eventIncomePct += r.value;
      }
    }
  }
  const wpState =
    eventIncomePct !== 0 && state.life?.effectRows
      ? {
          ...state,
          life: {
            ...state.life,
            effectRows: state.life.effectRows.filter(
              (r) => !(r.key === 'incomePct' && r.src.startsWith('event:'))
            ),
          },
        }
      : state;
  const raw =
    baseWp *
    safeMult *
    computeBaseLifeIncomeScale(sector, wpState, cfg) *
    Math.max(0, 1 + baseWpIncomePct / 100);
  return Math.max(0, Math.round(raw));
}

export function computeBaseMonthlyCrShare(
  sector: SectorDefinition,
  baseState: BaseRuntimeState,
  cfg: BaseLifeConfig,
  faction: 'allied' | 'hostile' = 'allied'
): number {
  if (baseState.faction !== faction || baseState.status !== 'operational') {
    return 0;
  }
  const baseTotalCredits = computeBaseLifeMonthlyCredits(
    sector,
    baseState,
    cfg,
    faction
  );
  let splitBasePct = cfg.economy.splitBasePct;
  const splitNationPct = cfg.economy.splitNationPct;
  if (baseState.life?.effectRows && baseState.life.effectRows.length > 0) {
    const mods = getBaseModifiers(
      {
        baseType: sector.baseType,
        tier: baseState.life.tier,
        traits: baseState.life.traits,
        buildings: toCompletedBuildingInputs(baseState.life.buildings),
        pop: baseState.life.pop,
        effects: baseState.life.effectRows,
        mkFloor: baseState.life.mkFloor,
        capitalScaled: baseState.life.capitalScaled,
      },
      cfg
    );
    const plus = mods.extra.baseSharePlusPct ?? 0;
    if (plus !== 0) {
      const shift =
        plus > 0
          ? Math.min(splitNationPct, plus)
          : Math.max(-splitBasePct, plus);
      splitBasePct += shift;
    }
  }
  return Math.max(0, Math.round((baseTotalCredits * splitBasePct) / 100));
}

function canAutoRecruitAboveBasicCap(
  life: BaseLifeState,
  baseType: BaseType,
  currentTotal: number,
  cfg: BaseLifeConfig,
  baseMonthlyCrShare: number
): boolean {
  const basicCap = getBaseUnscaledGarrisonCap(life, baseType, cfg);
  if (currentTotal < basicCap) {
    return true;
  }
  const incomingCount = getIncomingGarrisonCount(life.garrison);
  const projectedUpkeep = computeBaseMonthlyUpkeep(
    {
      ...life,
      garrison: {
        ...life.garrison,
        ready: life.garrison.ready + incomingCount + 1,
      },
    },
    cfg
  );
  return baseMonthlyCrShare >= projectedUpkeep;
}

/**
 * ITEM 1 helper: calculates monthly income & 3-way split across all operational bases of `faction`.
 */
export function computeMonthlyIncomeSplit(
  preTickBaseStates: Record<string, BaseRuntimeState>,
  cfg: BaseLifeConfig,
  nodes: readonly SectorDefinition[] = getMapNodes(),
  faction: 'allied' | 'hostile' = 'allied',
  extraCreditsBySector?: Record<string, number> | null
): MonthlyBaseIncomeBreakdown {
  let baseFundEarned = 0;
  let nationFundEarned = 0;
  let commanderCreditsEarned = 0;
  let warPointsEarned = 0;
  let tradeNationCredit = 0;
  const perBaseFundCredit: Record<string, number> = {};
  const perBaseNationCredit: Record<string, number> = {};

  for (const sector of nodes) {
    const st = preTickBaseStates[sector.id];
    if (!st || st.faction !== faction || st.status !== 'operational') continue;
    const baseCredits = computeBaseLifeMonthlyCredits(
      sector,
      st,
      cfg,
      faction
    );
    const jobsTaxIncome =
      sanitizeBaseLifeJobsConfig(cfg.jobs).enabled && st.life
        ? getBaseJobsView(st.life, sector.baseType, cfg).taxIncome
        : 0;
    const regularBaseCredits = baseCredits + jobsTaxIncome;
    const tradeBonus = Math.max(
      0,
      Math.round(extraCreditsBySector?.[sector.id] ?? 0)
    );
    const baseTotalCredits = regularBaseCredits + tradeBonus;
    warPointsEarned += sector.monthlyWarPoints;

    let splitBasePct = cfg.economy.splitBasePct;
    let splitNationPct = cfg.economy.splitNationPct;
    if (st.life?.effectRows && st.life.effectRows.length > 0) {
      const mods = getBaseModifiers(
        {
          baseType: sector.baseType,
          tier: st.life.tier,
          traits: st.life.traits,
          buildings: toCompletedBuildingInputs(st.life.buildings),
          pop: st.life.pop,
          effects: st.life.effectRows,
          mkFloor: st.life.mkFloor,
          capitalScaled: st.life.capitalScaled,
        },
        cfg
      );
      const plus = mods.extra.baseSharePlusPct ?? 0;
      if (plus !== 0) {
        const shift =
          plus > 0
            ? Math.min(splitNationPct, plus)
            : Math.max(-splitBasePct, plus);
        splitBasePct += shift;
        splitNationPct -= shift;
      }
    }

    const baseShare = Math.round((baseTotalCredits * splitBasePct) / 100);
    const remAfterBase = Math.max(0, baseTotalCredits - baseShare);
    const nationShare = Math.min(
      remAfterBase,
      Math.round((baseTotalCredits * splitNationPct) / 100)
    );
    const commanderShare = Math.max(
      0,
      baseTotalCredits - baseShare - nationShare
    );

    baseFundEarned += baseShare;
    nationFundEarned += nationShare;
    commanderCreditsEarned += commanderShare;
    if (baseShare > 0) {
      perBaseFundCredit[sector.id] = baseShare;
    }
    if (nationShare > 0) {
      if (tradeBonus > 0) {
        const baseOnlyBaseShare = Math.round(
          (regularBaseCredits * splitBasePct) / 100
        );
        const baseOnlyRem = Math.max(0, regularBaseCredits - baseOnlyBaseShare);
        const baseOnlyNationShare = Math.min(
          baseOnlyRem,
          Math.round((regularBaseCredits * splitNationPct) / 100)
        );
        const tradeNationShare = Math.max(0, nationShare - baseOnlyNationShare);
        const regularNationShare = nationShare - tradeNationShare;
        if (regularNationShare > 0) {
          perBaseNationCredit[sector.id] = regularNationShare;
        }
        tradeNationCredit += tradeNationShare;
      } else {
        perBaseNationCredit[sector.id] = nationShare;
      }
    }
  }

  return {
    baseFundEarned,
    nationFundEarned,
    commanderCreditsEarned,
    warPointsEarned,
    perBaseFundCredit,
    perBaseNationCredit,
    ...(tradeNationCredit > 0 ? { tradeNationCredit } : {}),
  };
}

/**
 * ITEM 2 helper: monthly upkeep for a single base's life state:
 * garrison (ready + damaged) * upkeepPerGearMonth
 * + support (ready + damaged) * supportUpkeepMonth
 * + completed buildings: level * (10% of level-1 cost / 10)
 */
export function computeBaseMonthlyUpkeep(
  life: BaseLifeState,
  cfg: BaseLifeConfig
): number {
  const garrisonCount =
    Math.max(0, life.garrison.ready) + life.garrison.damagedUntil.length;
  const supportCount =
    Math.max(0, life.support.ready) + life.support.damagedUntil.length;
  let garrisonUpkeepMult = 1;
  if (life.effectRows && life.effectRows.length > 0) {
    const mods = getBaseModifiers(
      {
        tier: life.tier,
        traits: life.traits,
        buildings: toCompletedBuildingInputs(life.buildings),
        pop: life.pop,
        effects: life.effectRows,
        mkFloor: life.mkFloor,
        capitalScaled: life.capitalScaled,
      },
      cfg
    );
    const pct = mods.extra.garrisonUpkeepPct ?? 0;
    if (pct !== 0) {
      garrisonUpkeepMult = Math.max(0, 1 + pct / 100);
    }
  }
  const garrisonUpkeep =
    garrisonCount *
    Math.max(0, cfg.garrison.upkeepPerGearMonth) *
    garrisonUpkeepMult;
  const supportUpkeep =
    supportCount * Math.max(0, cfg.garrison.supportUpkeepMonth);

  const buildingMap = getBuildingCatalogMap(cfg);
  let buildingUpkeep = 0;
  for (const b of toCompletedBuildingInputs(life.buildings)) {
    const def = buildingMap.get(b.id);
    if (!def) continue;
    const costL1 = Math.max(0, def.costByLevel[0] ?? def.costL1 ?? 0);
    buildingUpkeep += Math.round(b.level * ((costL1 * 0.1) / 10));
  }

  // EVENT3-ALL: apply `upkeep` event effect (e.g. khung_hoang_nang_luong +20%), obeying applyReductionFloor when negative
  let upkeepEventPct = 0;
  if (Array.isArray(life.effectRows)) {
    for (const r of life.effectRows) {
      if (r.key === 'upkeep' && Number.isFinite(r.value)) {
        upkeepEventPct += r.value;
      }
    }
  }
  const rawTotal = Math.max(0, Math.round(garrisonUpkeep + supportUpkeep + buildingUpkeep));
  if (upkeepEventPct === 0) return rawTotal;
  if (upkeepEventPct < 0) {
    return Math.max(0, Math.round(applyReductionFloor(rawTotal, upkeepEventPct)));
  }
  return Math.max(0, Math.round(rawTotal * (1 + upkeepEventPct / 100)));
}

/**
 * ITEM 1 + ITEM 2 combined month-tick pass (runs only when cfg.switches.economy is ON).
 * 1) Credits base/nation/commander shares from pre-tick operational allied bases.
 * 2) Deducts monthly upkeep per allied base with `life`, drawing subsidies from nationFund
 *    up to `subsidyCapPerMonth` across the whole nation; if still short, 1 garrison GEAR deserts.
 */
export function applyMonthlyBaseEconomy(
  preTickBaseStates: Record<string, BaseRuntimeState>,
  postTickBaseStates: Record<string, BaseRuntimeState>,
  currentNationFund: number,
  worldDay: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  nodes: readonly SectorDefinition[] = getMapNodes(),
  rawNationCfg?: Partial<NationConfig> | null,
  pilotForBuffs?: PilotAccount | null,
  rawNationBuffsCfg?: Partial<NationBuffsConfig> | null,
  tradeExtraBySector?: Record<string, number> | null
): MonthlyBaseEconomyResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const alliedFrontFundPct = pilotForBuffs
    ? getSupportFrontFundPct(pilotForBuffs, 'allied', rawNationBuffsCfg)
    : 0;
  const frontCheckPilot = pilotForBuffs
    ? { ...pilotForBuffs, baseStates: postTickBaseStates }
    : null;
  const useHybridSubsidy = Boolean(nationCfg.switches.subsidyInbox);
  const wpExCfg = nationCfg.wpExchange;
  const wpRate = Math.max(0, Math.round(wpExCfg.rateCrPerWp));
  const autoCoverEnabled = Boolean(
    nationCfg.switches.wpExchange && wpExCfg.autoCoverDeficit && wpRate > 0
  );
  const split = computeMonthlyIncomeSplit(
    preTickBaseStates,
    cfg,
    nodes,
    'allied',
    tradeExtraBySector
  );

  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...postTickBaseStates,
  };
  const perBaseHistory: Record<string, BaseMonthlyHistoryDelta> = {};
  const ensureHist = (sectorId: string): BaseMonthlyHistoryDelta => {
    if (!perBaseHistory[sectorId]) {
      perBaseHistory[sectorId] = { crIn: 0, crOut: 0, wpIn: 0 };
    }
    return perBaseHistory[sectorId];
  };

  // Apply base shares to life.fund
  for (const [sectorId, share] of Object.entries(split.perBaseFundCredit)) {
    const cur = nextBaseStates[sectorId];
    if (!cur || !cur.life) continue;
    if (share > 0) {
      ensureHist(sectorId).crIn += Math.round(share);
    }
    nextBaseStates[sectorId] = {
      ...cur,
      life: {
        ...cur.life,
        fund: Math.max(0, Math.round(cur.life.fund + share)),
      },
    };
  }

  const centralCfg = nationCfg.init?.centralBudget;
  const hasAlliedCapital = nodes.some((sector) => {
    if (sector.baseType !== 'capital') return false;
    const st = nextBaseStates[sector.id] ?? preTickBaseStates[sector.id];
    return (st?.faction ?? sector.initialFaction) === 'allied';
  });
  const centralBudgetCr =
    centralCfg?.enabled && hasAlliedCapital
      ? Math.max(0, Math.round(centralCfg.cr))
      : 0;
  const centralBudgetWp =
    centralCfg?.enabled && hasAlliedCapital
      ? Math.max(0, Math.round(centralCfg.wp))
      : 0;

  // EVENT3-ALL: apply nationIncome effect (e.g. be_boi_tai_chinh -10%) to nation fund income
  let nationIncomePct = 0;
  for (const sector of nodes) {
    const pre = preTickBaseStates[sector.id];
    if (pre?.faction !== 'allied' || !pre.life?.effectRows) continue;
    for (const r of pre.life.effectRows) {
      if (r.key === 'nationIncome' && Number.isFinite(r.value)) {
        nationIncomePct += r.value;
      }
    }
    break;
  }
  const rawNationEarned = split.nationFundEarned + centralBudgetCr;
  const effectiveNationEarned =
    nationIncomePct < 0
      ? Math.max(0, Math.round(applyReductionFloor(rawNationEarned, nationIncomePct, rawNationBuffsCfg)))
      : nationIncomePct > 0
        ? Math.max(0, Math.round(rawNationEarned * (1 + nationIncomePct / 100)))
        : rawNationEarned;

  let nationFund = Math.max(
    0,
    Math.round((currentNationFund || 0) + effectiveNationEarned)
  );
  const nationFundMonthStart = nationFund;
  let subsidyRemaining = Math.max(0, Math.floor(cfg.economy.subsidyCapPerMonth));
  const reserve = Math.round(
    (nationFundMonthStart * clamp(nationCfg.inbox.reservePct, 0, 100)) / 100
  );
  const autoMaxPct = clamp(nationCfg.inbox.autoMaxPctOfFund, 0, 100);
  let upkeepPaid = 0;
  let subsidyPaid = 0;
  const desertedSectorIds: string[] = [];
  const news: WorldNewsEntry[] = [];
  const ledgerEntries: NationLedgerEntry[] = [];
  const pendingSubsidyItems: PendingSubsidyInboxDraft[] = [];
  const safeDay = Math.max(0, Math.floor(worldDay || 0));

  let nationWpEarned = centralBudgetWp;
  const perBaseNationWp: Record<string, number> = {};
  const baseWpMult = nationCfg.battleFund.baseWpMonthlyMult ?? 10;
  if (nationCfg.switches.battleFund && baseWpMult > 0) {
    const taxWpPct = clamp(nationCfg.battleFund.taxWpPct, 0, 100);
    for (const sector of nodes) {
      const pre = preTickBaseStates[sector.id];
      if (
        !pre ||
        pre.faction !== 'allied' ||
        pre.status !== 'operational' ||
        !pre.life
      ) {
        continue;
      }
      const cur = nextBaseStates[sector.id];
      if (
        !cur ||
        cur.faction !== 'allied' ||
        cur.status !== 'operational' ||
        !cur.life
      ) {
        continue;
      }
      const wp = computeBaseLifeMonthlyWarPoints(sector, pre, cfg, baseWpMult);
      if (wp <= 0) continue;
      const taxWp = Math.round((wp * taxWpPct) / 100);
      const baseWp = Math.max(0, wp - taxWp);
      nationWpEarned += taxWp;
      if (taxWp > 0) {
        perBaseNationWp[sector.id] = (perBaseNationWp[sector.id] ?? 0) + taxWp;
      }
      if (baseWp > 0) {
        ensureHist(sector.id).wpIn += Math.round(baseWp);
        nextBaseStates[sector.id] = {
          ...cur,
          life: {
            ...cur.life,
            fundWp: Math.max(0, Math.round((cur.life.fundWp ?? 0) + baseWp)),
          },
        };
      }
    }
  }

  if (centralBudgetCr > 0) {
    ledgerEntries.push({
      day: safeDay,
      kind: 'central_budget',
      amount: centralBudgetCr,
    });
  }
  if (centralBudgetWp > 0) {
    ledgerEntries.push({
      day: safeDay,
      kind: 'central_budget',
      amount: centralBudgetWp,
      currency: 'wp',
    });
  }

  const perBaseNationEntries = Object.entries(split.perBaseNationCredit ?? {});
  const tradeNationCredit = split.tradeNationCredit ?? 0;
  if (perBaseNationEntries.length > 0) {
    for (const [sectorId, amount] of perBaseNationEntries) {
      if (amount > 0) {
        ledgerEntries.push({
          day: safeDay,
          kind: 'income',
          amount,
          sectorId,
        });
      }
    }
  } else if (split.nationFundEarned - tradeNationCredit > 0) {
    ledgerEntries.push({
      day: safeDay,
      kind: 'income',
      amount: split.nationFundEarned - tradeNationCredit,
    });
  }
  if (tradeNationCredit > 0) {
    ledgerEntries.push({
      day: safeDay,
      kind: 'trade',
      amount: tradeNationCredit,
    });
  }
  const perBaseWpEntries = Object.entries(perBaseNationWp);
  if (perBaseWpEntries.length > 0) {
    for (const [sectorId, amount] of perBaseWpEntries) {
      if (amount > 0) {
        ledgerEntries.push({
          day: safeDay,
          kind: 'income',
          amount,
          currency: 'wp',
          sectorId,
        });
      }
    }
  } else if (nationWpEarned - centralBudgetWp > 0) {
    ledgerEntries.push({
      day: safeDay,
      kind: 'income',
      amount: nationWpEarned - centralBudgetWp,
      currency: 'wp',
    });
  }

  // Upkeep pass for allied bases with life
  for (const sector of nodes) {
    const cur = nextBaseStates[sector.id];
    if (!cur || cur.faction !== 'allied' || !cur.life) continue;

    const life = cur.life;
    const upkeep = computeBaseMonthlyUpkeep(life, cfg);
    if (upkeep <= 0) continue;

    if (life.fund >= upkeep) {
      upkeepPaid += upkeep;
      ensureHist(sector.id).crOut += upkeep;
      nextBaseStates[sector.id] = {
        ...cur,
        life: {
          ...life,
          fund: Math.max(0, Math.round(life.fund - upkeep)),
        },
      };
      continue;
    }

    let availableFund = Math.max(0, Math.round(life.fund));
    let deficit = upkeep - availableFund;
    let curLife: BaseLifeState = life;

    const baseFundWp = Math.max(0, Math.round(curLife.fundWp ?? 0));
    if (autoCoverEnabled && deficit > 0 && baseFundWp > 0) {
      const neededWp = Math.ceil(deficit / wpRate);
      const useWp = Math.min(baseFundWp, neededWp);
      if (useWp > 0) {
        const gainedCr = useWp * wpRate;
        availableFund += gainedCr;
        ensureHist(sector.id).crIn += gainedCr;
        curLife = {
          ...curLife,
          fund: availableFund,
          fundWp: baseFundWp - useWp,
        };
        news.push({
          day: safeDay,
          kind: 'economy',
          sectorId: sector.id,
          params: {
            type: 'wp_autocover',
            wp: useWp,
            cr: gainedCr,
          },
        });
      }
    }

    const campCfgForSocial = sanitizeBaseLifeCampConfig(cfg.camp);
    const availSocial =
      campCfgForSocial.enabled && campCfgForSocial.socialFund.enabled
        ? Math.max(0, Math.round(curLife.socialFund ?? 0))
        : 0;
    if (deficit > 0 && availSocial > 0) {
      const takeSocial = Math.min(availSocial, deficit);
      if (takeSocial > 0) {
        availableFund += takeSocial;
        ensureHist(sector.id).crIn += takeSocial;
        curLife = {
          ...curLife,
          fund: availableFund,
          socialFund: Math.max(0, availSocial - takeSocial),
        };
        news.push({
          day: safeDay,
          kind: 'residents',
          sectorId: sector.id,
          params: {
            type: 'social_transfer',
            amount: takeSocial,
            actor: 'government',
          },
        });
      }
    }

    if (availableFund >= upkeep) {
      upkeepPaid += upkeep;
      ensureHist(sector.id).crOut += upkeep;
      nextBaseStates[sector.id] = {
        ...cur,
        life: {
          ...curLife,
          fund: Math.max(0, Math.round(availableFund - upkeep)),
        },
      };
      continue;
    }

    deficit = upkeep - availableFund;

    if (useHybridSubsidy) {
      const autoLimit = Math.floor((nationFund * autoMaxPct) / 100);
      const canAutoPay = deficit <= autoLimit && nationFund - deficit >= reserve;

      if (canAutoPay) {
        nationFund -= deficit;
        subsidyPaid += deficit;
        upkeepPaid += availableFund + deficit;
        const frontBonus =
          alliedFrontFundPct > 0 &&
          frontCheckPilot &&
          isFrontlineForFaction(frontCheckPilot, sector.id, 'allied')
            ? Math.round(deficit * (alliedFrontFundPct / 100))
            : 0;
        ensureHist(sector.id).crIn += deficit + frontBonus;
        ensureHist(sector.id).crOut += availableFund + deficit;
        if (deficit > 0) {
          ledgerEntries.push({
            day: safeDay,
            kind: 'subsidy_auto',
            amount: -deficit,
            sectorId: sector.id,
          });
        }
        nextBaseStates[sector.id] = {
          ...cur,
          life: {
            ...curLife,
            fund: frontBonus,
          },
        };
      } else {
        // Defer garrison desertion until the inbox item closes
        upkeepPaid += availableFund;
        ensureHist(sector.id).crOut += availableFund;
        const councilAmount = Math.min(
          deficit,
          Math.max(0, Math.floor(nationFund - reserve))
        );
        pendingSubsidyItems.push({
          sectorId: sector.id,
          amount: deficit,
          councilAmount,
        });
        nextBaseStates[sector.id] = {
          ...cur,
          life: {
            ...curLife,
            fund: 0,
          },
        };
      }
      continue;
    }

    const subsidy = Math.max(0, Math.min(deficit, nationFund, subsidyRemaining));
    nationFund -= subsidy;
    subsidyRemaining -= subsidy;
    subsidyPaid += subsidy;
    const frontBonus =
      subsidy > 0 &&
      alliedFrontFundPct > 0 &&
      frontCheckPilot &&
      isFrontlineForFaction(frontCheckPilot, sector.id, 'allied')
        ? Math.round(subsidy * (alliedFrontFundPct / 100))
        : 0;
    const effectiveSubsidy = subsidy + frontBonus;
    const paidFromUpkeep = availableFund + Math.min(deficit, effectiveSubsidy);
    upkeepPaid += paidFromUpkeep;
    ensureHist(sector.id).crIn += effectiveSubsidy;
    ensureHist(sector.id).crOut += paidFromUpkeep;
    if (subsidy > 0) {
      ledgerEntries.push({
        day: safeDay,
        kind: 'subsidy_auto',
        amount: -subsidy,
        sectorId: sector.id,
      });
    }
    const stillShort = deficit - effectiveSubsidy > 0;
    const leftoverFund = Math.max(0, effectiveSubsidy - deficit);

    let nextGarrison = curLife.garrison;
    if (stillShort) {
      if (curLife.garrison.ready > 0) {
        nextGarrison = {
          ...curLife.garrison,
          ready: curLife.garrison.ready - 1,
        };
        desertedSectorIds.push(sector.id);
        news.push({
          day: safeDay,
          kind: 'economy',
          sectorId: sector.id,
          params: { type: 'desertion', count: 1 },
        });
      } else if (curLife.garrison.damagedUntil.length > 0) {
        nextGarrison = dropDamagedEntryPair(curLife.garrison, 1);
        desertedSectorIds.push(sector.id);
        news.push({
          day: safeDay,
          kind: 'economy',
          sectorId: sector.id,
          params: { type: 'desertion', count: 1 },
        });
      }
    }

    nextBaseStates[sector.id] = {
      ...cur,
      life: {
        ...curLife,
        fund: leftoverFund,
        garrison: nextGarrison,
      },
    };
  }

  return {
    baseStates: nextBaseStates,
    nationFund,
    creditsEarned: split.commanderCreditsEarned,
    warPointsEarned: split.warPointsEarned,
    nationWpEarned,
    baseFundEarned: split.baseFundEarned,
    nationFundEarned: split.nationFundEarned,
    commanderCreditsEarned: split.commanderCreditsEarned,
    upkeepPaid,
    subsidyPaid,
    desertedSectorIds,
    news,
    ledgerEntries,
    pendingSubsidyItems,
    nationFundMonthStart,
    perBaseHistory,
  };
}

/**
 * ITEM 3 helper: daily auto-refill check executed inside `runLifeUpdate`.
 * Recruits +1 ready garrison GEAR paid from `life.fund` when all gates pass.
 */
export function tryAutoRefillBaseGarrison(
  life: BaseLifeState,
  baseType: BaseType,
  isAllied: boolean,
  day: number,
  cfg: BaseLifeConfig,
  extraRecruitPct = 0,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null,
  travelDays = 0,
  baseMonthlyCrShare?: number
): BaseLifeState {
  const autoRefillEnabled =
    typeof life.autoRefill === 'boolean'
      ? life.autoRefill
      : cfg.garrison.autoRefill;
  if (
    !isAllied ||
    !cfg.switches.life ||
    !cfg.switches.garrison ||
    !cfg.switches.economy ||
    !autoRefillEnabled
  ) {
    return life;
  }

  const interval = Math.max(1, Math.floor(cfg.garrison.refillEveryDays));
  const safeDay = Math.max(0, Math.floor(day));
  if (safeDay <= 0 || safeDay % interval !== 0) {
    return life;
  }

  const cap = getBaseGarrisonCap(life, baseType, cfg);
  const currentTotal =
    life.garrison.ready +
    life.garrison.damagedUntil.length +
    getIncomingGarrisonCount(life.garrison);
  if (currentTotal >= cap) {
    return life;
  }

  const basicCap = getBaseUnscaledGarrisonCap(life, baseType, cfg);
  if (currentTotal >= basicCap) {
    let monthlyShare: number;
    if (
      typeof baseMonthlyCrShare === 'number' &&
      Number.isFinite(baseMonthlyCrShare)
    ) {
      monthlyShare = Math.max(0, baseMonthlyCrShare);
    } else {
      const matchingNode = getMapNodes().find((n) => n.baseType === baseType);
      monthlyShare = matchingNode
        ? computeBaseMonthlyCrShare(
            matchingNode,
            {
              faction: 'allied',
              status: 'operational',
              repairMonthsRemaining: 0,
              underAttack: false,
              attackCountdownMonths: 0,
              attackFromSectorId: null,
              life,
            },
            cfg,
            'allied'
          )
        : 0;
    }
    if (
      !canAutoRecruitAboveBasicCap(
        life,
        baseType,
        currentTotal,
        cfg,
        monthlyShare
      )
    ) {
      return life;
    }
  }

  const cost = getEffectiveRecruitCost(
    life,
    baseType,
    cfg,
    extraRecruitPct,
    nationBuffsCfg
  );
  if (life.fund < cost) {
    return life;
  }

  const crewNeeded = Math.max(0, Math.round(cfg.population.crewPerGear));
  const freePeople = getBaseFreePeople(life, baseType, cfg);
  if (freePeople < crewNeeded) {
    return life;
  }

  const safeTravel = Math.max(0, Math.floor(travelDays));
  const nextGarrison =
    safeTravel > 0
      ? addIncomingGarrison(life.garrison, 1, safeDay + safeTravel)
      : {
          ...life.garrison,
          ready: life.garrison.ready + 1,
        };

  return {
    ...life,
    fund: Math.max(0, Math.round(life.fund - cost)),
    garrison: nextGarrison,
  };
}

/**
 * ITEM 3 action: manually recruit +1 garrison GEAR paid by 'base' fund or 'commander' credits.
 * FOE-ECON-1 ITEM 0: non-capital recruits travel from the faction's capital (`incoming`).
 */
export function recruitBaseGarrison(
  pilot: PilotAccount,
  sectorId: string,
  payer: BaseEconomyPayer,
  rawCfg?: Partial<BaseLifeConfig> | null,
  rawNationBuffsCfg?: Partial<NationBuffsConfig> | null,
  rawTravelCfg?: Partial<TravelConfig> | null,
  faction: 'allied' | 'hostile' = 'allied'
): BaseEconomyActionResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  if (!cfg.switches.economy || !cfg.switches.garrison) {
    return { ok: false, reason: 'switch_off' };
  }
  const node = getMapNodeById(sectorId);
  const st = pilot.baseStates?.[sectorId];
  if (!node || !st || st.faction !== faction) {
    return { ok: false, reason: 'not_allied' };
  }
  const life = st.life;
  if (!life) {
    return { ok: false, reason: 'switch_off' };
  }

  const cap = getBaseGarrisonCap(life, node.baseType, cfg);
  const currentTotal =
    life.garrison.ready +
    life.garrison.damagedUntil.length +
    getIncomingGarrisonCount(life.garrison);
  if (currentTotal >= cap) {
    return { ok: false, reason: 'cap_reached' };
  }

  const crewNeeded = Math.max(0, Math.round(cfg.population.crewPerGear));
  if (getBaseFreePeople(life, node.baseType, cfg) < crewNeeded) {
    return { ok: false, reason: 'no_crew' };
  }

  const supportRecruitPct = getSupportRecruitCostPct(
    pilot,
    faction,
    rawNationBuffsCfg
  );
  const cost = getEffectiveRecruitCost(
    life,
    node.baseType,
    cfg,
    supportRecruitPct,
    rawNationBuffsCfg
  );
  if (payer === 'base') {
    if (life.fund < cost) return { ok: false, reason: 'not_enough_money' };
  } else {
    if (pilot.credits < cost) return { ok: false, reason: 'not_enough_money' };
  }

  const travelDays = computeRecruitTravelDays(
    pilot,
    sectorId,
    faction,
    cfg,
    rawTravelCfg
  );
  const today = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const nextGarrison =
    travelDays > 0
      ? addIncomingGarrison(life.garrison, 1, today + travelDays)
      : {
          ...life.garrison,
          ready: life.garrison.ready + 1,
        };

  const nextLife: BaseLifeState = {
    ...life,
    fund: payer === 'base' ? Math.max(0, Math.round(life.fund - cost)) : life.fund,
    garrison: nextGarrison,
  };

  const updatedPilot: PilotAccount = {
    ...pilot,
    credits: payer === 'commander' ? pilot.credits - cost : pilot.credits,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...st,
        life: nextLife,
      },
    },
  };
  const taxRes = applyPurchaseTax(
    updatedPilot,
    cost,
    'base_purchase',
    { baseLife: cfg },
    faction
  );

  return {
    ok: true,
    cost,
    pilot: taxRes.pilot,
  };
}

/**
 * ITEM 3 action: manually hire +1 support GEAR (bounded by barracks supportSlots) paid by 'base' or 'commander'.
 */
export function hireBaseSupport(
  pilot: PilotAccount,
  sectorId: string,
  payer: BaseEconomyPayer,
  rawCfg?: Partial<BaseLifeConfig> | null,
  rawNationBuffsCfg?: Partial<NationBuffsConfig> | null
): BaseEconomyActionResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  if (!cfg.switches.economy || !cfg.switches.garrison) {
    return { ok: false, reason: 'switch_off' };
  }
  const node = getMapNodeById(sectorId);
  const st = pilot.baseStates?.[sectorId];
  if (!node || !st || st.faction !== 'allied') {
    return { ok: false, reason: 'not_allied' };
  }
  const life = st.life;
  if (!life) {
    return { ok: false, reason: 'switch_off' };
  }

  const cap = getBaseSupportCap(life, node.baseType, cfg);
  const currentTotal = life.support.ready + life.support.damagedUntil.length;
  if (currentTotal >= cap) {
    return { ok: false, reason: 'cap_reached' };
  }

  const crewNeeded = Math.max(0, Math.round(cfg.population.crewPerGear));
  if (getBaseFreePeople(life, node.baseType, cfg) < crewNeeded) {
    return { ok: false, reason: 'no_crew' };
  }

  const supportRecruitPct = getSupportRecruitCostPct(
    pilot,
    'allied',
    rawNationBuffsCfg
  );
  const cost = getEffectiveSupportHireCost(
    life,
    node.baseType,
    cfg,
    supportRecruitPct,
    rawNationBuffsCfg
  );
  if (payer === 'base') {
    if (life.fund < cost) return { ok: false, reason: 'not_enough_money' };
  } else {
    if (pilot.credits < cost) return { ok: false, reason: 'not_enough_money' };
  }

  const nextLife: BaseLifeState = {
    ...life,
    fund: payer === 'base' ? Math.max(0, Math.round(life.fund - cost)) : life.fund,
    support: {
      ...life.support,
      ready: life.support.ready + 1,
    },
  };

  const updatedPilot: PilotAccount = {
    ...pilot,
    credits: payer === 'commander' ? pilot.credits - cost : pilot.credits,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...st,
        life: nextLife,
      },
    },
  };
  const taxRes = applyPurchaseTax(
    updatedPilot,
    cost,
    'base_purchase',
    { baseLife: cfg },
    'allied'
  );

  return {
    ok: true,
    cost,
    pilot: taxRes.pilot,
  };
}

/**
 * ITEM 3 action: buy supply in bundles of +10 (`amount10s` bundles) at `buyCostPer10` each, clamped to 100.
 */
export function buyBaseSupply(
  pilot: PilotAccount,
  sectorId: string,
  payer: BaseEconomyPayer,
  amount10s: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  rawNationBuffsCfg?: Partial<NationBuffsConfig> | null,
  faction: 'allied' | 'hostile' = 'allied'
): BaseEconomyActionResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  if (!cfg.switches.economy) {
    return { ok: false, reason: 'switch_off' };
  }
  const bundles = Math.floor(amount10s);
  if (!Number.isFinite(amount10s) || bundles <= 0) {
    return { ok: false, reason: 'invalid_amount' };
  }

  const node = getMapNodeById(sectorId);
  const st = pilot.baseStates?.[sectorId];
  if (!node || !st || st.faction !== faction) {
    return { ok: false, reason: 'not_allied' };
  }
  const life = st.life;
  if (!life) {
    return { ok: false, reason: 'switch_off' };
  }

  const supplyCap = getBaseSupplyCap(life, node.baseType, cfg);
  if (life.supply >= supplyCap) {
    return { ok: false, reason: 'cap_reached' };
  }

  const cost =
    bundles *
    getEffectiveSupplyBundleCost(life, node.baseType, cfg, rawNationBuffsCfg);
  if (payer === 'base') {
    if (life.fund < cost) return { ok: false, reason: 'not_enough_money' };
  } else {
    if (pilot.credits < cost) return { ok: false, reason: 'not_enough_money' };
  }

  const nextSupply = Math.min(
    supplyCap,
    Math.round((life.supply + bundles * 10) * 100) / 100
  );
  const nextLife: BaseLifeState = {
    ...life,
    fund: payer === 'base' ? Math.max(0, Math.round(life.fund - cost)) : life.fund,
    supply: nextSupply,
  };

  const updatedPilot: PilotAccount = {
    ...pilot,
    credits: payer === 'commander' ? pilot.credits - cost : pilot.credits,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...st,
        life: nextLife,
      },
    },
  };
  const taxRes = applyPurchaseTax(
    updatedPilot,
    cost,
    'base_purchase',
    { baseLife: cfg },
    faction
  );

  return {
    ok: true,
    cost,
    pilot: taxRes.pilot,
  };
}

/**
 * ITEM 3 action: one-way transfer from commander credits to pilot.nationFund.
 */
export function transferCommanderCreditsToNation(
  pilot: PilotAccount,
  amount: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  rawNationCfg?: Partial<NationConfig> | null
): BaseEconomyActionResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  if (!cfg.switches.economy) {
    return { ok: false, reason: 'switch_off' };
  }
  const amt = Math.floor(amount);
  if (!Number.isFinite(amount) || amt <= 0) {
    return { ok: false, reason: 'invalid_amount' };
  }
  if (pilot.credits < amt) {
    return { ok: false, reason: 'not_enough_money' };
  }

  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const day = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const nextLedger = appendNationLedger(
    pilot.nationLedger,
    { day, kind: 'deposit', amount: amt },
    nationCfg.ledgerSize
  );

  return {
    ok: true,
    cost: amt,
    pilot: {
      ...pilot,
      credits: pilot.credits - amt,
      nationFund: Math.max(0, Math.round((pilot.nationFund ?? 0) + amt)),
      nationLedger: nextLedger,
    },
  };
}

/**
 * BASE-AID-1: emergency transfer from nation fund (CR & WP) to an allied base.
 */
export function transferNationToBase(
  pilot: PilotAccount,
  sectorId: string,
  cr: number,
  wp: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  rawNationCfg?: Partial<NationConfig> | null,
  rawBaseBuffsCfg?: Partial<BaseBuffsConfig> | null,
  rawNationBuffsCfg?: Partial<NationBuffsConfig> | null
): TransferNationToBaseResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const nationFund = Math.max(0, Math.floor(pilot.nationFund ?? 0));
  const nationWp = Math.max(0, Math.floor(pilot.nationWp ?? 0));
  const maxPct = nationCfg.baseAid?.maxPctOfFund ?? 30;
  const maxCr = Math.floor((nationFund * maxPct) / 100);
  const maxWp = Math.floor((nationWp * maxPct) / 100);

  if (!cfg.switches.economy) {
    return { ok: false, reason: 'switch_off', sentCr: 0, sentWp: 0, maxCr, maxWp };
  }
  const st = pilot.baseStates?.[sectorId];
  if (!st || st.faction !== 'allied' || !st.life) {
    return { ok: false, reason: 'not_allied', sentCr: 0, sentWp: 0, maxCr, maxWp };
  }
  if (!Number.isFinite(cr) || !Number.isFinite(wp)) {
    return {
      ok: false,
      reason: 'invalid_amount',
      sentCr: 0,
      sentWp: 0,
      maxCr,
      maxWp,
    };
  }
  const sendCr = Math.floor(cr);
  const sendWp = Math.floor(wp);
  if (sendCr < 0 || sendWp < 0 || (sendCr === 0 && sendWp === 0)) {
    return {
      ok: false,
      reason: 'invalid_amount',
      sentCr: 0,
      sentWp: 0,
      maxCr,
      maxWp,
    };
  }
  if (sendCr > nationFund || sendWp > nationWp) {
    return { ok: false, reason: 'no_money', sentCr: 0, sentWp: 0, maxCr, maxWp };
  }
  if (sendCr > maxCr || sendWp > maxWp) {
    return { ok: false, reason: 'over_cap', sentCr: 0, sentWp: 0, maxCr, maxWp };
  }

  const day = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const ledgerEntries: NationLedgerEntry[] = [];
  if (sendCr > 0) {
    ledgerEntries.push({
      day,
      kind: 'aid_base',
      amount: -sendCr,
      sectorId,
    });
  }
  if (sendWp > 0) {
    ledgerEntries.push({
      day,
      kind: 'aid_base',
      amount: -sendWp,
      currency: 'wp',
      sectorId,
    });
  }
  const nextLedger = appendNationLedger(
    pilot.nationLedger,
    ledgerEntries,
    nationCfg.ledgerSize
  );

  const newsEntry: WorldNewsEntry = {
    day,
    kind: 'economy',
    sectorId,
    params: { type: 'aid_base', cr: sendCr, wp: sendWp },
  };
  const newsCap = Math.max(0, Math.floor(cfg.newsSize));
  const mergedNews = [...(pilot.worldNews ?? []), newsEntry];
  const nextWorldNews =
    newsCap === 0
      ? []
      : mergedNews.length > newsCap
        ? mergedNews.slice(mergedNews.length - newsCap)
        : mergedNews;

  const frontFundPct = isFrontlineForFaction(pilot, sectorId, 'allied')
    ? getSupportFrontFundPct(pilot, 'allied', rawNationBuffsCfg)
    : 0;
  const creditedCr =
    frontFundPct > 0 ? Math.round(sendCr * (1 + frontFundPct / 100)) : sendCr;
  const creditedWp =
    frontFundPct > 0 ? Math.round(sendWp * (1 + frontFundPct / 100)) : sendWp;

  const nextLife: BaseLifeState = {
    ...st.life,
    fund: Math.max(0, Math.round(st.life.fund + creditedCr)),
    fundWp: Math.max(0, Math.round((st.life.fundWp ?? 0) + creditedWp)),
  };

  const pilotAfterAid: PilotAccount = {
    ...pilot,
    nationFund: Math.max(0, Math.round(nationFund - sendCr)),
    nationWp: Math.max(0, Math.round(nationWp - sendWp)),
    nationLedger: nextLedger,
    worldNews: nextWorldNews,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...st,
        life: nextLife,
      },
    },
  };

  const pilotWithBuff = addBaseBuffEvent(
    pilotAfterAid,
    sectorId,
    { type: 'aid' },
    day,
    rawBaseBuffsCfg as BaseBuffsConfig | null | undefined,
    rawNationCfg,
    rawNationBuffsCfg
  );

  return {
    ok: true,
    sentCr: sendCr,
    sentWp: sendWp,
    maxCr,
    maxWp,
    pilot: pilotWithBuff,
  };
}

// =============================================================================
// FOE-ECON-1: Hostile monthly economy, spending AI, and extension hook
// =============================================================================

export interface EnemySpendHookContext {
  pilot: PilotAccount;
  baseStates: Record<string, BaseRuntimeState>;
  enemyFund: number;
  reservePct: number;
  month: number;
  worldDay: number;
  lifeCfg: BaseLifeConfig;
  nationCfg: NationConfig;
  nodes: readonly SectorDefinition[];
}

export interface EnemySpendHookResult {
  baseStates?: Record<string, BaseRuntimeState>;
  enemyFund?: number;
  spent?: number;
}

export type EnemySpendHook = (
  ctx: EnemySpendHookContext
) => EnemySpendHookResult | void;

const enemySpendHooks: EnemySpendHook[] = [];

/**
 * FOE-ECON-1 ITEM 3: Registers a post-spending hook called after hostile base
 * garrison refill & supply purchases (for PHẦN 2 buildings / BR-18 fleets).
 * Returns an unsubscribe function.
 */
export function registerEnemySpendHook(fn: EnemySpendHook): () => void {
  if (!enemySpendHooks.includes(fn)) {
    enemySpendHooks.push(fn);
  }
  return () => {
    const idx = enemySpendHooks.indexOf(fn);
    if (idx >= 0) enemySpendHooks.splice(idx, 1);
  };
}

export interface MonthlyEnemyEconomyResult {
  pilot: PilotAccount;
  changed: boolean;
  income: number;
  upkeep: number;
  spent: number;
  subsidy: number;
  desertedSectorIds: string[];
}

function stripDoctrineIncomeRows(state: BaseRuntimeState): BaseRuntimeState {
  const rows = state.life?.effectRows;
  if (!rows || rows.length === 0) return state;
  const filtered = rows.filter(
    (r) => !(r.key === 'incomePct' && r.src.startsWith('doctrine:'))
  );
  if (filtered.length === rows.length) return state;
  return {
    ...state,
    life: {
      ...state.life!,
      effectRows: filtered,
    },
  };
}

/**
 * FOE-ECON-1 ITEM 2 + ITEM 3: Monthly hostile economy tick.
 * - Income: every hostile operational base earns `computeBaseLifeMonthlyCredits(..., 'hostile')`
 *   x `incomeMultPct/100` x `(1 + doctrineIncomePct/100)`.
 *   Base share -> `life.fund`; nation + commander shares -> `enemyFaction.fund`.
 * - Upkeep: `computeBaseMonthlyUpkeep` paid from `life.fund`; deficit subsidized
 *   from `enemyFaction.fund` down to leader reserve %; still short -> garrison -1 desertion.
 * - Spending AI (frontline first): (a) garrison refill to cap (respecting reserve & refillMaxPerMonth,
 *   recruits travel from enemy capital via `incoming`); (b) supply bundles until >= `supplyBuyBelow`;
 *   (c) leftover stays in `life.fund`; then calls registered `enemySpendHooks`.
 * - Writes one row into `enemyFaction.fundLedger` (last 20).
 * - Does NOT consume RNG and does NOT touch allied bases or VSS wallets.
 */
export function applyMonthlyEnemyEconomy(
  pilot: PilotAccount,
  preTickBaseStates: Record<string, BaseRuntimeState>,
  month: number,
  worldDay: number,
  rawLifeCfg?: Partial<BaseLifeConfig> | null,
  rawNationCfg?: Partial<NationConfig> | null,
  nodes: readonly SectorDefinition[] = getMapNodes(),
  rawNationBuffsCfg?: Partial<NationBuffsConfig> | null,
  rawTravelCfg?: Partial<TravelConfig> | null,
  tradeExtraBySector?: Record<string, number> | null
): MonthlyEnemyEconomyResult {
  const cfg = sanitizeBaseLifeConfig(rawLifeCfg);
  const nationCfg = sanitizeNationConfig(rawNationCfg);
  const econCfg = nationCfg.enemy.economy;

  if (!cfg.switches.economy || !econCfg?.enabled) {
    return {
      pilot,
      changed: false,
      income: 0,
      upkeep: 0,
      spent: 0,
      subsidy: 0,
      desertedSectorIds: [],
    };
  }

  const safeDay = Math.max(0, Math.floor(worldDay));
  const safeMonth = Math.max(0, Math.floor(month));
  const existingFoe = pilot.enemyFaction;
  let enemyFund = Math.max(
    0,
    Math.round(existingFoe?.fund ?? existingFoe?.fundCr ?? 0)
  );
  const reservePct = getEnemyEconomyReservePct(pilot, nationCfg);
  const doctrineIncomePct = getEnemyDoctrineIncomePct(pilot, nationCfg);
  const incomeMult = Math.max(0, econCfg.incomeMultPct) / 100;
  const doctrineIncomeMult = Math.max(0, 1 + doctrineIncomePct / 100);

  let nextBaseStates: Record<string, BaseRuntimeState> = {
    ...pilot.baseStates,
  };
  let monthIncome = 0;
  let monthUpkeep = 0;
  let monthSubsidy = 0;
  let monthSpent = 0;
  const desertedSectorIds: string[] = [];

  // 1. Income + split (no commander wallet: nation + commander shares -> enemyFund)
  const enemyBaseShareBySector: Record<string, number> = {};
  for (const sector of nodes) {
    const preSt = preTickBaseStates[sector.id];
    if (!preSt || preSt.faction !== 'hostile' || preSt.status !== 'operational') {
      continue;
    }
    const baseNoDoctrine = computeBaseLifeMonthlyCredits(
      sector,
      stripDoctrineIncomeRows(preSt),
      cfg,
      'hostile'
    );
    const jobsTaxIncome =
      sanitizeBaseLifeJobsConfig(cfg.jobs).enabled && preSt.life
        ? getBaseJobsView(preSt.life, sector.baseType, cfg).taxIncome
        : 0;
    const tradeBonus = Math.max(
      0,
      Math.round(tradeExtraBySector?.[sector.id] ?? 0)
    );
    const totalCredits = Math.max(
      0,
      Math.round(baseNoDoctrine * incomeMult * doctrineIncomeMult) +
        jobsTaxIncome +
        tradeBonus
    );
    if (totalCredits <= 0) continue;

    let splitBasePct = cfg.economy.splitBasePct;
    const splitNationPct = cfg.economy.splitNationPct;
    if (preSt.life?.effectRows && preSt.life.effectRows.length > 0) {
      const mods = getBaseModifiers(
        {
          baseType: sector.baseType,
          tier: preSt.life.tier,
          traits: preSt.life.traits,
          buildings: toCompletedBuildingInputs(preSt.life.buildings),
          pop: preSt.life.pop,
          effects: preSt.life.effectRows,
          mkFloor: preSt.life.mkFloor,
          capitalScaled: preSt.life.capitalScaled,
        },
        cfg
      );
      const plus = mods.extra.baseSharePlusPct ?? 0;
      if (plus !== 0) {
        const shift =
          plus > 0
            ? Math.min(splitNationPct, plus)
            : Math.max(-splitBasePct, plus);
        splitBasePct += shift;
      }
    }

    const baseShare = Math.round((totalCredits * splitBasePct) / 100);
    enemyBaseShareBySector[sector.id] = baseShare;
    const nationAndCommanderShare = Math.max(0, totalCredits - baseShare);

    monthIncome += totalCredits;
    enemyFund += nationAndCommanderShare;

    const cur = nextBaseStates[sector.id];
    if (cur && cur.faction === 'hostile' && cur.life && baseShare > 0) {
      nextBaseStates[sector.id] = {
        ...cur,
        life: {
          ...cur.life,
          fund: Math.max(0, Math.round(cur.life.fund + baseShare)),
        },
      };
    }
  }

  // 2. Upkeep + automatic enemy nation subsidy (respecting leader reserve %) + desertion
  const enemyFundReserveFloor = Math.floor((enemyFund * reservePct) / 100);
  for (const sector of nodes) {
    const cur = nextBaseStates[sector.id];
    if (!cur || cur.faction !== 'hostile' || !cur.life) continue;

    let curLife = cur.life;
    const upkeep = computeBaseMonthlyUpkeep(curLife, cfg);
    const campCfgEnemy = sanitizeBaseLifeCampConfig(cfg.camp);
    if (
      curLife.fund < upkeep &&
      campCfgEnemy.enabled &&
      campCfgEnemy.socialFund.enabled &&
      (curLife.socialFund ?? 0) > 0
    ) {
      const availSocial = Math.max(0, Math.round(curLife.socialFund ?? 0));
      const takeSocial = Math.min(availSocial, Math.max(0, upkeep - curLife.fund));
      if (takeSocial > 0) {
        curLife = {
          ...curLife,
          fund: curLife.fund + takeSocial,
          socialFund: Math.max(0, availSocial - takeSocial),
        };
      }
    }
    let leftoverFund = curLife.fund - upkeep;
    let paidForBase = 0;

    if (leftoverFund >= 0) {
      paidForBase = upkeep;
    } else {
      const deficit = Math.abs(leftoverFund);
      const availableForSubsidy = Math.max(0, enemyFund - enemyFundReserveFloor);
      const subsidy = Math.min(deficit, availableForSubsidy);
      enemyFund = Math.max(0, enemyFund - subsidy);
      monthSubsidy += subsidy;
      paidForBase = curLife.fund + subsidy;
      leftoverFund = curLife.fund + subsidy - upkeep;
    }

    monthUpkeep += paidForBase;

    let nextGarrison = curLife.garrison;
    if (leftoverFund < 0) {
      leftoverFund = 0;
      if (curLife.garrison.ready > 0) {
        nextGarrison = {
          ...curLife.garrison,
          ready: curLife.garrison.ready - 1,
        };
        desertedSectorIds.push(sector.id);
      } else if (curLife.garrison.damagedUntil.length > 0) {
        nextGarrison = dropDamagedEntryPair(curLife.garrison, 1);
        desertedSectorIds.push(sector.id);
      }
    }

    nextBaseStates[sector.id] = {
      ...cur,
      life: {
        ...curLife,
        fund: Math.max(0, Math.round(leftoverFund)),
        garrison: nextGarrison,
      },
    };
  }

  // 3. Spending AI — sorted by threat: frontline first, then highest hostile threat (100 - score), then id
  const aiPilotSnapshot: PilotAccount = {
    ...pilot,
    baseStates: nextBaseStates,
  };
  const hostileSectors = nodes
    .filter((sector) => {
      const cur = nextBaseStates[sector.id];
      return Boolean(cur && cur.faction === 'hostile' && cur.life);
    })
    .map((sector) => {
      const life = nextBaseStates[sector.id].life!;
      return {
        sector,
        frontline: isFrontlineForFaction(aiPilotSnapshot, sector.id, 'hostile')
          ? 0
          : 1,
        threat: 100 - life.score,
      };
    })
    .sort((a, b) => {
      if (a.frontline !== b.frontline) return a.frontline - b.frontline;
      if (b.threat !== a.threat) return b.threat - a.threat;
      return a.sector.id.localeCompare(b.sector.id);
    });

  const supportRecruitPct = getSupportRecruitCostPct(
    aiPilotSnapshot,
    'hostile',
    rawNationBuffsCfg
  );
  const maxRefillPerMonth =
    econCfg.refillMaxPerMonth > 0
      ? Math.floor(econCfg.refillMaxPerMonth)
      : Number.MAX_SAFE_INTEGER;
  const crewNeeded = Math.max(0, Math.round(cfg.population.crewPerGear));

  for (const entry of hostileSectors) {
    const sector = entry.sector;
    const cur = nextBaseStates[sector.id];
    if (!cur || !cur.life) continue;
    let life = cur.life;

    // (a) Garrison refill to cap while base fund > reserve
    if (cfg.switches.garrison) {
      const cap = getBaseGarrisonCap(life, sector.baseType, cfg);
      let currentTotal =
        life.garrison.ready +
        life.garrison.damagedUntil.length +
        getIncomingGarrisonCount(life.garrison);
      const cost = getEffectiveRecruitCost(
        life,
        sector.baseType,
        cfg,
        supportRecruitPct,
        rawNationBuffsCfg
      );
      const baseReserve = Math.floor((life.fund * reservePct) / 100);
      const travelDays = computeRecruitTravelDays(
        aiPilotSnapshot,
        sector.id,
        'hostile',
        cfg,
        rawTravelCfg
      );
      let recruited = 0;

      const baseMonthlyShare = computeBaseMonthlyCrShare(
        sector,
        {
          ...cur,
          faction: 'hostile',
          status: 'operational',
          life,
        },
        cfg,
        'hostile'
      );
      while (
        recruited < maxRefillPerMonth &&
        currentTotal < cap &&
        canAutoRecruitAboveBasicCap(
          life,
          sector.baseType,
          currentTotal,
          cfg,
          baseMonthlyShare
        ) &&
        life.fund >= cost &&
        (reservePct === 0 ||
          (life.fund > baseReserve && life.fund - cost >= baseReserve)) &&
        getBaseFreePeople(life, sector.baseType, cfg) >= crewNeeded
      ) {
        const nextGarrison =
          travelDays > 0
            ? addIncomingGarrison(life.garrison, 1, safeDay + travelDays)
            : {
                ...life.garrison,
                ready: life.garrison.ready + 1,
              };
        life = {
          ...life,
          fund: Math.max(0, Math.round(life.fund - cost)),
          garrison: nextGarrison,
        };
        monthSpent += cost;
        recruited += 1;
        currentTotal += 1;
      }
    }

    // (b) Supply: buy bundles (+10 each) until supply >= supplyBuyBelow
    const supplyCap = getBaseSupplyCap(life, sector.baseType, cfg);
    const targetSupply = Math.min(supplyCap, econCfg.supplyBuyBelow);
    const bundleCost = getEffectiveSupplyBundleCost(
      life,
      sector.baseType,
      cfg,
      rawNationBuffsCfg
    );
    while (life.supply < targetSupply && life.fund >= bundleCost) {
      const nextSupply = Math.min(
        supplyCap,
        Math.round((life.supply + 10) * 100) / 100
      );
      if (nextSupply <= life.supply) break;
      life = {
        ...life,
        fund: Math.max(0, Math.round(life.fund - bundleCost)),
        supply: nextSupply,
      };
      monthSpent += bundleCost;
    }

    // (c) Leftover stays in life.fund
    nextBaseStates[sector.id] = {
      ...cur,
      life,
    };
  }

  // 4. Extension hooks (for PHẦN 2 buildings / BR-18 fleets)
  for (const hook of enemySpendHooks) {
    const hookRes = hook({
      pilot: { ...pilot, baseStates: nextBaseStates },
      baseStates: nextBaseStates,
      enemyFund,
      reservePct,
      month: safeMonth,
      worldDay: safeDay,
      lifeCfg: cfg,
      nationCfg,
      nodes,
    });
    if (hookRes?.baseStates) {
      nextBaseStates = hookRes.baseStates;
    }
    if (
      typeof hookRes?.enemyFund === 'number' &&
      Number.isFinite(hookRes.enemyFund)
    ) {
      enemyFund = Math.max(0, Math.round(hookRes.enemyFund));
    }
    if (typeof hookRes?.spent === 'number' && Number.isFinite(hookRes.spent)) {
      monthSpent += Math.max(0, Math.round(hookRes.spent));
    }
  }

  // 5. Write enemyFaction.fund + one ledger row (last 20)
  const baseEnemyFaction =
    existingFoe ??
    initEnemyFactionState({
      seed: pilot.name || 'DEFAULT_WORLD',
      baseStates: nextBaseStates,
      nationCfg,
      month: safeMonth,
    });
  const finalFund = Math.max(0, Math.round(enemyFund));
  const ledgerRow: EnemyFundLedgerEntry = {
    month: safeMonth,
    income: Math.max(0, Math.round(monthIncome)),
    upkeep: Math.max(0, Math.round(monthUpkeep)),
    spent: Math.max(0, Math.round(monthSpent)),
    subsidy: Math.max(0, Math.round(monthSubsidy)),
  };
  const prevLedger = Array.isArray(baseEnemyFaction.fundLedger)
    ? baseEnemyFaction.fundLedger
    : [];
  const existingIdx = prevLedger.findIndex((r) => r.month === safeMonth);
  const mergedLedger =
    existingIdx >= 0
      ? prevLedger.map((r, idx) =>
          idx === existingIdx
            ? {
                month: safeMonth,
                income: r.income + ledgerRow.income,
                upkeep: r.upkeep + ledgerRow.upkeep,
                spent: r.spent + ledgerRow.spent,
                subsidy: r.subsidy + ledgerRow.subsidy,
              }
            : r
        )
      : [...prevLedger, ledgerRow];
  const nextLedger = mergedLedger.slice(-ENEMY_FUND_LEDGER_CAP);

  const nextEnemyFaction = {
    ...baseEnemyFaction,
    fund: finalFund,
    ...(baseEnemyFaction.fundCr !== undefined ? { fundCr: finalFund } : {}),
    fundLedger: nextLedger,
  };

  return {
    pilot: {
      ...pilot,
      baseStates: nextBaseStates,
      enemyFaction: nextEnemyFaction,
    },
    changed: true,
    income: ledgerRow.income,
    upkeep: ledgerRow.upkeep,
    spent: ledgerRow.spent,
    subsidy: ledgerRow.subsidy,
    desertedSectorIds,
  };
}
