import { getMapNodes } from '../data/maps';
import type {
  BaseFaction,
  BaseLifeBuildingState,
  BaseLifeConfig,
  BaseLifeMoodBandTerms,
  BaseLifeSecurityBand,
  BaseLifeState,
  BaseRuntimeState,
  BaseType,
  BaseTypesConfig,
  BuildingJobGroup,
  NationConfig,
  PilotAccount,
  SectorDefinition,
  WorldNewsEntry,
} from '../types/game';
import {
  ALL_JOB_GROUPS,
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeCampConfig,
  sanitizeBaseLifeConfig,
  sanitizeBaseLifeJobsConfig,
  sanitizeBaseLifeMoodConfig,
} from './baseLifeConfig';
import {
  computeBuildingJobAllocations,
  computeWelfareEffect,
} from './baseJobs';
import { getBaseModifiers } from './baseModifiers';
import { getBaseEffectivePopCap } from './capitalScale';
import { sanitizeNationConfig } from './nationConfig';
import { getPolicyEffectSum } from './nationPolicies';
import { getBaseTotalPopWithCamp, getCampEffectsForBase } from './refugeeCamp';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function round4(v: number): number {
  return Math.round(v * 10000) / 10000;
}

function toCompletedInputs(
  buildings: readonly BaseLifeBuildingState[] | undefined
): Array<{ id: string; level: number }> {
  if (!Array.isArray(buildings)) return [];
  const out: Array<{ id: string; level: number }> = [];
  for (const b of buildings) {
    if (b && b.level > 0) {
      out.push({ id: b.id, level: b.level });
    }
  }
  return out;
}

function resolveSecurityBandKey(
  ownerScore: number,
  cfg: BaseLifeConfig
): keyof BaseLifeMoodBandTerms {
  const bands: readonly BaseLifeSecurityBand[] =
    cfg.security.bands.length > 0
      ? cfg.security.bands
      : DEFAULT_BASE_LIFE_CONFIG.security.bands;
  const safeScore = clamp(Number.isFinite(ownerScore) ? ownerScore : 0, 0, 100);
  let matched = bands[0];
  for (let i = 0; i < bands.length; i++) {
    if (bands[i].min <= safeScore) {
      matched = bands[i];
    }
  }
  const key = matched?.key ?? 'trung_binh';
  if (
    key === 'rat_an_toan' ||
    key === 'an_toan' ||
    key === 'trung_binh' ||
    key === 'nguy_hiem' ||
    key === 'nguy_hiem_cao'
  ) {
    return key;
  }
  return 'trung_binh';
}

export type ResidentMoodLifeInput = Pick<
  BaseLifeState,
  | 'tier'
  | 'pop'
  | 'supply'
  | 'score'
  | 'traits'
  | 'buildings'
  | 'garrison'
  | 'support'
  | 'effectRows'
  | 'mkFloor'
  | 'capitalScaled'
  | 'tax'
  | 'taxAuto'
  | 'welfareLevelPct'
  | 'welfareOverridePct'
  | 'happiness'
  | 'settled'
  | 'cohorts'
  | 'unrest'
  | 'settledV1Applied'
  | 'camp'
>;

export interface HappinessParts {
  base: number;
  effects: number;
  band: number;
  underAttack: number;
  supply: number;
  tax: number;
  unemployment: number;
  unrest: number;
  camp: number;
  welfareBonus: number;
}

export type HappinessStatus = 'strike' | 'normal' | 'enthusiasm';

export interface HappinessView {
  enabled: boolean;
  value: number;
  target: number;
  parts: HappinessParts;
  outputMult: number;
  status: HappinessStatus;
}

export interface HappinessViewHooks {
  faction?: BaseFaction;
  underAttack?: boolean;
  /** P2-6a hook: refugee camp happiness penalty (0 now). */
  campTerm?: number;
  /** Nation policy welfare cancel % (from welfareUnemploymentCancelPct). */
  policyWelfareCancelPct?: number;
  baseTypesCfg?: Partial<BaseTypesConfig> | null;
  baseTypeVariant?: string;
}

/**
 * P2-4 ITEM 2: Output multiplier from resident happiness:
 * - mood.enabled === false -> 1
 * - happiness < strikeBelow (30) -> strikeOutputPct / 100 (0.70)
 * - happiness >= enthusiasmAbove (70) -> enthusiasmOutputPct / 100 (1.25)
 * - otherwise -> 1
 */
export function getMoodOutputMult(
  happiness: number,
  rawCfg?: Partial<BaseLifeConfig> | null
): number {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const mood = sanitizeBaseLifeMoodConfig(cfg.mood);
  if (!mood.enabled) return 1;
  const h = Number.isFinite(happiness) ? happiness : mood.startHappiness;
  if (h < mood.strikeBelow) {
    return mood.strikeOutputPct / 100;
  }
  if (h >= mood.enthusiasmAbove) {
    return mood.enthusiasmOutputPct / 100;
  }
  return 1;
}

export function getHappinessStatus(
  happiness: number,
  rawCfg?: Partial<BaseLifeConfig> | null
): HappinessStatus {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const mood = sanitizeBaseLifeMoodConfig(cfg.mood);
  if (!mood.enabled) return 'normal';
  const h = Number.isFinite(happiness) ? happiness : mood.startHappiness;
  if (h < mood.strikeBelow) return 'strike';
  if (h >= mood.enthusiasmAbove) return 'enthusiasm';
  return 'normal';
}

/**
 * P2-4 ITEM 4: Ensures settled / cohorts / unrest are initialized once on a base.
 * Pure helper (does not mutate input).
 */
export interface SettledBreakdown {
  settled: number;
  cohorts: number[];
  unrest: number;
  settledV1Applied: true;
}

export function ensureBaseSettledInitialized(
  life: Pick<BaseLifeState, 'pop' | 'settled' | 'cohorts' | 'unrest' | 'settledV1Applied'>,
  rawCfg?: Partial<BaseLifeConfig> | null
): SettledBreakdown {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const mood = sanitizeBaseLifeMoodConfig(cfg.mood);
  const pop = Math.max(0, Math.floor(Number.isFinite(life.pop) ? life.pop : 0));

  if (life.settledV1Applied === true) {
    const rawSettled =
      typeof life.settled === 'number' && Number.isFinite(life.settled)
        ? Math.max(0, Math.floor(life.settled))
        : 0;
    const rawUnrest =
      typeof life.unrest === 'number' && Number.isFinite(life.unrest)
        ? Math.max(0, Math.floor(life.unrest))
        : 0;
    const rawCohorts = Array.isArray(life.cohorts)
      ? life.cohorts.map((c) =>
          typeof c === 'number' && Number.isFinite(c) ? Math.max(0, Math.floor(c)) : 0
        )
      : [0];
    const cohorts = rawCohorts.length > 0 ? [...rawCohorts] : [0];

    const settled = Math.min(pop, rawSettled);
    const unrest = Math.min(Math.max(0, pop - settled), rawUnrest);
    const cohortTarget = Math.max(0, pop - settled - unrest);
    const cohortSum = cohorts.reduce((acc, v) => acc + v, 0);

    if (cohortSum !== cohortTarget) {
      if (cohortTarget === 0) {
        for (let i = 0; i < cohorts.length; i++) cohorts[i] = 0;
      } else if (cohortSum === 0) {
        cohorts[0] = cohortTarget;
      } else if (cohortSum < cohortTarget) {
        cohorts[0] += cohortTarget - cohortSum;
      } else {
        // Trim cohorts from newest (index 0) onward to fit cohortTarget
        let excess = cohortSum - cohortTarget;
        for (let i = 0; i < cohorts.length && excess > 0; i++) {
          const cut = Math.min(cohorts[i], excess);
          cohorts[i] -= cut;
          excess -= cut;
        }
      }
    }

    return {
      settled,
      cohorts,
      unrest,
      settledV1Applied: true,
    };
  }

  const settled = Math.floor((pop * mood.initialSettledPct) / 100);
  const remaining = Math.max(0, pop - settled);
  return {
    settled,
    cohorts: [remaining],
    unrest: 0,
    settledV1Applied: true,
  };
}

/**
 * P2-4 ITEM 2: Computes current happiness, target happiness, named parts, and outputMult.
 */
export function getHappinessView(
  life: Partial<ResidentMoodLifeInput> | null | undefined,
  baseType: BaseType = 'outpost',
  rawCfg?: Partial<BaseLifeConfig> | null,
  hooks?: HappinessViewHooks
): HappinessView {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const mood = sanitizeBaseLifeMoodConfig(cfg.mood);
  const jobsCfg = sanitizeBaseLifeJobsConfig(cfg.jobs);
  const safeLife = life ?? {};
  const pop = Math.max(0, Math.floor(safeLife.pop ?? 0));
  const value = clamp(
    typeof safeLife.happiness === 'number' && Number.isFinite(safeLife.happiness)
      ? safeLife.happiness
      : mood.startHappiness,
    0,
    100
  );

  if (!mood.enabled) {
    return {
      enabled: false,
      value,
      target: value,
      parts: {
        base: 50,
        effects: 0,
        band: 0,
        underAttack: 0,
        supply: 0,
        tax: 0,
        unemployment: 0,
        unrest: 0,
        camp: 0,
        welfareBonus: 0,
      },
      outputMult: 1,
      status: 'normal',
    };
  }

  const alloc = computeBuildingJobAllocations(safeLife, baseType, cfg, {
    baseTypesCfg: hooks?.baseTypesCfg,
    baseTypeVariant: hooks?.baseTypeVariant,
  });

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

  const base = 50;
  const rawEffects = mods.extra.happinessPlus;
  const effects: number =
    typeof rawEffects === 'number' && Number.isFinite(rawEffects) ? rawEffects : 0;

  // Band / underAttack term (owner view: hostile score is inverted 100 - life.score)
  const rawScore =
    typeof safeLife.score === 'number' && Number.isFinite(safeLife.score)
      ? safeLife.score
      : 50;
  const ownerScore =
    hooks?.faction === 'hostile' ? clamp(100 - rawScore, 0, 100) : clamp(rawScore, 0, 100);
  const underAttack = hooks?.underAttack === true;
  const bandKey = resolveSecurityBandKey(ownerScore, cfg);
  const bandTerm = underAttack ? 0 : mood.bandTerm[bandKey] ?? 0;
  const underAttackTerm = underAttack ? mood.underAttackTerm : 0;

  // Supply term: clamp ±10 around 40
  const rawSupply =
    typeof safeLife.supply === 'number' && Number.isFinite(safeLife.supply)
      ? safeLife.supply
      : 40;
  const supplyTerm = clamp((rawSupply - 40) / mood.supplyPerPoint, -10, 10);

  // Tax term: workers-weighted average tax rate above national * taxPerPoint
  const workersByGroup: Record<BuildingJobGroup, number> = {
    mining: 0,
    industry: 0,
    trade: 0,
    service: 0,
    leisure: 0,
    research: 0,
    military: 0,
  };
  let totalWorkers = 0;
  for (const b of alloc.buildings) {
    if (b.filled > 0) {
      workersByGroup[b.jobGroup] += b.filled;
      totalWorkers += b.filled;
    }
  }
  let excessTax = 0;
  if (totalWorkers > 0) {
    let weightedEff = 0;
    let weightedNat = 0;
    for (const g of ALL_JOB_GROUPS) {
      const w = workersByGroup[g];
      if (w <= 0) continue;
      const manualVal = safeLife.tax?.[g];
      const isManual =
        typeof manualVal === 'number' && Number.isFinite(manualVal);
      const effRate = isManual
        ? clamp(manualVal, jobsCfg.localTaxMin, jobsCfg.localTaxMax)
        : clamp(
            safeLife.taxAuto?.[g] ?? jobsCfg.nationalTaxPct[g],
            jobsCfg.autoTaxMin,
            jobsCfg.autoTaxMax
          );
      const natRate = jobsCfg.nationalTaxPct[g];
      weightedEff += w * effRate;
      weightedNat += w * natRate;
    }
    excessTax = Math.max(0, (weightedEff - weightedNat) / totalWorkers);
  }
  const taxTerm = -excessTax * mood.taxPerPoint;

  // Unemployment term * welfare penaltyMultiplier + welfare bonus
  const baseWelfareLevel =
    typeof safeLife.welfareLevelPct === 'number' &&
    Number.isFinite(safeLife.welfareLevelPct)
      ? safeLife.welfareLevelPct
      : 100;
  const eventWelfareOverride =
    typeof mods.extra.welfareLevel === 'number' &&
    Number.isFinite(mods.extra.welfareLevel) &&
    mods.extra.welfareLevel > 0
      ? mods.extra.welfareLevel
      : typeof safeLife.welfareOverridePct === 'number' &&
          Number.isFinite(safeLife.welfareOverridePct)
        ? safeLife.welfareOverridePct
        : undefined;
  const welfareLevel =
    eventWelfareOverride !== undefined
      ? Math.max(baseWelfareLevel, eventWelfareOverride)
      : baseWelfareLevel;
  const welfareEff = computeWelfareEffect(
    welfareLevel,
    cfg,
    hooks?.policyWelfareCancelPct ?? 0
  );
  const unemploymentPct =
    alloc.workforce > 0 ? (alloc.unemployed / alloc.workforce) * 100 : 0;
  const rawUnempPenalty =
    Math.floor(unemploymentPct / mood.unemploymentStepPct) *
    mood.unemploymentStepPoints;
  const unemploymentTerm = -rawUnempPenalty * welfareEff.penaltyMultiplier;
  const welfareBonus = welfareEff.extraHappiness;

  // Unrest term
  const settledInit = ensureBaseSettledInitialized(
    {
      pop,
      settled: safeLife.settled,
      cohorts: safeLife.cohorts,
      unrest: safeLife.unrest,
      settledV1Applied: safeLife.settledV1Applied,
    },
    cfg
  );
  const unrestShare = pop > 0 ? clamp(settledInit.unrest / pop, 0, 1) : 0;
  const unrestTerm = -unrestShare * mood.unrestWeight;

  // P2-6a campTerm: occupancy10 * happinessPer10Pct (unless caller passed explicit hooks.campTerm)
  let campTerm = 0;
  if (typeof hooks?.campTerm === 'number' && Number.isFinite(hooks.campTerm)) {
    campTerm = hooks.campTerm > 0 ? -hooks.campTerm : hooks.campTerm;
  } else if (
    sanitizeBaseLifeCampConfig(cfg.camp).enabled &&
    safeLife.camp &&
    safeLife.camp.pop > 0
  ) {
    const campMaxPop =
      typeof alloc.maxPop === 'number' && alloc.maxPop > 0
        ? alloc.maxPop
        : getBaseEffectivePopCap(
            {
              tier: safeLife.tier,
              buildings: safeLife.buildings ?? [],
              ...(safeLife.mkFloor !== undefined ? { mkFloor: safeLife.mkFloor } : {}),
              ...(safeLife.capitalScaled !== undefined
                ? { capitalScaled: safeLife.capitalScaled }
                : {}),
            },
            baseType,
            cfg,
            mods.popCapMultPct
          );
    campTerm = getCampEffectsForBase(
      { buildings: safeLife.buildings ?? [], camp: safeLife.camp },
      campMaxPop,
      cfg
    ).happinessTerm;
  }

  const rawTarget =
    base +
    effects +
    bandTerm +
    underAttackTerm +
    supplyTerm +
    taxTerm +
    unemploymentTerm +
    unrestTerm +
    campTerm +
    welfareBonus;
  const target = round4(clamp(rawTarget, 0, 100));

  return {
    enabled: true,
    value: round4(value),
    target,
    parts: {
      base,
      effects: round4(effects),
      band: round4(bandTerm),
      underAttack: round4(underAttackTerm),
      supply: round4(supplyTerm),
      tax: round4(taxTerm),
      unemployment: round4(unemploymentTerm),
      unrest: round4(unrestTerm),
      camp: round4(campTerm),
      welfareBonus: round4(welfareBonus),
    },
    outputMult: getMoodOutputMult(value, cfg),
    status: getHappinessStatus(value, cfg),
  };
}

/**
 * P2-4 ITEM 2: Advances base happiness toward its target by driftPerDay * days.
 */
export function stepBaseHappiness(
  life: Partial<ResidentMoodLifeInput>,
  days: number,
  baseType: BaseType = 'outpost',
  rawCfg?: Partial<BaseLifeConfig> | null,
  hooks?: HappinessViewHooks
): number {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const mood = sanitizeBaseLifeMoodConfig(cfg.mood);
  const cur = clamp(
    typeof life.happiness === 'number' && Number.isFinite(life.happiness)
      ? life.happiness
      : mood.startHappiness,
    0,
    100
  );
  if (!mood.enabled) return cur;
  const safeDays = Math.max(0, Number.isFinite(days) ? days : 0);
  if (safeDays <= 0) return cur;

  const view = getHappinessView(life, baseType, cfg, hooks);
  const maxStep = mood.driftPerDay * safeDays;
  if (cur < view.target) {
    return round4(clamp(Math.min(view.target, cur + maxStep), 0, 100));
  }
  if (cur > view.target) {
    return round4(clamp(Math.max(view.target, cur - maxStep), 0, 100));
  }
  return round4(cur);
}

/**
 * P2-4 ITEM 2: Pop-weighted average happiness across all operational bases of a faction.
 */
export function getNationHappiness(
  pilot: Pick<PilotAccount, 'baseStates'>,
  faction: 'allied' | 'hostile',
  rawCfg?: Partial<BaseLifeConfig> | null,
  nodes: readonly SectorDefinition[] = getMapNodes()
): number {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const mood = sanitizeBaseLifeMoodConfig(cfg.mood);
  let weightedSum = 0;
  let totalPop = 0;
  for (const sector of nodes) {
    const st = pilot.baseStates?.[sector.id];
    if (
      !st ||
      st.faction !== faction ||
      st.status !== 'operational' ||
      !st.life
    ) {
      continue;
    }
    const campEnabled = sanitizeBaseLifeCampConfig(cfg.camp).enabled;
    const pop = campEnabled
      ? getBaseTotalPopWithCamp(st.life)
      : Math.max(0, Math.floor(st.life.pop ?? 0));
    if (pop <= 0) continue;
    const h = clamp(
      typeof st.life.happiness === 'number' && Number.isFinite(st.life.happiness)
        ? st.life.happiness
        : mood.startHappiness,
      0,
      100
    );
    weightedSum += pop * h;
    totalPop += pop;
  }
  if (totalPop <= 0) return mood.startHappiness;
  return round4(weightedSum / totalPop);
}

/**
 * P2-4 ITEM 4: Updates settled, cohorts, and unrest after a daily population step:
 * - Births -> settled
 * - Arrivals -> cohorts[0]
 * - Deaths -> proportional across all buckets
 * - Leavers -> proportional with settledPushMult weighting on settled (default 0.5)
 * Uses deterministic largest-remainder rounding so settled + sum(cohorts) + unrest === nextPop.
 */
export function applyPopulationDeltasToSettled(
  life: Pick<BaseLifeState, 'pop' | 'settled' | 'cohorts' | 'unrest' | 'settledV1Applied'>,
  deltas: {
    nextPop: number;
    births: number;
    deaths: number;
    arrived: number;
    left: number;
  },
  rawCfg?: Partial<BaseLifeConfig> | null
): SettledBreakdown {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const mood = sanitizeBaseLifeMoodConfig(cfg.mood);
  const init = ensureBaseSettledInitialized(life, cfg);
  const nextPop = Math.max(0, Math.floor(Number.isFinite(deltas.nextPop) ? deltas.nextPop : 0));

  if (nextPop <= 0) {
    return {
      settled: 0,
      cohorts: init.cohorts.map(() => 0),
      unrest: 0,
      settledV1Applied: true,
    };
  }

  const cohortsLen = Math.max(1, init.cohorts.length);
  // 1. Add births -> settled, arrivals -> cohorts[0]
  let s = init.settled + Math.max(0, Number.isFinite(deltas.births) ? deltas.births : 0);
  const c = new Array<number>(cohortsLen);
  for (let i = 0; i < cohortsLen; i++) {
    c[i] = init.cohorts[i] ?? 0;
  }
  c[0] += Math.max(0, Number.isFinite(deltas.arrived) ? deltas.arrived : 0);
  let u = init.unrest;

  // 2. Deduct deaths proportionally across all buckets
  const deaths = Math.max(0, Number.isFinite(deltas.deaths) ? deltas.deaths : 0);
  const totalAfterAdd = s + u + c.reduce((acc, v) => acc + v, 0);
  if (deaths > 0 && totalAfterAdd > 0) {
    const keepRatio = Math.max(0, 1 - Math.min(1, deaths / totalAfterAdd));
    s *= keepRatio;
    u *= keepRatio;
    for (let i = 0; i < cohortsLen; i++) {
      c[i] *= keepRatio;
    }
  }

  // 3. Deduct leavers proportionally with settledPushMult weighting on settled
  const left = Math.max(0, Number.isFinite(deltas.left) ? deltas.left : 0);
  const wSettled = s * mood.settledPushMult;
  let wCohortsSum = 0;
  for (let i = 0; i < cohortsLen; i++) wCohortsSum += c[i];
  const wTotal = wSettled + wCohortsSum + u;
  if (left > 0 && wTotal > 0) {
    s = Math.max(0, s - left * (wSettled / wTotal));
    u = Math.max(0, u - left * (u / wTotal));
    for (let i = 0; i < cohortsLen; i++) {
      c[i] = Math.max(0, c[i] - left * (c[i] / wTotal));
    }
  }

  // 4. Deterministic largest-remainder integer reconciliation to nextPop
  // Bucket order: [0]=settled, [1..cohortsLen]=cohorts, [cohortsLen+1]=unrest
  const rawBuckets = [s, ...c, u];
  const rawSum = rawBuckets.reduce((acc, v) => acc + v, 0);
  const scaled =
    rawSum > 0
      ? rawBuckets.map((v) => (v * nextPop) / rawSum)
      : rawBuckets.map((_, idx) => (idx === 1 ? nextPop : 0));

  const floors = scaled.map((v) => Math.floor(v));
  let remainder = nextPop - floors.reduce((acc, v) => acc + v, 0);
  if (remainder > 0) {
    const order = scaled
      .map((v, idx) => ({ idx, frac: v - floors[idx] }))
      .sort((a, b) => (b.frac !== a.frac ? b.frac - a.frac : a.idx - b.idx));
    for (let i = 0; i < remainder && i < order.length; i++) {
      floors[order[i].idx] += 1;
    }
  }

  const nextSettled = floors[0];
  const nextCohorts = floors.slice(1, 1 + cohortsLen);
  const nextUnrest = floors[1 + cohortsLen];

  return {
    settled: nextSettled,
    cohorts: nextCohorts,
    unrest: nextUnrest,
    settledV1Applied: true,
  };
}

/**
 * P2-4 ITEM 4: Base loyalty % = clamp(settled / pop * 100 + sum loyaltyPlus, 0, 100).
 */
export function getLoyaltyPct(
  life: Partial<ResidentMoodLifeInput> | null | undefined,
  baseType: BaseType = 'outpost',
  rawCfg?: Partial<BaseLifeConfig> | null,
  hooks?: Pick<HappinessViewHooks, 'baseTypesCfg' | 'baseTypeVariant'>
): number {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const safeLife = life ?? {};
  const pop = Math.max(0, Math.floor(safeLife.pop ?? 0));
  const init = ensureBaseSettledInitialized(
    {
      pop,
      settled: safeLife.settled,
      cohorts: safeLife.cohorts,
      unrest: safeLife.unrest,
      settledV1Applied: safeLife.settledV1Applied,
    },
    cfg
  );
  const basePct = pop > 0 ? (init.settled / pop) * 100 : 0;

  const alloc = computeBuildingJobAllocations(safeLife, baseType, cfg, {
    baseTypesCfg: hooks?.baseTypesCfg,
    baseTypeVariant: hooks?.baseTypeVariant,
  });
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
  const rawLoyalty = mods.extra.loyaltyPlus;
  const loyaltyPlus: number =
    typeof rawLoyalty === 'number' && Number.isFinite(rawLoyalty) ? rawLoyalty : 0;
  const rp = (safeLife as Partial<BaseLifeState>).refugeePolicy;
  const policyLoyaltyDelta =
    rp &&
    typeof rp.loyaltyDelta === 'number' &&
    Number.isFinite(rp.loyaltyDelta) &&
    typeof rp.loyaltyMonthsLeft === 'number' &&
    rp.loyaltyMonthsLeft > 0
      ? rp.loyaltyDelta
      : 0;
  return round4(clamp(basePct + loyaltyPlus + policyLoyaltyDelta, 0, 100));
}

export interface YearlySettlementResult {
  pilot: PilotAccount;
  alliedTotalSettled: number;
  hostileTotalSettled: number;
  settledBySector: Record<string, number>;
  news: WorldNewsEntry[];
}

/**
 * P2-4 ITEM 5: Yearly settlement pass run at each world-year start.
 * Runs for BOTH allied and hostile operational bases:
 * - Cohorts older than settleMonths move into settled; cohorts shift right with 0 at index 0.
 * - unrest * unrestYearlyPct% moves into settled.
 * - Emits per-base 'residents' news for each allied base with N > 0, plus one nation summary line.
 */
export function applyYearlySettlementPass(
  pilot: PilotAccount,
  worldYear: number,
  worldDay: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  nodes: readonly SectorDefinition[] = getMapNodes()
): YearlySettlementResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const mood = sanitizeBaseLifeMoodConfig(cfg.mood);
  if (!mood.enabled || !pilot.baseStates) {
    return {
      pilot,
      alliedTotalSettled: 0,
      hostileTotalSettled: 0,
      settledBySector: {},
      news: [],
    };
  }

  const safeDay = Math.max(0, Math.floor(Number.isFinite(worldDay) ? worldDay : 0));
  const safeYear = Math.floor(Number.isFinite(worldYear) ? worldYear : 2150);
  const yearsToSettle = Math.max(1, Math.ceil(mood.settleMonths / 12));

  const nextBaseStates: Record<string, BaseRuntimeState> = { ...pilot.baseStates };
  const settledBySector: Record<string, number> = {};
  const news: WorldNewsEntry[] = [];
  let alliedTotalSettled = 0;
  let hostileTotalSettled = 0;
  let alliedCapitalId: string | null = null;
  let firstAlliedSectorId: string | null = null;
  let changedAny = false;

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

    if (st.faction === 'allied') {
      if (!firstAlliedSectorId) firstAlliedSectorId = sector.id;
      if (sector.baseType === 'capital') alliedCapitalId = sector.id;
    }

    const init = ensureBaseSettledInitialized(st.life, cfg);
    // Shift cohorts by 1 year: [0, prev0, prev1, ...]
    const shifted = [0, ...init.cohorts];
    let cohortSettled = 0;
    const keptCohorts: number[] = [];
    for (let i = 0; i < shifted.length; i++) {
      if (i >= yearsToSettle) {
        cohortSettled += shifted[i];
      } else {
        keptCohorts.push(shifted[i]);
      }
    }
    if (keptCohorts.length === 0) keptCohorts.push(0);

    const unrestSettled = Math.min(
      init.unrest,
      Math.floor((init.unrest * mood.unrestYearlyPct) / 100)
    );
    const nextUnrest = Math.max(0, init.unrest - unrestSettled);
    const newlySettled = cohortSettled + unrestSettled;
    const nextSettled = init.settled + newlySettled;

    settledBySector[sector.id] = newlySettled;
    if (st.faction === 'allied') {
      alliedTotalSettled += newlySettled;
      if (newlySettled > 0) {
        news.push({
          day: safeDay,
          kind: 'residents',
          sectorId: sector.id,
          params: {
            type: 'base_settle',
            count: newlySettled,
          },
        });
      }
    } else {
      hostileTotalSettled += newlySettled;
    }

    nextBaseStates[sector.id] = {
      ...st,
      life: {
        ...st.life,
        settled: nextSettled,
        cohorts: keptCohorts,
        unrest: nextUnrest,
        settledV1Applied: true,
      },
    };
    changedAny = true;
  }

  if (alliedTotalSettled > 0) {
    const nationSectorId = alliedCapitalId ?? firstAlliedSectorId ?? 'capital';
    news.push({
      day: safeDay,
      kind: 'residents',
      sectorId: nationSectorId,
      params: {
        type: 'nation_settle',
        year: safeYear,
        total: alliedTotalSettled,
      },
    });
  }

  if (!changedAny) {
    return {
      pilot,
      alliedTotalSettled: 0,
      hostileTotalSettled: 0,
      settledBySector,
      news: [],
    };
  }

  return {
    pilot: {
      ...pilot,
      baseStates: nextBaseStates,
    },
    alliedTotalSettled,
    hostileTotalSettled,
    settledBySector,
    news,
  };
}

/**
 * P2-4 ITEM 6: On base owner change (after existing takeover pop losses):
 * unrest = settled, settled = 0, cohorts = [pop - unrest].
 */
export function applyCaptureResidentUnrest(
  life: BaseLifeState,
  rawCfg?: Partial<BaseLifeConfig> | null
): BaseLifeState {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const mood = sanitizeBaseLifeMoodConfig(cfg.mood);
  if (!mood.enabled) return life;

  const pop = Math.max(0, Math.floor(Number.isFinite(life.pop) ? life.pop : 0));
  const init = ensureBaseSettledInitialized(life, cfg);
  const nextUnrest = Math.min(pop, init.settled);
  const remaining = Math.max(0, pop - nextUnrest);
  return {
    ...life,
    settled: 0,
    unrest: nextUnrest,
    cohorts: [remaining],
    settledV1Applied: true,
  };
}

/**
 * Helper to resolve nation policy welfare cancel % for a given faction.
 */
export function resolvePolicyWelfareCancelPct(
  pilot: Pick<PilotAccount, 'nationPolicies' | 'enemyFaction'> | null | undefined,
  faction: BaseFaction,
  nationCfg?: Partial<NationConfig> | null
): number {
  if (!pilot || !nationCfg || (faction !== 'allied' && faction !== 'hostile')) {
    return 0;
  }
  return clamp(
    getPolicyEffectSum(
      pilot,
      faction,
      'welfareUnemploymentCancelPct',
      sanitizeNationConfig(nationCfg)
    ),
    0,
    100
  );
}
