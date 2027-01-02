import {
  DEFAULT_BASE_BUILDINGS,
  getBuildingLevelEffectRows,
  getPrebuiltBuildingsForTier,
} from '../data/baseBuildings';
import { DEFAULT_BASE_TRAITS } from '../data/baseTraits';
import type {
  BaseEffectRow,
  BaseLifeBuildingDef,
  BaseLifeConfig,
  BaseLifeGarrisonState,
  BaseLifeTraitDef,
  BaseType,
  NationPolicyEffect,
} from '../types/game';
import { sumEffectRows } from './baseEffects';
import { getIdMap } from './lifeMemo';
import {
  computeBuildingJobAllocations,
  HOUSING_AND_DEFENCE_EFFECT_KEYS,
  type BuildingJobAllocation,
} from './baseJobs';
import { sanitizeBaseLifeJobsConfig } from './baseLifeConfig';
import {
  getBaseMk,
  getBaseTypeRow,
  type BaseTypesConfigInput,
} from './baseTypes';

export interface BaseLifeBuildingInstanceInput {
  id: string;
  level: number;
  prebuilt?: boolean;
}

export interface BaseLifeModifierInput {
  baseType?: BaseType;
  baseTypeVariant?: string;
  tier?: number;
  traits?: readonly string[];
  buildings?: readonly BaseLifeBuildingInstanceInput[];
  /** Optional full building list (including buildings currently upgrading) for MK calculation. */
  allBuildings?: readonly { id: string; level: number }[];
  pop?: number;
  staffAvailable?: number;
  garrison?: BaseLifeGarrisonState;
  support?: BaseLifeGarrisonState;
  effects?: readonly BaseEffectRow[];
  /** CAPITAL-1a: Optional MK floor forwarded to getBaseMk so effectiveTier sees scaled capital MK. */
  mkFloor?: number;
  capitalScaled?: boolean;
  /** P2-3: Optional precomputed building job allocations (avoids recomputing from baseJobs). */
  jobAllocations?: Record<string, BuildingJobAllocation>;
}

export interface BaseModifiers {
  incomePct: number;
  supplyDecayPct: number;
  popGrowthPct: number;
  attractionPct: number;
  popCapMultPct: number;
  repairFeePct: number;
  repairDaysMinus: number;
  repairSpeedPct: number;
  garrisonCapPlus: number;
  supportSlots: number;
  chiVienPct: number;
  tensionRatePct: number;
  defPct: number;
  enemyShipPct: number;
  pirateMult: number;
  shieldPctBoth: number;
  siegeShieldRegenPct: number;
  hiddenFromIntel: boolean;
  effectiveTier: number;
  extra: Partial<Record<string, number>>;
  later?: NationPolicyEffect[];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Pure modifier aggregator for a base: combines tier row + active traits + staffed-share buildings.
 * - Traits apply only when cfg.switches.traits is true.
 * - Buildings apply when cfg.switches.buildings is true; prebuilt buildings also apply as soon as cfg.switches.life is true.
 */
const buildingMapCache = new WeakMap<
  readonly BaseLifeBuildingDef[],
  Map<string, BaseLifeBuildingDef>
>();
const traitMapCache = new WeakMap<
  readonly BaseLifeTraitDef[],
  Map<string, BaseLifeTraitDef>
>();

export function getBaseModifiers(
  life: BaseLifeModifierInput | null | undefined,
  cfg: BaseLifeConfig,
  baseTypesCfg?: BaseTypesConfigInput
): BaseModifiers {
  const safeLife = life ?? {};
  const tierCount = Math.max(1, cfg.tiers.length);
  const rawTier =
    safeLife.tier ??
    (safeLife.baseType ? cfg.startTierByType[safeLife.baseType] : 1) ??
    1;
  const legacyTier = Math.max(1, Math.min(tierCount, Math.round(rawTier)));
  const isCapital =
    safeLife.baseType === 'capital' ||
    (safeLife.baseType === undefined && legacyTier >= 5);

  const mkBuildings = safeLife.allBuildings ?? safeLife.buildings ?? [];
  const mk = getBaseMk(
    {
      buildings: mkBuildings.map((b) => ({
        id: b.id,
        level: b.level,
        doneDay: null,
      })),
      ...(safeLife.mkFloor !== undefined ? { mkFloor: safeLife.mkFloor } : {}),
    },
    safeLife.baseType
  );
  const effectiveTier = Math.max(
    1,
    Math.min(Math.min(5, tierCount), mk + 1)
  );

  const catalog =
    cfg.buildings?.catalog && cfg.buildings.catalog.length > 0
      ? cfg.buildings.catalog
      : DEFAULT_BASE_BUILDINGS;
  const buildingMap = getIdMap(buildingMapCache, catalog);
  const prebuiltSet = new Set(getPrebuiltBuildingsForTier(effectiveTier, cfg));

  const activeBuildings: Array<{
    def: BaseLifeBuildingDef;
    level: number;
    neededStaff: number;
  }> = [];

  for (const inst of safeLife.buildings ?? []) {
    if (!inst || typeof inst.id !== 'string') continue;
    const def = buildingMap.get(inst.id);
    if (!def) continue;
    if (def.capitalOnly && !isCapital) continue;
    if (def.notForCapital && isCapital) continue;

    const clampedLevel = Math.max(
      0,
      Math.min(def.maxLevel, Math.round(inst.level ?? 0))
    );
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
    activeBuildings.push({
      def,
      level: effectiveLevel,
      neededStaff: perLevelStaff * effectiveLevel,
    });
  }

  let totalStaffNeeded = 0;
  for (const item of activeBuildings) {
    totalStaffNeeded += item.neededStaff;
  }
  const rawPop = Number.isFinite(safeLife.pop) ? (safeLife.pop as number) : 0;
  const crewUnits =
    (safeLife.garrison
      ? Math.max(0, safeLife.garrison.ready) +
        safeLife.garrison.damagedUntil.length
      : 0) +
    (safeLife.support
      ? Math.max(0, safeLife.support.ready) +
        safeLife.support.damagedUntil.length
      : 0);
  const gearCrew = crewUnits * Math.max(0, cfg.population?.crewPerGear ?? 0);
  const staffAvailable = Math.max(
    0,
    Number.isFinite(safeLife.staffAvailable)
      ? (safeLife.staffAvailable as number)
      : rawPop - gearCrew
  );
  const globalShare =
    totalStaffNeeded > 0 ? Math.min(1, staffAvailable / totalStaffNeeded) : 1;

  // BR-3a: tierUp effects are ignored (key kept for old configs); effectiveTier = min(5, mk + 1).
  const tierRow = cfg.tiers[effectiveTier - 1] ?? cfg.tiers[0];

  let incomePct = tierRow ? tierRow.incomeMultPct : 100;
  let supplyDecayPct = 0;
  let popGrowthPct = 0;
  let attractionPct = 0;
  let popCapMultPct = 100;
  let repairFeePct = 0;
  let repairDaysMinus = 0;
  let repairSpeedPct = 0;
  let garrisonCapPlus = 0;
  let supportSlots = 0;
  let chiVienPct = 0;
  let tensionRatePct = 0;
  let defPct = 0;
  let enemyShipPct = 0;
  let pirateMult = 1;
  let shieldPctBoth = 0;
  let siegeShieldRegenPct = 0;
  let hiddenFromIntel = false;
  let traitNmOutputPct = 0;

  if (cfg.switches.traits && Array.isArray(safeLife.traits)) {
    const table =
      cfg.traits?.table && cfg.traits.table.length > 0
        ? cfg.traits.table
        : DEFAULT_BASE_TRAITS;
    const traitMap = getIdMap(traitMapCache, table);
    const seen = new Set<string>();
    for (const id of safeLife.traits) {
      if (typeof id !== 'string' || seen.has(id)) continue;
      seen.add(id);
      const trait = traitMap.get(id);
      if (!trait) continue;
      const e = trait.effects;
      if (e.incomePct) incomePct += e.incomePct;
      if (e.supplyDecayPct) supplyDecayPct += e.supplyDecayPct;
      if (e.popGrowthPct) popGrowthPct += e.popGrowthPct;
      if (e.attractionPct) attractionPct += e.attractionPct;
      if (e.repairSpeedPct) repairSpeedPct += e.repairSpeedPct;
      if (e.garrisonCapPlus) garrisonCapPlus += e.garrisonCapPlus;
      if (e.chiVienPct) chiVienPct += e.chiVienPct;
      if (e.tensionRatePct) tensionRatePct += e.tensionRatePct;
      if (e.defPct) defPct += e.defPct;
      if (e.enemyShipPct) enemyShipPct += e.enemyShipPct;
      if (typeof e.pirateMult === 'number' && Number.isFinite(e.pirateMult)) {
        pirateMult *= e.pirateMult;
      }
      if (e.shieldPctBoth) shieldPctBoth += e.shieldPctBoth;
      if (e.siegeShieldRegenPct) siegeShieldRegenPct += e.siegeShieldRegenPct;
      if (e.hiddenFromIntel) hiddenFromIntel = true;
      if (e.nmOutputPct) traitNmOutputPct += e.nmOutputPct;
    }
  }

  const combinedEffectRows: NationPolicyEffect[] = [];
  if (traitNmOutputPct !== 0) {
    combinedEffectRows.push({ key: 'nmOutputPct', value: traitNmOutputPct });
  }

  const jobsCfg = sanitizeBaseLifeJobsConfig(cfg.jobs);
  const useJobsStaffing =
    jobsCfg.enabled &&
    safeLife.staffAvailable === undefined &&
    (safeLife.jobAllocations !== undefined || safeLife.pop !== undefined);
  const jobAllocById: Record<string, BuildingJobAllocation> | undefined =
    useJobsStaffing
      ? (safeLife.jobAllocations ??
        computeBuildingJobAllocations(
          {
            tier: safeLife.tier,
            pop: safeLife.pop,
            traits: safeLife.traits,
            buildings: (safeLife.buildings ?? []).map((b) => ({
              id: b.id,
              level: b.level,
              doneDay: null,
              ...(typeof b.prebuilt === 'boolean' ? { prebuilt: b.prebuilt } : {}),
            })),
            garrison: safeLife.garrison,
            support: safeLife.support,
            mkFloor: safeLife.mkFloor,
            capitalScaled: safeLife.capitalScaled,
          },
          safeLife.baseType ?? (isCapital ? 'capital' : 'outpost'),
          cfg,
          {
            baseTypesCfg,
            baseTypeVariant: safeLife.baseTypeVariant,
          }
        ).byBuildingId)
      : undefined;

  for (const item of activeBuildings) {
    const bRows = getBuildingLevelEffectRows(item.def, item.level);
    if (bRows.length === 0) continue;
    const alloc = jobAllocById?.[item.def.id];
    const hasRepairDaysMinus = bRows.some(
      (r) => r.key === 'repairDaysMinus' && r.value !== 0
    );
    for (const row of bRows) {
      if (row.key === 'tierUp') continue;
      if (row.key === 'repairDays' && hasRepairDaysMinus) continue;
      if (alloc) {
        const keepWhenStopped = HOUSING_AND_DEFENCE_EFFECT_KEYS.has(row.key);
        if (alloc.stopped) {
          if (!keepWhenStopped) continue;
          combinedEffectRows.push({ key: row.key, value: row.value });
          continue;
        }
        const scaled =
          keepWhenStopped || row.key === 'pirateMult' || alloc.jobs <= 0
            ? row.value
            : row.value * alloc.ratio;
        combinedEffectRows.push({ key: row.key, value: scaled });
        continue;
      }
      const share = item.neededStaff > 0 ? globalShare : 1;
      const scaled =
        row.key === 'pirateMult' ? row.value : row.value * share;
      combinedEffectRows.push({ key: row.key, value: scaled });
    }
  }

  if (Array.isArray(safeLife.effects) && safeLife.effects.length > 0) {
    for (const row of safeLife.effects) {
      combinedEffectRows.push({ key: row.key, value: row.value });
    }
  }

  const extra: Partial<Record<string, number>> = {};
  let later: NationPolicyEffect[] = [];
  if (combinedEffectRows.length > 0) {
    const summed = sumEffectRows(combinedEffectRows);
    later = summed.later;
    for (const [key, val] of Object.entries(summed.active)) {
      if (typeof val !== 'number' || !Number.isFinite(val)) continue;
      switch (key) {
        case 'incomePct':
          incomePct += val;
          break;
        case 'supplyDecayPct':
          supplyDecayPct += val;
          break;
        case 'popGrowthPct':
          popGrowthPct += val;
          break;
        case 'attractionPct':
          attractionPct += val;
          break;
        case 'popCapPct':
          popCapMultPct += val;
          break;
        case 'repairFeePct':
          repairFeePct += val;
          break;
        case 'repairDaysMinus':
          repairDaysMinus += val;
          break;
        case 'repairDays':
          repairDaysMinus += -val;
          break;
        case 'garrisonCapPlus':
          garrisonCapPlus += val;
          break;
        case 'supportBarracks':
          supportSlots += val * cfg.garrison.supportPerBarracksLevel;
          break;
        case 'supportSlots':
          supportSlots += val;
          break;
        case 'chiVienPct':
          chiVienPct += val;
          break;
        case 'tensionRatePct':
          tensionRatePct += val;
          break;
        case 'defPct':
          defPct += val;
          break;
        case 'enemyShipPct':
          enemyShipPct += val;
          break;
        case 'shieldPctBoth':
          shieldPctBoth += val;
          break;
        case 'pirateMult':
          pirateMult *= val;
          break;
        case 'siegeShieldRegenPct':
          siegeShieldRegenPct += val;
          break;
        default:
          extra[key] = round2(val);
          break;
      }
    }
  }

  if (safeLife.baseType) {
    const typeRow = getBaseTypeRow(
      safeLife.baseType,
      baseTypesCfg,
      safeLife.baseTypeVariant
    );
    const pe = typeRow.passiveEffects;
    if (pe) {
      if (pe.incomePct) incomePct += pe.incomePct;
      if (pe.popGrowthPct) popGrowthPct += pe.popGrowthPct;
      if (pe.popCapPct) popCapMultPct += pe.popCapPct;
      if (pe.repairFeePct) repairFeePct += pe.repairFeePct;
      if (pe.siegeShieldRegenPct) siegeShieldRegenPct += pe.siegeShieldRegenPct;
      if (pe.chiVienPct) chiVienPct += pe.chiVienPct;
      if (pe.buildCostPct) {
        extra.buildCostPct = round2((extra.buildCostPct ?? 0) + pe.buildCostPct);
      }
      if (pe.siegeDamageTakenPct) {
        extra.siegeDamageTakenPct = round2(
          (extra.siegeDamageTakenPct ?? 0) + pe.siegeDamageTakenPct
        );
      }
      if (pe.nmOutputPct) {
        extra.nmOutputPct = round2((extra.nmOutputPct ?? 0) + pe.nmOutputPct);
      }
      if (pe.refugeeIntakePct) {
        extra.refugeeIntakePct = round2(
          (extra.refugeeIntakePct ?? 0) + pe.refugeeIntakePct
        );
      }
      if (pe.transportSpeedPct) {
        extra.transportSpeedPct = round2(
          (extra.transportSpeedPct ?? 0) + pe.transportSpeedPct
        );
      }
    }
  }

  return {
    incomePct: round2(incomePct),
    supplyDecayPct: round2(supplyDecayPct),
    popGrowthPct: round2(popGrowthPct),
    attractionPct: round2(attractionPct),
    popCapMultPct: round2(popCapMultPct),
    repairFeePct: round2(repairFeePct),
    repairDaysMinus: round2(repairDaysMinus),
    repairSpeedPct: round2(repairSpeedPct),
    garrisonCapPlus: round2(garrisonCapPlus),
    supportSlots: round2(supportSlots),
    chiVienPct: round2(chiVienPct),
    tensionRatePct: round2(tensionRatePct),
    defPct: round2(defPct),
    enemyShipPct: round2(enemyShipPct),
    pirateMult: round2(pirateMult),
    shieldPctBoth: round2(shieldPctBoth),
    siegeShieldRegenPct: round2(siegeShieldRegenPct),
    hiddenFromIntel,
    effectiveTier,
    extra,
    ...(later.length > 0 ? { later } : {}),
  };
}
