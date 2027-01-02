import { getIdMap } from './lifeMemo';
import {
  CORE_BUILDING_IDS,
  DEFAULT_BASE_BUILDINGS,
  getBuildingLevelEffectRows,
  getPrebuiltBuildingsForTier,
} from '../data/baseBuildings';
import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseLifeBuildingDef,
  BaseLifeBuildingState,
  BaseLifeConfig,
  BaseLifeGarrisonState,
  BaseLifeLastJobsGroupEntry,
  BaseLifeLastJobsMonth,
  BaseLifeState,
  BaseLifeTaxMode,
  BaseRuntimeState,
  BaseType,
  BaseTypesConfig,
  BuildingJobGroup,
  PilotAccount,
  SectorDefinition,
} from '../types/game';
import {
  ALL_JOB_GROUPS,
  DEFAULT_BASE_LIFE_JOBS,
  sanitizeBaseLifeConfig,
  sanitizeBaseLifeJobsConfig,
  sanitizeBaseLifeMoodConfig,
} from './baseLifeConfig';
import { getBaseModifiers } from './baseModifiers';
import { getBaseMk, getBaseTypeRow } from './baseTypes';
import { getBaseEffectivePopCap } from './capitalScale';
import { computeTransportCrewsForBaseJobs } from './transportFleets';
import { initEnemyFactionState } from './enemyFaction';
import { sanitizeNationConfig } from './nationConfig';
import { appendNationLedger } from './nationInbox';
import { getPolicyEffectSum } from './nationPolicies';

/**
 * P2-3 ITEM 2: Effect keys that stay active even when a building is stopped
 * due to understaffing ("Thiếu nhân lực": housing and defence remain active).
 */
export const HOUSING_AND_DEFENCE_EFFECT_KEYS: ReadonlySet<string> = new Set([
  // Housing
  'popCapPct',
  'campCapacityPct',
  // Defence / garrison / siege / intel fortifications
  'defPct',
  'shieldPctBoth',
  'siegeShieldMaxPct',
  'siegeShieldRegenPct',
  'siegeHpPlus',
  'siegeHpMaxPct',
  'siegeDamageTakenPct',
  'garrisonCapPlus',
  'garrisonCapPct',
  'supportBarracks',
  'supportSlots',
  'spareGearSlots',
  'raidWarnDaysPlus',
  'raidWarnDays',
  'intelRangePlus',
  'revealHidden',
]);

export interface BaseJobsLifeInput {
  tier?: number;
  pop?: number;
  fund?: number;
  score?: number;
  traits?: readonly string[];
  buildings?: readonly BaseLifeBuildingState[];
  garrison?: BaseLifeGarrisonState;
  support?: BaseLifeGarrisonState;
  effectRows?: BaseLifeState['effectRows'];
  mkFloor?: number;
  capitalScaled?: boolean;
  tax?: Partial<Record<BuildingJobGroup, number>>;
  taxAuto?: Partial<Record<BuildingJobGroup, number>>;
  welfareLevelPct?: number;
  welfareManual?: boolean;
  happiness?: number;
  freelancers?: BaseLifeState['freelancers'];
}

export interface BuildingJobAllocation {
  buildingId: string;
  jobGroup: BuildingJobGroup;
  level: number;
  priority: number;
  jobs: number;
  minStaff: number;
  filled: number;
  ratio: number;
  stopped: boolean;
}

export interface BuildingJobAllocationSummary {
  enabled: boolean;
  maxPop: number;
  workforce: number;
  gearCrews: number;
  transportCrews: number;
  totalJobs: number;
  totalFilled: number;
  unemployed: number;
  unemploymentPct: number;
  staffingRatio: number;
  buildings: BuildingJobAllocation[];
  byBuildingId: Record<string, BuildingJobAllocation>;
  stoppedBuildings: string[];
}

export interface BaseJobGroupView extends BaseLifeLastJobsGroupEntry {
  group: BuildingJobGroup;
  heavyWarn: boolean;
}

export interface BaseJobsView {
  enabled: boolean;
  maxPop: number;
  workforce: number;
  gearCrews: number;
  transportCrews: number;
  totalJobs: number;
  totalFilled: number;
  unemployed: number;
  unemploymentPct: number;
  staffingRatio: number;
  buildings: BuildingJobAllocation[];
  byBuildingId: Record<string, BuildingJobAllocation>;
  stoppedBuildings: string[];
  groups: Record<BuildingJobGroup, BaseJobGroupView>;
  taxIncome: number;
  welfareLevelPct: number;
  welfareCost: number;
  heavyTaxGroups: BuildingJobGroup[];
}

export interface BaseJobsHooks {
  /** P2-6b hook: transport fleet crews deducted from workforce (defaults to 0). */
  transportCrews?: number;
  /** P2-4 hook: output multiplier from morale/policies (defaults to 1). */
  outputMult?: number;
  /** P2-4 hook: base happiness 0..100 for auto tax & welfare (defaults to 50). */
  happiness?: number;
  /** Optional baseTypes config for baseType passive popCapPct. */
  baseTypesCfg?: Partial<BaseTypesConfig> | null;
  /** Optional baseTypeVariant for baseType passive popCapPct. */
  baseTypeVariant?: string;
  /** Optional explicit maxPop override (mainly for tests/simulations). */
  maxPopOverride?: number;
}

export interface SetBaseTaxResult {
  ok: boolean;
  pilot: PilotAccount;
  rate: number;
  heavyWarn: boolean;
}

export interface SetBaseTaxAutoResult {
  ok: boolean;
  pilot: PilotAccount;
  rate: number;
}

export interface SetBaseWelfareResult {
  ok: boolean;
  pilot: PilotAccount;
  welfareLevelPct: number;
}

export interface WelfareEffectResult {
  levelPct: number;
  cancelPct: number;
  penaltyMultiplier: number;
  extraHappiness: number;
}

export interface WelfareCostBreakdown {
  totalCost: number;
  baseCost: number;
  nationCost: number;
}

export interface MonthlyBaseJobsTickResult {
  pilot: PilotAccount;
  basesProcessed: number;
  totalBaseWelfareCost: number;
  totalNationWelfareCost: number;
}

export type PurchaseTaxSource = 'commander_shop' | 'base_purchase';

export interface PurchaseTaxResult {
  pilot: PilotAccount;
  baseCr: number;
  nationCr: number;
}

export interface MonthlyNationInterestResult {
  pilot: PilotAccount;
  alliedInterest: number;
  hostileInterest: number;
}

const MEDICAL_BUILDING_IDS = new Set([
  'tram_y_te',
  'benh_vien',
  'trung_tam_y_te',
]);

const LOGISTICS_BUILDING_IDS = new Set([
  'kho_tiep_te',
  'tram_tiep_te',
  'trung_tam_hau_can',
  'cang_van_tai',
  'mega_transport_hub',
]);

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function getIncomingCount(garrison: BaseLifeGarrisonState | undefined): number {
  if (!garrison || !Array.isArray(garrison.incoming)) return 0;
  let total = 0;
  for (const item of garrison.incoming) {
    if (item && Number.isFinite(item.count) && item.count > 0) {
      total += Math.floor(item.count);
    }
  }
  return total;
}

const CORE_ID_SET: ReadonlySet<string> = new Set(CORE_BUILDING_IDS);

function toCompletedInputs(
  buildings: readonly BaseLifeBuildingState[] | undefined
): Array<{ id: string; level: number; prebuilt?: boolean }> {
  const out: Array<{ id: string; level: number; prebuilt?: boolean }> = [];
  for (const b of buildings ?? []) {
    if (!b || typeof b.id !== 'string') continue;
    const lv = Math.max(0, Math.round(b.level));
    if (lv <= 0) continue;
    out.push({
      id: b.id,
      level: lv,
      ...(typeof b.prebuilt === 'boolean' ? { prebuilt: b.prebuilt } : {}),
    });
  }
  return out;
}

function resolveBuildingJobGroup(def: BaseLifeBuildingDef): BuildingJobGroup {
  if (def.jobGroup) return def.jobGroup;
  if (def.category === 'military') return 'military';
  if (def.category === 'economy') return 'trade';
  return 'service';
}

/**
 * Priority order from P2-3 ITEM 2:
 * core (0) > medical (1) > military (2) > logistics (3) > others (4).
 */
export function getBuildingJobPriority(def: BaseLifeBuildingDef): number {
  if (def.category === 'core' || CORE_ID_SET.has(def.id)) return 0;
  if (MEDICAL_BUILDING_IDS.has(def.id)) return 1;
  if (def.jobGroup === 'military' || def.category === 'military') return 2;
  if (def.category === 'logistics' || LOGISTICS_BUILDING_IDS.has(def.id)) return 3;
  return 4;
}

function getSecurityBandIndexAndKey(
  score: number,
  cfg: BaseLifeConfig
): { index: number; key: string } {
  const bands = cfg.security.bands;
  if (!bands || bands.length === 0) {
    return { index: 0, key: 'rat_an_toan' };
  }
  const safeScore = clamp(Number.isFinite(score) ? score : 0, 0, 100);
  let matchedIndex = 0;
  for (let i = 0; i < bands.length; i++) {
    if (bands[i].min <= safeScore) {
      matchedIndex = i;
    }
  }
  return { index: matchedIndex, key: bands[matchedIndex].key };
}

function isDangerBandOrWorse(score: number, cfg: BaseLifeConfig): boolean {
  const { index, key } = getSecurityBandIndexAndKey(score, cfg);
  return (
    index >= 3 ||
    key === 'nguy_hiem' ||
    key === 'nguy_hiem_cao' ||
    key === 'cang_thang_cao' ||
    key === 'bi_de_doa'
  );
}

function computeHousingPopCapMultPct(
  activeDefs: ReadonlyArray<{ def: BaseLifeBuildingDef; level: number }>,
  baseType: BaseType | undefined,
  hooks?: BaseJobsHooks
): number {
  let popCapMultPct = 100;
  for (const item of activeDefs) {
    const rows = getBuildingLevelEffectRows(item.def, item.level);
    for (const row of rows) {
      if (row.key === 'popCapPct' && Number.isFinite(row.value)) {
        popCapMultPct += row.value;
      }
    }
  }
  if (baseType) {
    const typeRow = getBaseTypeRow(
      baseType,
      hooks?.baseTypesCfg ?? undefined,
      hooks?.baseTypeVariant
    );
    if (typeRow.passiveEffects?.popCapPct) {
      popCapMultPct += typeRow.passiveEffects.popCapPct;
    }
  }
  return Math.max(0, popCapMultPct);
}

/**
 * Pure building job allocation engine (P2-3 ITEM 2).
 * Does NOT call getBaseModifiers, so baseModifiers can call it safely with no recursion.
 */
const buildingMapCache = new WeakMap<
  readonly BaseLifeBuildingDef[],
  Map<string, BaseLifeBuildingDef>
>();

export function computeBuildingJobAllocations(
  life: BaseJobsLifeInput | null | undefined,
  baseType: BaseType = 'outpost',
  rawCfg?: Partial<BaseLifeConfig> | null,
  hooks?: BaseJobsHooks
): BuildingJobAllocationSummary {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const jobsCfg = sanitizeBaseLifeJobsConfig(cfg.jobs);
  const safeLife = life ?? {};

  const catalog =
    cfg.buildings?.catalog && cfg.buildings.catalog.length > 0
      ? cfg.buildings.catalog
      : DEFAULT_BASE_BUILDINGS;
  const buildingMap = getIdMap(buildingMapCache, catalog);

  const tierCount = Math.max(1, cfg.tiers.length);
  const mk = getBaseMk(
    {
      buildings: (safeLife.buildings ?? []).map((b) => ({
        id: b.id,
        level: b.level,
        doneDay: b.doneDay ?? null,
      })),
      ...(safeLife.mkFloor !== undefined ? { mkFloor: safeLife.mkFloor } : {}),
    },
    baseType
  );
  const effectiveTier = Math.max(1, Math.min(Math.min(5, tierCount), mk + 1));
  const isCapital = baseType === 'capital';
  const prebuiltSet = new Set(getPrebuiltBuildingsForTier(effectiveTier, cfg));

  const activeDefs: Array<{
    def: BaseLifeBuildingDef;
    level: number;
    order: number;
  }> = [];

  let orderIdx = 0;
  for (const inst of toCompletedInputs(safeLife.buildings)) {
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

    activeDefs.push({ def, level: effectiveLevel, order: orderIdx++ });
  }

  const popCapMultPct = computeHousingPopCapMultPct(activeDefs, baseType, hooks);
  const maxPop =
    typeof hooks?.maxPopOverride === 'number' &&
    Number.isFinite(hooks.maxPopOverride) &&
    hooks.maxPopOverride > 0
      ? Math.floor(hooks.maxPopOverride)
      : getBaseEffectivePopCap(
          {
            tier: safeLife.tier ?? effectiveTier,
            buildings: [...(safeLife.buildings ?? [])],
            ...(safeLife.mkFloor !== undefined
              ? { mkFloor: safeLife.mkFloor }
              : {}),
            ...(safeLife.capitalScaled !== undefined
              ? { capitalScaled: safeLife.capitalScaled }
              : {}),
          },
          baseType,
          cfg,
          popCapMultPct
        );

  const rawPop =
    typeof safeLife.pop === 'number' && Number.isFinite(safeLife.pop)
      ? Math.max(0, Math.floor(safeLife.pop))
      : 0;
  const totalGears =
    (safeLife.garrison
      ? Math.max(0, safeLife.garrison.ready) +
        safeLife.garrison.damagedUntil.length +
        getIncomingCount(safeLife.garrison)
      : 0) +
    (safeLife.support
      ? Math.max(0, safeLife.support.ready) +
        safeLife.support.damagedUntil.length
      : 0);
  const gearCrews = totalGears * Math.max(0, cfg.population?.crewPerGear ?? 0);
  const transportCrews =
    hooks?.transportCrews !== undefined
      ? Math.max(0, Math.floor(hooks.transportCrews))
      : computeTransportCrewsForBaseJobs(safeLife, baseType, cfg);
  const workforce = Math.max(
    0,
    Math.floor((rawPop * jobsCfg.workforcePct) / 100) - gearCrews - transportCrews
  );

  if (!jobsCfg.enabled) {
    return {
      enabled: false,
      maxPop,
      workforce,
      gearCrews,
      transportCrews,
      totalJobs: 0,
      totalFilled: 0,
      unemployed: workforce,
      unemploymentPct: workforce > 0 ? 100 : 0,
      staffingRatio: 1,
      buildings: [],
      byBuildingId: {},
      stoppedBuildings: [],
    };
  }

  interface DraftAlloc extends BuildingJobAllocation {
    order: number;
  }

  const drafts: DraftAlloc[] = activeDefs.map(({ def, level, order }) => {
    const pct =
      typeof def.jobsPctPerLevel === 'number' &&
      Number.isFinite(def.jobsPctPerLevel) &&
      def.jobsPctPerLevel > 0
        ? def.jobsPctPerLevel
        : 0;
    const jobs =
      pct > 0 ? Math.max(0, Math.floor((pct / 100) * maxPop * level)) : 0;
    const rowMinPct =
      typeof def.minStaffPct === 'number' && Number.isFinite(def.minStaffPct)
        ? clamp(def.minStaffPct, 0, 100)
        : jobsCfg.minStaffPct;
    const minStaff =
      jobs > 0 ? Math.min(jobs, Math.ceil((jobs * rowMinPct) / 100)) : 0;
    return {
      buildingId: def.id,
      jobGroup: resolveBuildingJobGroup(def),
      level,
      priority: getBuildingJobPriority(def),
      jobs,
      minStaff,
      filled: 0,
      ratio: jobs > 0 ? 0 : 1,
      stopped: false,
      order,
    };
  });

  // Pass 1: fill every building up to its minimum staff in priority order.
  const sorted = [...drafts].sort((a, b) =>
    a.priority !== b.priority ? a.priority - b.priority : a.order - b.order
  );

  let remaining = workforce;
  for (const item of sorted) {
    if (item.jobs <= 0) {
      item.filled = 0;
      item.stopped = false;
      item.ratio = 1;
      continue;
    }
    if (remaining >= item.minStaff) {
      item.filled = item.minStaff;
      remaining -= item.minStaff;
      item.stopped = false;
    } else {
      item.filled = 0;
      item.stopped = true;
      item.ratio = 0;
    }
  }

  // Pass 2: distribute remaining workforce proportionally across running buildings.
  const running = sorted.filter((item) => !item.stopped && item.jobs > item.filled);
  let totalExtraNeed = 0;
  for (const item of running) {
    totalExtraNeed += item.jobs - item.filled;
  }
  if (remaining > 0 && totalExtraNeed > 0) {
    const share = Math.min(1, remaining / totalExtraNeed);
    for (const item of running) {
      const cap = item.jobs - item.filled;
      const add = Math.min(cap, Math.floor(cap * share));
      item.filled += add;
      remaining -= add;
    }
    // Distribute integer floor remainder 1-by-1 in priority order.
    if (remaining > 0) {
      for (const item of running) {
        if (remaining <= 0) break;
        const cap = item.jobs - item.filled;
        if (cap <= 0) continue;
        const add = Math.min(cap, remaining);
        item.filled += add;
        remaining -= add;
      }
    }
  }

  let totalJobs = 0;
  let totalFilled = 0;
  const buildings: BuildingJobAllocation[] = [];
  const byBuildingId: Record<string, BuildingJobAllocation> = {};
  const stoppedBuildings: string[] = [];

  for (const item of drafts) {
    if (item.jobs > 0) {
      item.ratio = item.stopped ? 0 : Math.min(1, item.filled / item.jobs);
    } else {
      item.ratio = 1;
    }
    totalJobs += item.jobs;
    totalFilled += item.filled;
    const clean: BuildingJobAllocation = {
      buildingId: item.buildingId,
      jobGroup: item.jobGroup,
      level: item.level,
      priority: item.priority,
      jobs: item.jobs,
      minStaff: item.minStaff,
      filled: item.filled,
      ratio: round2(item.ratio * 100) / 100 === item.ratio ? item.ratio : item.ratio,
      stopped: item.stopped,
    };
    buildings.push(clean);
    byBuildingId[clean.buildingId] = clean;
    if (clean.stopped) {
      stoppedBuildings.push(clean.buildingId);
    }
  }

  const idleFreelancers = Math.max(
    0,
    Math.floor(safeLife.freelancers?.idle ?? 0)
  );
  const unemployed = Math.max(0, workforce - totalFilled) + idleFreelancers;
  const unempDenom = workforce + idleFreelancers;
  const unemploymentPct =
    unempDenom > 0 ? round2((unemployed / unempDenom) * 100) : 0;
  const staffingRatio =
    totalJobs > 0 ? Math.min(1, totalFilled / totalJobs) : 1;

  return {
    enabled: true,
    maxPop,
    workforce,
    gearCrews,
    transportCrews,
    totalJobs,
    totalFilled,
    unemployed,
    unemploymentPct,
    staffingRatio,
    buildings,
    byBuildingId,
    stoppedBuildings,
  };
}

/**
 * P2-3 ITEM 5: Social welfare effect helper for P2-4.
 * - cancelPct = min(100, max(cancelPctAt100 * level/100, policyCancelPct))
 * - penaltyMultiplier = 1 - cancelPct / 100
 * - above 200%: each extra 100% grants extraHappinessPer100Above200
 */
export function computeWelfareEffect(
  levelPct: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  policyCancelPct = 0
): WelfareEffectResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const w = sanitizeBaseLifeJobsConfig(cfg.jobs).welfare;
  const clampedLevel = clamp(
    Number.isFinite(levelPct) ? levelPct : 100,
    0,
    w.maxLevelPct
  );
  const baseCancel = Math.min(100, (w.cancelPctAt100 * clampedLevel) / 100);
  const safePolicyCancel = clamp(
    Number.isFinite(policyCancelPct) ? policyCancelPct : 0,
    0,
    100
  );
  const cancelPct = round2(Math.min(100, Math.max(baseCancel, safePolicyCancel)));
  const penaltyMultiplier = round2(Math.max(0, 1 - cancelPct / 100));
  const extraHappiness =
    clampedLevel > 200
      ? round2(((clampedLevel - 200) / 100) * w.extraHappinessPer100Above200)
      : 0;
  return {
    levelPct: clampedLevel,
    cancelPct,
    penaltyMultiplier,
    extraHappiness,
  };
}

/**
 * P2-3 ITEM 5: Computes monthly social welfare cost and nation/base split.
 */
export function computeWelfareCost(
  unemployed: number,
  levelPct: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  welfareNationPayPct = 0
): WelfareCostBreakdown {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const w = sanitizeBaseLifeJobsConfig(cfg.jobs).welfare;
  const safeUnemployed = Math.max(0, Number.isFinite(unemployed) ? unemployed : 0);
  const safeLevel = clamp(
    Number.isFinite(levelPct) ? levelPct : 100,
    0,
    w.maxLevelPct
  );
  const totalCost =
    safeUnemployed > 0 && safeLevel > 0 && w.costPer1000PerMonth > 0
      ? Math.ceil(
          (safeUnemployed / 1000) * w.costPer1000PerMonth * (safeLevel / 100)
        )
      : 0;
  const safePayPct = clamp(
    Number.isFinite(welfareNationPayPct) ? welfareNationPayPct : 0,
    0,
    100
  );
  const nationCost = Math.round((totalCost * safePayPct) / 100);
  const baseCost = Math.max(0, totalCost - nationCost);
  return { totalCost, baseCost, nationCost };
}

/**
 * P2-3 ITEM 2 + 3: Full jobs, group output, tax, and welfare view for a base.
 */
export function getBaseJobsView(
  life: BaseJobsLifeInput | null | undefined,
  baseType: BaseType = 'outpost',
  rawCfg?: Partial<BaseLifeConfig> | null,
  hooks?: BaseJobsHooks
): BaseJobsView {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const jobsCfg = sanitizeBaseLifeJobsConfig(cfg.jobs);
  const safeLife = life ?? {};
  const alloc = computeBuildingJobAllocations(safeLife, baseType, cfg, hooks);

  const mods = getBaseModifiers(
    {
      baseType,
      baseTypeVariant: hooks?.baseTypeVariant,
      tier: safeLife.tier,
      traits: safeLife.traits,
      buildings: toCompletedInputs(safeLife.buildings),
      allBuildings: safeLife.buildings,
      pop: safeLife.pop,
      garrison: safeLife.garrison,
      support: safeLife.support,
      effects: safeLife.effectRows,
      mkFloor: safeLife.mkFloor,
      capitalScaled: safeLife.capitalScaled,
      jobAllocations: alloc.byBuildingId,
    },
    cfg,
    hooks?.baseTypesCfg ?? undefined
  );

  const moodCfg = sanitizeBaseLifeMoodConfig(cfg.mood);
  const resolvedHappiness =
    typeof hooks?.happiness === 'number' && Number.isFinite(hooks.happiness)
      ? hooks.happiness
      : typeof safeLife.happiness === 'number' && Number.isFinite(safeLife.happiness)
      ? safeLife.happiness
      : moodCfg.startHappiness;
  const moodDefaultMult = !moodCfg.enabled
    ? 1
    : resolvedHappiness < moodCfg.strikeBelow
    ? moodCfg.strikeOutputPct / 100
    : resolvedHappiness >= moodCfg.enthusiasmAbove
    ? moodCfg.enthusiasmOutputPct / 100
    : 1;
  const outputMult =
    typeof hooks?.outputMult === 'number' &&
    Number.isFinite(hooks.outputMult) &&
    hooks.outputMult >= 0
      ? hooks.outputMult
      : moodDefaultMult;
  const taxOutputPct = mods.extra.taxOutputPct ?? 0;
  const industryBonus = mods.extra.industryOutputPct ?? 0;
  const buildingOutputPct = mods.extra.buildingOutput ?? 0;
  const buildingOutputMult =
    buildingOutputPct < 0
      ? Math.max(0.1, 1 + buildingOutputPct / 100)
      : Math.max(0, 1 + buildingOutputPct / 100);

  const jobsByGroup: Record<BuildingJobGroup, number> = {
    mining: 0,
    industry: 0,
    trade: 0,
    service: 0,
    leisure: 0,
    research: 0,
    military: 0,
  };
  const filledByGroup: Record<BuildingJobGroup, number> = {
    mining: 0,
    industry: 0,
    trade: 0,
    service: 0,
    leisure: 0,
    research: 0,
    military: 0,
  };
  for (const b of alloc.buildings) {
    jobsByGroup[b.jobGroup] += b.jobs;
    filledByGroup[b.jobGroup] += b.filled;
  }

  const groups = {} as Record<BuildingJobGroup, BaseJobGroupView>;
  const heavyTaxGroups: BuildingJobGroup[] = [];
  let rawTaxSum = 0;

  for (const g of ALL_JOB_GROUPS) {
    const manualVal = safeLife.tax?.[g];
    const isManual =
      typeof manualVal === 'number' && Number.isFinite(manualVal);
    const mode: BaseLifeTaxMode = isManual ? 'manual' : 'auto';
    const rate = isManual
      ? clamp(manualVal, jobsCfg.localTaxMin, jobsCfg.localTaxMax)
      : clamp(
          safeLife.taxAuto?.[g] ?? jobsCfg.nationalTaxPct[g],
          jobsCfg.autoTaxMin,
          jobsCfg.autoTaxMax
        );
    const heavyWarn = mode === 'manual' && rate > jobsCfg.heavyTaxWarnPct;
    if (heavyWarn) heavyTaxGroups.push(g);

    const groupBonus =
      (mods.extra[`groupOutputPct.${g}`] ?? 0) +
      (g === 'industry' ? industryBonus : 0);
    const output = alloc.enabled
      ? (filledByGroup[g] / 1000) *
        jobsCfg.outputPer1000[g] *
        Math.max(0, 1 + groupBonus / 100) *
        buildingOutputMult *
        outputMult
      : 0;
    const rawTax = output * (rate / 100);
    rawTaxSum += rawTax;

    groups[g] = {
      group: g,
      jobs: jobsByGroup[g],
      filled: filledByGroup[g],
      output: round2(output),
      rate,
      mode,
      tax: alloc.enabled
        ? Math.max(0, Math.floor(rawTax * Math.max(0, 1 + taxOutputPct / 100)))
        : 0,
      heavyWarn,
    };
  }

  const taxIncome = alloc.enabled
    ? Math.max(0, Math.floor(rawTaxSum * Math.max(0, 1 + taxOutputPct / 100)))
    : 0;

  const eventWelfareOverride =
    typeof mods.extra.welfareLevel === 'number' &&
    Number.isFinite(mods.extra.welfareLevel) &&
    mods.extra.welfareLevel > 0
      ? mods.extra.welfareLevel
      : undefined;
  const baseWelfarePct =
    typeof safeLife.welfareLevelPct === 'number' &&
    Number.isFinite(safeLife.welfareLevelPct)
      ? safeLife.welfareLevelPct
      : 100;
  const welfareLevelPct = clamp(
    eventWelfareOverride !== undefined
      ? Math.max(baseWelfarePct, eventWelfareOverride)
      : baseWelfarePct,
    0,
    Math.max(jobsCfg.welfare.maxLevelPct, eventWelfareOverride ?? 0)
  );
  const welfareCost = alloc.enabled
    ? computeWelfareCost(alloc.unemployed, welfareLevelPct, cfg, 0).totalCost
    : 0;

  return {
    ...alloc,
    groups,
    taxIncome,
    welfareLevelPct,
    welfareCost,
    heavyTaxGroups,
  };
}

/**
 * P2-3 ITEM 2: Returns staffing state for a single building on a sector or BaseLifeState.
 */
export function getBuildingStaffing(
  sectorOrLife:
    | BaseLifeState
    | BaseRuntimeState
    | { life?: BaseLifeState; baseType?: BaseType; id?: string }
    | null
    | undefined,
  buildingId: string,
  rawCfg?: Partial<BaseLifeConfig> | null,
  baseType?: BaseType,
  hooks?: BaseJobsHooks
): BuildingJobAllocation | null {
  if (!sectorOrLife || typeof buildingId !== 'string') return null;
  let life: BaseJobsLifeInput | undefined;
  let resolvedType: BaseType | undefined = baseType;

  if ('life' in sectorOrLife && sectorOrLife.life) {
    life = sectorOrLife.life;
    if (!resolvedType && 'baseType' in sectorOrLife && sectorOrLife.baseType) {
      resolvedType = sectorOrLife.baseType;
    }
    if (!resolvedType && 'id' in sectorOrLife && typeof sectorOrLife.id === 'string') {
      resolvedType = getMapNodeById(sectorOrLife.id)?.baseType;
    }
  } else if ('buildings' in sectorOrLife) {
    life = sectorOrLife as BaseLifeState;
  }

  if (!life) return null;
  const alloc = computeBuildingJobAllocations(
    life,
    resolvedType ?? (life.tier && life.tier >= 5 ? 'capital' : 'outpost'),
    rawCfg,
    hooks
  );
  if (!alloc.enabled) {
    const inst = (life.buildings ?? []).find((b) => b.id === buildingId);
    if (!inst) return null;
    const cfg = sanitizeBaseLifeConfig(rawCfg);
    const def = (cfg.buildings.catalog ?? DEFAULT_BASE_BUILDINGS).find(
      (b) => b.id === buildingId
    );
    return {
      buildingId,
      jobGroup: def ? resolveBuildingJobGroup(def) : 'service',
      level: Math.max(0, Math.round(inst.level)),
      priority: def ? getBuildingJobPriority(def) : 4,
      jobs: 0,
      minStaff: 0,
      filled: 0,
      ratio: 1,
      stopped: false,
    };
  }
  return alloc.byBuildingId[buildingId] ?? null;
}

/**
 * P2-3 ITEM 2: Returns overall staffing ratio (0..1) for a base.
 * Used as the default staffing hook for nanoMaterial production.
 * Returns 1 when jobs.enabled is false or totalJobs is 0.
 */
export function getBaseStaffingRatio(
  life: BaseJobsLifeInput | null | undefined,
  baseType: BaseType = 'outpost',
  rawCfg?: Partial<BaseLifeConfig> | null,
  hooks?: BaseJobsHooks
): number {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const jobsCfg = sanitizeBaseLifeJobsConfig(cfg.jobs);
  if (!jobsCfg.enabled || !life) return 1;
  return computeBuildingJobAllocations(life, baseType, cfg, hooks).staffingRatio;
}

/**
 * P2-3 ITEM 4: Sets a manual local tax rate for one job group on a base.
 */
export function setBaseTax(
  pilot: PilotAccount,
  sectorId: string,
  group: BuildingJobGroup,
  rate: number,
  rawCfg?: Partial<BaseLifeConfig> | null
): SetBaseTaxResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const jobsCfg = sanitizeBaseLifeJobsConfig(cfg.jobs);
  const st = pilot.baseStates?.[sectorId];
  if (!st || !st.life || !ALL_JOB_GROUPS.includes(group)) {
    return { ok: false, pilot, rate: 0, heavyWarn: false };
  }
  const safeRate = clamp(
    Number.isFinite(rate) ? Math.round(rate) : jobsCfg.nationalTaxPct[group],
    jobsCfg.localTaxMin,
    jobsCfg.localTaxMax
  );
  const heavyWarn = safeRate > jobsCfg.heavyTaxWarnPct;
  const nextLife: BaseLifeState = {
    ...st.life,
    tax: {
      ...(st.life.tax ?? {}),
      [group]: safeRate,
    },
  };
  return {
    ok: true,
    pilot: {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [sectorId]: {
          ...st,
          life: nextLife,
        },
      },
    },
    rate: safeRate,
    heavyWarn,
  };
}

/**
 * P2-3 ITEM 4: Switches one job group on a base back to government auto tax mode.
 */
export function setBaseTaxAuto(
  pilot: PilotAccount,
  sectorId: string,
  group: BuildingJobGroup,
  rawCfg?: Partial<BaseLifeConfig> | null
): SetBaseTaxAutoResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const jobsCfg = sanitizeBaseLifeJobsConfig(cfg.jobs);
  const st = pilot.baseStates?.[sectorId];
  if (!st || !st.life || !ALL_JOB_GROUPS.includes(group)) {
    return { ok: false, pilot, rate: 0 };
  }
  const nextManualTax: Partial<Record<BuildingJobGroup, number>> = {
    ...(st.life.tax ?? {}),
  };
  delete nextManualTax[group];
  const autoRate = clamp(
    st.life.taxAuto?.[group] ?? jobsCfg.nationalTaxPct[group],
    jobsCfg.autoTaxMin,
    jobsCfg.autoTaxMax
  );
  const nextTaxAuto: Partial<Record<BuildingJobGroup, number>> = {
    ...(st.life.taxAuto ?? {}),
    [group]: autoRate,
  };
  const hasManual = Object.keys(nextManualTax).length > 0;
  const nextLife: BaseLifeState = {
    ...st.life,
    ...(hasManual ? { tax: nextManualTax } : { tax: undefined }),
    taxAuto: nextTaxAuto,
  };
  if (!hasManual) {
    delete nextLife.tax;
  }
  return {
    ok: true,
    pilot: {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [sectorId]: {
          ...st,
          life: nextLife,
        },
      },
    },
    rate: autoRate,
  };
}

/**
 * P2-3 ITEM 4: Monthly government auto-tax step for one base.
 * - happiness < autoLowerBelowHappiness -> highest auto group -step
 * - happiness > autoRaiseAboveHappiness && fund < fundTargetMonths * upkeep -> lowest auto group +step
 * - security band Nguy hiểm or worse -> all auto groups <= autoTaxMin + step
 * - Always clamped to [autoTaxMin, autoTaxMax] (never exceeds autoTaxMax = 30).
 */
export function stepBaseAutoTaxForMonth(
  life: Pick<BaseLifeState, 'fund' | 'score' | 'tax' | 'taxAuto'>,
  rawCfg?: Partial<BaseLifeConfig> | null,
  monthlyUpkeep = 0,
  hooks?: Pick<BaseJobsHooks, 'happiness'>
): Partial<Record<BuildingJobGroup, number>> {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const jobsCfg = sanitizeBaseLifeJobsConfig(cfg.jobs);
  const happiness =
    typeof hooks?.happiness === 'number' && Number.isFinite(hooks.happiness)
      ? hooks.happiness
      : 50;
  const safeUpkeep = Math.max(0, Number.isFinite(monthlyUpkeep) ? monthlyUpkeep : 0);
  const step = Math.max(0, jobsCfg.autoStepPerMonth);

  const nextAuto: Partial<Record<BuildingJobGroup, number>> = {};
  const autoGroups: BuildingJobGroup[] = [];

  for (const g of ALL_JOB_GROUPS) {
    const isManual =
      life.tax &&
      typeof life.tax[g] === 'number' &&
      Number.isFinite(life.tax[g]);
    const currentAuto = clamp(
      life.taxAuto?.[g] ?? jobsCfg.nationalTaxPct[g],
      jobsCfg.autoTaxMin,
      jobsCfg.autoTaxMax
    );
    nextAuto[g] = currentAuto;
    if (!isManual) {
      autoGroups.push(g);
    }
  }

  if (autoGroups.length > 0 && step > 0) {
    if (happiness < jobsCfg.autoLowerBelowHappiness) {
      let target = autoGroups[0];
      for (const g of autoGroups) {
        if ((nextAuto[g] ?? 0) > (nextAuto[target] ?? 0)) {
          target = g;
        }
      }
      nextAuto[target] = clamp(
        (nextAuto[target] ?? 0) - step,
        jobsCfg.autoTaxMin,
        jobsCfg.autoTaxMax
      );
    } else if (
      happiness > jobsCfg.autoRaiseAboveHappiness &&
      life.fund < jobsCfg.fundTargetMonths * safeUpkeep
    ) {
      let target = autoGroups[0];
      for (const g of autoGroups) {
        if ((nextAuto[g] ?? 0) < (nextAuto[target] ?? 0)) {
          target = g;
        }
      }
      nextAuto[target] = clamp(
        (nextAuto[target] ?? 0) + step,
        jobsCfg.autoTaxMin,
        jobsCfg.autoTaxMax
      );
    }
  }

  if (isDangerBandOrWorse(life.score, cfg)) {
    const dangerCap = Math.min(
      jobsCfg.autoTaxMax,
      jobsCfg.autoTaxMin + step
    );
    for (const g of autoGroups) {
      nextAuto[g] = clamp(
        Math.min(nextAuto[g] ?? dangerCap, dangerCap),
        jobsCfg.autoTaxMin,
        jobsCfg.autoTaxMax
      );
    }
  }

  return nextAuto;
}

/**
 * P2-3 ITEM 5: Sets manual social welfare level (0..maxLevelPct) on a base.
 */
export function setBaseWelfare(
  pilot: PilotAccount,
  sectorId: string,
  pct: number,
  rawCfg?: Partial<BaseLifeConfig> | null
): SetBaseWelfareResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const w = sanitizeBaseLifeJobsConfig(cfg.jobs).welfare;
  const st = pilot.baseStates?.[sectorId];
  if (!st || !st.life) {
    return { ok: false, pilot, welfareLevelPct: 100 };
  }
  const safePct = clamp(
    Number.isFinite(pct) ? Math.round(pct) : 100,
    0,
    w.maxLevelPct
  );
  return {
    ok: true,
    pilot: {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [sectorId]: {
          ...st,
          life: {
            ...st.life,
            welfareLevelPct: safePct,
            welfareManual: true,
          },
        },
      },
    },
    welfareLevelPct: safePct,
  };
}

/**
 * P2-3 ITEM 5: Switches social welfare on a base back to government auto mode.
 */
export function setBaseWelfareAuto(
  pilot: PilotAccount,
  sectorId: string,
  rawCfg?: Partial<BaseLifeConfig> | null
): SetBaseWelfareResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const w = sanitizeBaseLifeJobsConfig(cfg.jobs).welfare;
  const st = pilot.baseStates?.[sectorId];
  if (!st || !st.life) {
    return { ok: false, pilot, welfareLevelPct: 100 };
  }
  const current = clamp(
    st.life.welfareLevelPct ?? 100,
    0,
    w.maxLevelPct
  );
  const nextLife: BaseLifeState = {
    ...st.life,
    welfareLevelPct: current,
  };
  delete nextLife.welfareManual;
  return {
    ok: true,
    pilot: {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [sectorId]: {
          ...st,
          life: nextLife,
        },
      },
    },
    welfareLevelPct: current,
  };
}

/**
 * P2-3 ITEM 5: Government auto welfare level step for a base.
 * - happiness < 40 && fund >= fundTargetMonths * upkeep -> raise to 200
 * - happiness >= 60 -> back to 100
 */
export function stepBaseWelfareAutoLevel(
  life: Pick<BaseLifeState, 'fund' | 'welfareLevelPct' | 'welfareManual'>,
  rawCfg?: Partial<BaseLifeConfig> | null,
  monthlyUpkeep = 0,
  happiness = 50
): number {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const jobsCfg = sanitizeBaseLifeJobsConfig(cfg.jobs);
  const maxPct = jobsCfg.welfare.maxLevelPct;
  const current = clamp(
    typeof life.welfareLevelPct === 'number' &&
      Number.isFinite(life.welfareLevelPct)
      ? life.welfareLevelPct
      : 100,
    0,
    maxPct
  );
  if (life.welfareManual) return current;
  const safeUpkeep = Math.max(0, Number.isFinite(monthlyUpkeep) ? monthlyUpkeep : 0);
  if (
    happiness < jobsCfg.autoLowerBelowHappiness &&
    life.fund >= jobsCfg.fundTargetMonths * safeUpkeep
  ) {
    return Math.min(maxPct, 200);
  }
  if (happiness >= 60) {
    return Math.min(maxPct, 100);
  }
  return current;
}

export function estimateBaseMonthlyUpkeep(
  life: BaseLifeState,
  cfg: BaseLifeConfig
): number {
  const gears =
    Math.max(0, life.garrison.ready) +
    life.garrison.damagedUntil.length +
    Math.max(0, life.support.ready) +
    life.support.damagedUntil.length;
  return gears * Math.max(0, cfg.garrison.upkeepPerGearMonth);
}

/**
 * P2-3 ITEM 4 + 5 + 7: Monthly jobs tick for BOTH allied and hostile operational bases.
 * - Runs government auto-tax step
 * - Runs government auto-welfare step
 * - Computes jobs/output/tax view & welfare cost (respecting an_sinh_xa_hoi policy)
 * - Deducts welfare cost from base fund (+ nation/enemy fund share) with 'welfare' ledger
 * - Saves lastJobsMonth snapshot on every operational allied & hostile base
 */
export function applyMonthlyBaseJobsTick(
  pilot: PilotAccount,
  month: number,
  worldDay: number,
  adminCfg?: Partial<AdminConfig> | null,
  nodes: readonly SectorDefinition[] = getMapNodes(),
  hooksBySector?: Record<string, BaseJobsHooks>
): MonthlyBaseJobsTickResult {
  const cfg = sanitizeBaseLifeConfig(adminCfg?.baseLife);
  const jobsCfg = sanitizeBaseLifeJobsConfig(cfg.jobs);
  if (!jobsCfg.enabled) {
    return {
      pilot,
      basesProcessed: 0,
      totalBaseWelfareCost: 0,
      totalNationWelfareCost: 0,
    };
  }

  const nationCfg = sanitizeNationConfig(adminCfg?.nation);
  const safeDay = Math.max(0, Math.floor(worldDay));
  const safeMonth = Math.max(1, Math.floor(month));

  const alliedNationPayPct = clamp(
    getPolicyEffectSum(pilot, 'allied', 'welfareNationPayPct', nationCfg),
    0,
    100
  );
  const hostileNationPayPct = clamp(
    getPolicyEffectSum(pilot, 'hostile', 'welfareNationPayPct', nationCfg),
    0,
    100
  );

  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...(pilot.baseStates ?? {}),
  };
  let nextNationFund = Math.max(0, Math.round(pilot.nationFund ?? 0));
  let nextNationLedger = pilot.nationLedger ?? [];
  let nextEnemyFaction = pilot.enemyFaction;
  let enemyFund = Math.max(
    0,
    Math.round(nextEnemyFaction?.fund ?? nextEnemyFaction?.fundCr ?? 0)
  );
  let enemyFundChanged = false;

  let basesProcessed = 0;
  let totalBaseWelfareCost = 0;
  let totalNationWelfareCost = 0;

  for (const sector of nodes) {
    const st = nextBaseStates[sector.id];
    if (
      !st ||
      (st.faction !== 'allied' && st.faction !== 'hostile') ||
      st.status !== 'operational' ||
      !st.life
    ) {
      continue;
    }

    const sectorHooks = hooksBySector?.[sector.id];
    const upkeep = estimateBaseMonthlyUpkeep(st.life, cfg);
    const moodCfg = sanitizeBaseLifeMoodConfig(cfg.mood);
    const happiness =
      sectorHooks?.happiness ??
      (moodCfg.enabled
        ? typeof st.life.happiness === 'number' && Number.isFinite(st.life.happiness)
          ? st.life.happiness
          : moodCfg.startHappiness
        : 50);

    // 1. Government auto-tax step
    const nextTaxAuto = stepBaseAutoTaxForMonth(st.life, cfg, upkeep, {
      happiness,
    });
    // 2. Government auto-welfare step
    const nextWelfareLevelPct = stepBaseWelfareAutoLevel(
      st.life,
      cfg,
      upkeep,
      happiness
    );

    const draftLife: BaseLifeState = {
      ...st.life,
      taxAuto: nextTaxAuto,
      welfareLevelPct: nextWelfareLevelPct,
    };

    const view = getBaseJobsView(draftLife, sector.baseType, cfg, {
      ...sectorHooks,
      happiness,
    });

    const payPct =
      st.faction === 'allied' ? alliedNationPayPct : hostileNationPayPct;
    const wCost = computeWelfareCost(
      view.unemployed,
      nextWelfareLevelPct,
      cfg,
      payPct
    );

    let nextFund = draftLife.fund;
    if (wCost.baseCost > 0) {
      nextFund = Math.max(0, Math.round(nextFund - wCost.baseCost));
      totalBaseWelfareCost += wCost.baseCost;
    }
    if (wCost.nationCost > 0) {
      totalNationWelfareCost += wCost.nationCost;
      if (st.faction === 'allied') {
        nextNationFund = Math.max(0, Math.round(nextNationFund - wCost.nationCost));
        nextNationLedger = appendNationLedger(
          nextNationLedger,
          {
            day: safeDay,
            kind: 'welfare',
            amount: -wCost.nationCost,
            sectorId: sector.id,
            ...(wCost.baseCost > 0 ? { baseCr: wCost.baseCost } : {}),
            monthIndex: safeMonth,
          },
          nationCfg.ledgerSize
        );
      } else {
        enemyFund = Math.max(0, Math.round(enemyFund - wCost.nationCost));
        enemyFundChanged = true;
      }
    }

    const groupsSnapshot = {} as Record<
      BuildingJobGroup,
      BaseLifeLastJobsGroupEntry
    >;
    for (const g of ALL_JOB_GROUPS) {
      const gv = view.groups[g];
      groupsSnapshot[g] = {
        jobs: gv.jobs,
        filled: gv.filled,
        output: gv.output,
        rate: gv.rate,
        mode: gv.mode,
        tax: gv.tax,
      };
    }

    const lastJobsMonth: BaseLifeLastJobsMonth = {
      workforce: view.workforce,
      unemploymentPct: view.unemploymentPct,
      stoppedBuildings: [...view.stoppedBuildings],
      groups: groupsSnapshot,
      taxIncome: view.taxIncome,
      welfareCost: wCost.baseCost,
      month: safeMonth,
    };

    nextBaseStates[sector.id] = {
      ...st,
      life: {
        ...draftLife,
        fund: nextFund,
        lastJobsMonth,
      },
    };
    basesProcessed += 1;
  }

  let nextPilot: PilotAccount = {
    ...pilot,
    baseStates: nextBaseStates,
    nationFund: nextNationFund,
    nationLedger: nextNationLedger,
  };

  if (enemyFundChanged) {
    const ensuredFoe =
      nextEnemyFaction ??
      initEnemyFactionState({
        seed: pilot.name || 'DEFAULT_WORLD',
        baseStates: nextBaseStates,
        nationCfg,
        month: safeMonth,
      });
    nextPilot = {
      ...nextPilot,
      enemyFaction: {
        ...ensuredFoe,
        fund: enemyFund,
        ...(ensuredFoe.fundCr !== undefined ? { fundCr: enemyFund } : {}),
      },
    };
  }

  return {
    pilot: nextPilot,
    basesProcessed,
    totalBaseWelfareCost,
    totalNationWelfareCost,
  };
}

function findFactionCapitalSectorId(
  pilot: Pick<PilotAccount, 'baseStates'>,
  faction: 'allied' | 'hostile',
  nodes: readonly SectorDefinition[] = getMapNodes()
): string | null {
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
  return null;
}

/**
 * P2-3 ITEM 6: Purchase tax (taken OUT of the price, buyer pays the exact same).
 * - 'commander_shop': capital base fund += price * (basePct + capital marketTaxPct)/100,
 *   nation fund += price * nationPct/100, ledger 'purchase_tax' merged per day.
 * - 'base_purchase' (recruit, supply, support): sends ONLY nationPct.
 */
export function applyPurchaseTax(
  pilot: PilotAccount,
  price: number,
  source: PurchaseTaxSource,
  adminCfg?: Partial<AdminConfig> | null,
  faction: 'allied' | 'hostile' = 'allied',
  worldDay?: number,
  nodes: readonly SectorDefinition[] = getMapNodes()
): PurchaseTaxResult {
  const cfg = sanitizeBaseLifeConfig(adminCfg?.baseLife);
  const jobsCfg = sanitizeBaseLifeJobsConfig(cfg.jobs);
  if (!jobsCfg.enabled || !Number.isFinite(price) || price <= 0) {
    return { pilot, baseCr: 0, nationCr: 0 };
  }

  const nationCfg = sanitizeNationConfig(adminCfg?.nation);
  const safeDay = Math.max(
    0,
    Math.floor(worldDay ?? pilot.worldClock?.worldDay ?? 0)
  );
  const safePrice = Math.max(0, price);

  if (source === 'base_purchase') {
    const nationCr = Math.round(
      (safePrice * Math.max(0, jobsCfg.purchaseTax.nationPct)) / 100
    );
    if (nationCr <= 0) {
      return { pilot, baseCr: 0, nationCr: 0 };
    }
    if (faction === 'allied') {
      return {
        pilot: {
          ...pilot,
          nationFund: Math.max(0, Math.round((pilot.nationFund ?? 0) + nationCr)),
          nationLedger: appendNationLedger(
            pilot.nationLedger,
            {
              day: safeDay,
              kind: 'purchase_tax',
              amount: nationCr,
              count: 1,
            },
            nationCfg.ledgerSize
          ),
        },
        baseCr: 0,
        nationCr,
      };
    }
    const foe =
      pilot.enemyFaction ??
      initEnemyFactionState({
        seed: pilot.name || 'DEFAULT_WORLD',
        baseStates: pilot.baseStates,
        nationCfg,
      });
    const nextFoeFund = Math.max(
      0,
      Math.round((foe.fund ?? foe.fundCr ?? 0) + nationCr)
    );
    return {
      pilot: {
        ...pilot,
        enemyFaction: {
          ...foe,
          fund: nextFoeFund,
          ...(foe.fundCr !== undefined ? { fundCr: nextFoeFund } : {}),
        },
      },
      baseCr: 0,
      nationCr,
    };
  }

  // source === 'commander_shop'
  const capitalId = findFactionCapitalSectorId(pilot, 'allied', nodes);
  const capitalState = capitalId ? pilot.baseStates?.[capitalId] : undefined;
  let capitalMarketTaxPct = 0;
  if (capitalState?.life) {
    const mods = getBaseModifiers(
      {
        baseType: 'capital',
        tier: capitalState.life.tier,
        traits: capitalState.life.traits,
        buildings: toCompletedInputs(capitalState.life.buildings),
        allBuildings: capitalState.life.buildings,
        pop: capitalState.life.pop,
        garrison: capitalState.life.garrison,
        support: capitalState.life.support,
        effects: capitalState.life.effectRows,
        mkFloor: capitalState.life.mkFloor,
        capitalScaled: capitalState.life.capitalScaled,
      },
      cfg
    );
    capitalMarketTaxPct = Math.max(0, mods.extra.marketTaxPct ?? 0);
  }

  const baseRate = Math.max(
    0,
    jobsCfg.purchaseTax.basePct + capitalMarketTaxPct
  );
  const nationRate = Math.max(0, jobsCfg.purchaseTax.nationPct);
  const baseCr = capitalState?.life
    ? Math.round((safePrice * baseRate) / 100)
    : 0;
  const nationCr = Math.round((safePrice * nationRate) / 100);

  if (baseCr <= 0 && nationCr <= 0) {
    return { pilot, baseCr: 0, nationCr: 0 };
  }

  let nextBaseStates = pilot.baseStates;
  if (capitalId && capitalState?.life && baseCr > 0) {
    nextBaseStates = {
      ...(pilot.baseStates ?? {}),
      [capitalId]: {
        ...capitalState,
        life: {
          ...capitalState.life,
          fund: Math.max(0, Math.round(capitalState.life.fund + baseCr)),
        },
      },
    };
  }

  const nextNationFund = Math.max(
    0,
    Math.round((pilot.nationFund ?? 0) + nationCr)
  );
  const nextNationLedger = appendNationLedger(
    pilot.nationLedger,
    {
      day: safeDay,
      kind: 'purchase_tax',
      amount: nationCr,
      ...(baseCr > 0 ? { baseCr } : {}),
      ...(capitalId ? { sectorId: capitalId } : {}),
      count: 1,
    },
    nationCfg.ledgerSize
  );

  return {
    pilot: {
      ...pilot,
      baseStates: nextBaseStates,
      nationFund: nextNationFund,
      nationLedger: nextNationLedger,
    },
    baseCr,
    nationCr,
  };
}

/**
 * P2-3 ITEM 6: Monthly nation interest for BOTH allied and hostile factions.
 * nation fund += floor(fund * max(nationInterestPct over own operational bases) / 100).
 */
export function applyMonthlyNationInterest(
  pilot: PilotAccount,
  worldDay: number,
  adminCfg?: Partial<AdminConfig> | null,
  nodes: readonly SectorDefinition[] = getMapNodes()
): MonthlyNationInterestResult {
  const cfg = sanitizeBaseLifeConfig(adminCfg?.baseLife);
  const jobsCfg = sanitizeBaseLifeJobsConfig(cfg.jobs);
  if (!jobsCfg.enabled || !jobsCfg.nationInterestEnabled) {
    return { pilot, alliedInterest: 0, hostileInterest: 0 };
  }

  const nationCfg = sanitizeNationConfig(adminCfg?.nation);
  const safeDay = Math.max(0, Math.floor(worldDay));

  let maxAlliedPct = 0;
  let maxHostilePct = 0;

  for (const sector of nodes) {
    const st = pilot.baseStates?.[sector.id];
    if (
      !st ||
      (st.faction !== 'allied' && st.faction !== 'hostile') ||
      st.status !== 'operational' ||
      !st.life
    ) {
      continue;
    }
    const mods = getBaseModifiers(
      {
        baseType: sector.baseType,
        tier: st.life.tier,
        traits: st.life.traits,
        buildings: toCompletedInputs(st.life.buildings),
        allBuildings: st.life.buildings,
        pop: st.life.pop,
        garrison: st.life.garrison,
        support: st.life.support,
        effects: st.life.effectRows,
        mkFloor: st.life.mkFloor,
        capitalScaled: st.life.capitalScaled,
      },
      cfg
    );
    const pct = Math.max(0, mods.extra.nationInterestPct ?? 0);
    if (st.faction === 'allied') {
      if (pct > maxAlliedPct) maxAlliedPct = pct;
    } else if (pct > maxHostilePct) {
      maxHostilePct = pct;
    }
  }

  let nextPilot = pilot;
  let alliedInterest = 0;
  let hostileInterest = 0;

  const alliedFund = Math.max(0, Math.round(pilot.nationFund ?? 0));
  if (maxAlliedPct > 0 && alliedFund > 0) {
    alliedInterest = Math.floor((alliedFund * maxAlliedPct) / 100);
    if (alliedInterest > 0) {
      nextPilot = {
        ...nextPilot,
        nationFund: Math.max(0, alliedFund + alliedInterest),
        nationLedger: appendNationLedger(
          nextPilot.nationLedger,
          {
            day: safeDay,
            kind: 'interest',
            amount: alliedInterest,
          },
          nationCfg.ledgerSize
        ),
      };
    }
  }

  const foeFund = Math.max(
    0,
    Math.round(pilot.enemyFaction?.fund ?? pilot.enemyFaction?.fundCr ?? 0)
  );
  if (maxHostilePct > 0 && foeFund > 0) {
    hostileInterest = Math.floor((foeFund * maxHostilePct) / 100);
    if (hostileInterest > 0) {
      const foe =
        nextPilot.enemyFaction ??
        initEnemyFactionState({
          seed: pilot.name || 'DEFAULT_WORLD',
          baseStates: nextPilot.baseStates,
          nationCfg,
        });
      const nextFoeFund = Math.max(0, foeFund + hostileInterest);
      nextPilot = {
        ...nextPilot,
        enemyFaction: {
          ...foe,
          fund: nextFoeFund,
          ...(foe.fundCr !== undefined ? { fundCr: nextFoeFund } : {}),
        },
      };
    }
  }

  return {
    pilot: nextPilot,
    alliedInterest,
    hostileInterest,
  };
}

export { DEFAULT_BASE_LIFE_JOBS };
