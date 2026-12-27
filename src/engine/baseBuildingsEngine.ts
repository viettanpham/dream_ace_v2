import {
  CORE_BUILDING_IDS,
  DEFAULT_BASE_BUILDINGS,
  DEFAULT_BUILDING_NM_PER_BAC,
  DEFAULT_BUILDING_WP_PER_BAC,
  getBuildingBac,
  getBuildingDisplayName,
  getBuildingRawCostAtLevel,
  getPrebuiltBuildingsForTier,
  SUB_GATE_BUILDING_ID,
  SUB_PREBUILT_BUILDING_IDS,
} from '../data/baseBuildings';
import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  BaseBuildPayer,
  BaseLifeBuildingDef,
  BaseLifeBuildingState,
  BaseLifeConfig,
  BaseLifeState,
  BaseType,
  BaseFaction,
  NationBuffsConfig,
  PilotAccount,
  TravelConfig,
  WorldNewsEntry,
} from '../types/game';
import { getBasePeopleUsed } from './baseEconomy';
import { appendNationLedger } from './nationInbox';
import {
  DEFAULT_BASE_LIFE_BUILDING_RULES,
  DEFAULT_BASE_LIFE_BUILDINGS_CREWS,
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeAutoBuildConfig,
  sanitizeBaseLifeConfig,
  sanitizeBaseLifeJobsConfig,
  sanitizeBaseLifeNanoConfig,
} from './baseLifeConfig';
import { computeBuildingJobAllocations } from './baseJobs';
import { recordNmMonthDelta } from './nanoMaterial';
import { getBaseModifiers } from './baseModifiers';
import {
  formatMkLabel,
  getBaseLevel,
  getBaseMk,
  getExpansionBuildingLevel,
} from './baseTypes';
import { getBaseBuildSlots } from './capitalScale';
import { applyReductionFloor } from './nationBuffs';
import { getBaseAdmiralMods } from './admirals';
import { isEffectActive } from './baseEffects';

export type BuildingCheckReason =
  | 'switch_off'
  | 'not_allied'
  | 'unknown_building'
  | 'capital_only'
  | 'not_for_capital'
  | 'faction_only'
  | 'deploy_only'
  | 'tier_too_low'
  | 'mk_too_low'
  | 'max_level'
  | 'build_in_progress'
  | 'crews_busy'
  | 'no_slot'
  | 'not_enough_money'
  | 'not_enough_nm'
  | 'not_enough_wp'
  | 'no_active_build';

export const NO_SLOT_BUILDING_IDS: readonly string[] = [
  'khu_dan_cu',
  'cho',
  'trung_tam_chi_huy',
  'mo_rong',
];

const CORE_BUILDING_ID_SET = new Set<string>(CORE_BUILDING_IDS);
const NO_SLOT_BUILDING_ID_SET = new Set<string>(NO_SLOT_BUILDING_IDS);

export function isCoreBuildingId(
  id: string,
  cfg?: Partial<BaseLifeConfig> | null
): boolean {
  if (CORE_BUILDING_ID_SET.has(id)) return true;
  const catalog = cfg?.buildings?.catalog;
  if (Array.isArray(catalog)) {
    const def = catalog.find((b) => b.id === id);
    if (def?.category === 'core') return true;
  }
  return false;
}

const FALLBACK_SUB_BUILDING_ID_SET = new Set<string>([
  'tram_van_tai',
  'kho_phu',
  'trai_tam_cu',
]);

export function isNoSlotBuilding(
  id: string,
  cfg?: Partial<BaseLifeConfig> | null
): boolean {
  if (NO_SLOT_BUILDING_ID_SET.has(id) || isCoreBuildingId(id, cfg)) return true;
  const catalog = cfg?.buildings?.catalog;
  if (Array.isArray(catalog)) {
    const def = catalog.find((b) => b.id === id);
    if (def?.category === 'sub') return true;
  }
  return FALLBACK_SUB_BUILDING_ID_SET.has(id);
}

/**
 * Ensures prebuilt `sub` buildings (e.g. `tram_van_tai`) exist at least at Lv1 on every base.
 */
export function ensureTramVanTaiOnLife(
  life: BaseLifeState,
  _cfg?: Partial<BaseLifeConfig> | null
): BaseLifeState {
  const existingBuildings = Array.isArray(life.buildings) ? life.buildings : [];
  let changed = false;
  const nextBuildings = existingBuildings.map((b) => {
    if (SUB_PREBUILT_BUILDING_IDS.includes(b.id) && b.level < 1) {
      changed = true;
      return {
        ...b,
        level: 1,
        prebuilt: b.prebuilt ?? true,
      };
    }
    return b;
  });
  const present = new Set(nextBuildings.map((b) => b.id));
  for (const id of SUB_PREBUILT_BUILDING_IDS) {
    if (!present.has(id)) {
      changed = true;
      nextBuildings.push({
        id,
        level: 1,
        doneDay: null,
        prebuilt: true,
      });
    }
  }
  return changed ? { ...life, buildings: nextBuildings } : life;
}

/**
 * Returns true when a building row has no active effects (`effects` and `effectsByLevel`
 * are empty or every referenced key is still marked `'later'`).
 * `mo_rong` is excluded because it governs MK/slot progression.
 */
export function isBuildingAllEffectsInactive(def: BaseLifeBuildingDef): boolean {
  if (def.id === 'mo_rong') return false;
  const hasFormula = Array.isArray(def.effects) && def.effects.length > 0;
  const hasLegacy =
    Array.isArray(def.effectsByLevel) && def.effectsByLevel.length > 0;
  if (!hasFormula && !hasLegacy) return true;
  if (hasFormula) {
    if (def.effects!.some((f) => f && typeof f.key === 'string' && isEffectActive(f.key.trim()))) {
      return false;
    }
  }
  if (hasLegacy) {
    for (const eff of def.effectsByLevel) {
      if (!eff || typeof eff !== 'object') continue;
      for (const [key, val] of Object.entries(eff)) {
        if (typeof val === 'number' && Number.isFinite(val) && isEffectActive(key)) {
          return false;
        }
      }
    }
  }
  return true;
}

/**
 * Ensures every core building (`khu_dan_cu`, `cho`, `trung_tam_chi_huy`, plus any catalog row
 * with `category === 'core'`) exists at least at Lv1 on `life` without lowering existing levels.
 */
export function ensureCoreBuildingsOnLife(
  life: BaseLifeState,
  cfg?: Partial<BaseLifeConfig> | null
): BaseLifeState {
  const coreIds: string[] = [...CORE_BUILDING_IDS];
  const catalog = cfg?.buildings?.catalog;
  if (Array.isArray(catalog)) {
    for (const def of catalog) {
      if (def.category === 'core' && !coreIds.includes(def.id)) {
        coreIds.push(def.id);
      }
    }
  }
  const existingBuildings = Array.isArray(life.buildings) ? life.buildings : [];
  let changed = false;
  const nextBuildings = existingBuildings.map((b) => {
    if (coreIds.includes(b.id) && b.level < 1) {
      changed = true;
      return {
        ...b,
        level: 1,
        prebuilt: b.prebuilt ?? true,
      };
    }
    return b;
  });
  const present = new Set(nextBuildings.map((b) => b.id));
  for (const id of coreIds) {
    if (!present.has(id)) {
      changed = true;
      nextBuildings.push({
        id,
        level: 1,
        doneDay: null,
        prebuilt: true,
      });
    }
  }
  return changed ? { ...life, buildings: nextBuildings } : life;
}

export function getUsedBuildSlots(
  life: Pick<BaseLifeState, 'buildings'> | null | undefined,
  cfg?: Partial<BaseLifeConfig> | null
): number {
  if (!life?.buildings) return 0;
  let count = 0;
  for (const b of life.buildings) {
    if (isNoSlotBuilding(b.id, cfg)) continue;
    if (b.level > 0 || (b.doneDay !== null && b.doneDay !== undefined)) {
      count += 1;
    }
  }
  return count;
}

export interface CanBuildOptions {
  baseType?: BaseType;
  faction?: BaseFaction;
  payer?: BaseBuildPayer;
  commanderCredits?: number;
  nationWp?: number;
  commanderWp?: number;
  useCommanderWp?: boolean;
  nmStock?: number;
  nationBuffsCfg?: Partial<NationBuffsConfig> | null;
  travelCfg?: Partial<TravelConfig> | null;
  admiralBuildTimePct?: number;
}

export interface CanBuildResult {
  ok: boolean;
  reason?: BuildingCheckReason;
  requiredMk?: number;
  wpShortfall?: number;
  cost: number;
  nmCost: number;
  wpCost: number;
  days: number;
  bac: number;
  isBacStep: boolean;
}

export interface BaseBuildActionResult {
  ok: boolean;
  reason?: BuildingCheckReason;
  requiredMk?: number;
  wpShortfall?: number;
  cost?: number;
  nmCost?: number;
  wpCost?: number;
  days?: number;
  bac?: number;
  isBacStep?: boolean;
  refund?: number;
  payer?: BaseBuildPayer;
  pilot?: PilotAccount;
}

export interface StaffUsageResult {
  needed: number;
  available: number;
  crewUsed: number;
  share: number;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function getCatalogMap(
  cfg: BaseLifeConfig
): Map<string, BaseLifeBuildingDef> {
  const catalog =
    cfg.buildings?.catalog && cfg.buildings.catalog.length > 0
      ? cfg.buildings.catalog
      : DEFAULT_BASE_BUILDINGS;
  return new Map(catalog.map((b) => [b.id, b]));
}

export function toCompletedBuildingInputs(
  buildings: readonly BaseLifeBuildingState[]
): Array<{ id: string; level: number; prebuilt?: boolean }> {
  const out: Array<{ id: string; level: number; prebuilt?: boolean }> = [];
  for (const b of buildings) {
    if (b.level <= 0) continue;
    out.push({ id: b.id, level: b.level, prebuilt: b.prebuilt });
  }
  return out;
}

/**
 * Returns the effective tier of a base: min(5, mk + 1) for every base including the capital.
 * Capital keeps tier 5 for building slots and capitalOnly rules at the call site.
 */
export function getEffectiveBaseTier(
  life: Pick<BaseLifeState, 'buildings'> &
    Partial<
      Pick<
        BaseLifeState,
        'tier' | 'traits' | 'pop' | 'garrison' | 'support' | 'effectRows' | 'mkFloor' | 'capitalScaled'
      >
    >,
  cfg?: BaseLifeConfig,
  baseType?: BaseType
): number {
  const mk = getBaseMk(life, baseType);
  const tierCap = cfg?.tiers?.length ? Math.min(5, cfg.tiers.length) : 5;
  return Math.max(1, Math.min(tierCap, mk + 1));
}

/**
 * AUTO-BUILD-1a ITEM 1 + P2-1a ITEM 4: Number of simultaneous build crews for a base.
 * Today's formula + floor(buildQueuePlus) from base modifiers (Trung tâm chỉ huy bậc I +0, III +2, V +4).
 */
export function getBaseBuildCrews(
  life:
    | (Pick<BaseLifeState, 'buildings'> &
        Partial<
          Pick<
            BaseLifeState,
            'mkFloor' | 'tier' | 'traits' | 'effectRows' | 'capitalScaled'
          >
        >)
    | null
    | undefined,
  baseType: BaseType,
  cfg?: Partial<BaseLifeConfig> | null
): number {
  const crewsCfg = cfg?.buildings?.crews ?? DEFAULT_BASE_LIFE_BUILDINGS_CREWS;
  const rawBase = crewsCfg.byType?.[baseType] ?? crewsCfg.defaultCrews ?? 1;
  const baseCrews = Math.max(
    1,
    Number.isFinite(rawBase) ? Math.round(rawBase) : 1
  );
  const rawPerMk =
    crewsCfg.crewsPerMk?.[baseType] ?? crewsCfg.crewsPerMk?.default ?? 1;
  const perMk = Number.isFinite(rawPerMk) ? Math.max(0, rawPerMk) : 0;
  const mk = getBaseMk(life, baseType);
  const rawFloor = life?.mkFloor;
  const mkFloor =
    typeof rawFloor === 'number' && Number.isFinite(rawFloor) && rawFloor > 0
      ? Math.floor(rawFloor)
      : 0;
  const todayCrews = baseCrews + Math.floor(Math.max(0, mk - mkFloor) * perMk);

  const hasBuildings =
    Array.isArray(life?.buildings) && life.buildings.some((b) => b.level > 0);
  const hasEffects =
    Array.isArray(life?.effectRows) && life.effectRows.length > 0;
  if (!life || (!hasBuildings && !hasEffects)) {
    return todayCrews;
  }

  const resolvedCfg = cfg ? sanitizeBaseLifeConfig(cfg) : DEFAULT_BASE_LIFE_CONFIG;
  const mods = getBaseModifiers(
    {
      baseType,
      tier: life.tier,
      traits: life.traits,
      buildings: toCompletedBuildingInputs(life.buildings ?? []),
      allBuildings: life.buildings,
      staffAvailable: Number.MAX_SAFE_INTEGER,
      effects: life.effectRows,
      ...(life.mkFloor !== undefined ? { mkFloor: life.mkFloor } : {}),
      ...(life.capitalScaled !== undefined
        ? { capitalScaled: life.capitalScaled }
        : {}),
    },
    resolvedCfg
  );
  const extraCrews = Math.max(0, Math.floor(mods.extra.buildQueuePlus ?? 0));
  return todayCrews + extraCrews;
}

/**
 * ITEM 3: Returns staff needed by active buildings and available civilian staff (pop − garrison/support crew).
 */
export function getStaffUsage(
  life: BaseLifeState,
  cfg: BaseLifeConfig,
  baseType?: BaseType
): StaffUsageResult {
  const resolvedBaseType: BaseType =
    baseType ?? (life.tier >= 5 ? 'capital' : 'outpost');
  if (sanitizeBaseLifeJobsConfig(cfg.jobs).enabled) {
    const alloc = computeBuildingJobAllocations(life, resolvedBaseType, cfg);
    return {
      needed: alloc.totalJobs,
      available: alloc.workforce,
      crewUsed: alloc.gearCrews,
      share: alloc.staffingRatio,
    };
  }
  const effectiveTier = getEffectiveBaseTier(life, cfg, resolvedBaseType);
  const isCapital = resolvedBaseType === 'capital';
  const buildingMap = getCatalogMap(cfg);
  const prebuiltSet = new Set(getPrebuiltBuildingsForTier(effectiveTier, cfg));

  let needed = 0;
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
    needed += perLevelStaff * effectiveLevel;
  }

  // Crew used by garrison + support GEARs (via baseEconomy helper)
  const crewUsed = getBasePeopleUsed(
    { ...life, buildings: [] },
    resolvedBaseType,
    cfg
  );
  const available = Math.max(0, Math.round(life.pop) - crewUsed);
  const share =
    needed > 0 ? Math.min(1, Math.round((available / needed) * 1000) / 1000) : 1;

  return {
    needed: Math.round(needed),
    available,
    crewUsed,
    share,
  };
}

/**
 * ITEM 1 + P2-1a ITEM 4: Checks whether a building can be started/upgraded at a base and calculates its CR/NM/WP cost, bậc, & duration.
 */
export function canBuild(
  life: BaseLifeState,
  buildingId: string,
  cfg: BaseLifeConfig,
  _day: number,
  options?: CanBuildOptions
): CanBuildResult {
  const emptyMeta = { nmCost: 0, wpCost: 0, days: 0, bac: 1, isBacStep: false };
  if (!cfg.switches.buildings) {
    return { ok: false, reason: 'switch_off', cost: 0, ...emptyMeta };
  }

  const buildingMap = getCatalogMap(cfg);
  const def = buildingMap.get(buildingId);
  if (!def) {
    return { ok: false, reason: 'unknown_building', cost: 0, ...emptyMeta };
  }

  const baseType = options?.baseType;
  const isCapital =
    baseType === 'capital' || (baseType === undefined && life.tier >= 5);
  if (def.capitalOnly && !isCapital) {
    return { ok: false, reason: 'capital_only', cost: 0, ...emptyMeta };
  }
  if (def.notForCapital && isCapital) {
    return { ok: false, reason: 'not_for_capital', cost: 0, ...emptyMeta };
  }
  if (
    def.uniqueFaction &&
    options?.faction !== undefined &&
    options.faction !== def.uniqueFaction
  ) {
    return { ok: false, reason: 'faction_only', cost: 0, ...emptyMeta };
  }

  const mods = getBaseModifiers(
    {
      baseType,
      tier: life.tier,
      traits: life.traits,
      buildings: toCompletedBuildingInputs(life.buildings),
      allBuildings: life.buildings,
      pop: life.pop,
      garrison: life.garrison,
      support: life.support,
      effects: life.effectRows,
      ...(life.mkFloor !== undefined ? { mkFloor: life.mkFloor } : {}),
      ...(life.capitalScaled !== undefined
        ? { capitalScaled: life.capitalScaled }
        : {}),
    },
    cfg
  );
  const effectiveTier = mods.effectiveTier;
  const tierForMinCheck =
    def.capitalOnly && isCapital ? Math.min(5, cfg.tiers.length) : effectiveTier;
  if (tierForMinCheck < def.minTier) {
    return { ok: false, reason: 'tier_too_low', cost: 0, ...emptyMeta };
  }

  const existing = life.buildings.find((b) => b.id === buildingId);
  const currentLevel = existing ? Math.max(0, Math.round(existing.level)) : 0;
  if (currentLevel === 0 && (def.deployOnly === true || buildingId === 'trai_tam_cu')) {
    return { ok: false, reason: 'deploy_only', cost: 0, ...emptyMeta };
  }
  if (currentLevel >= def.maxLevel) {
    return {
      ok: false,
      reason: 'max_level',
      cost: 0,
      nmCost: 0,
      wpCost: 0,
      days: 0,
      bac: getBuildingBac(Math.max(1, currentLevel)),
      isBacStep: false,
    };
  }

  const nextLevel = currentLevel + 1;
  const bac = getBuildingBac(nextLevel);
  const isBacStep = nextLevel > 1 && (nextLevel - 1) % 3 === 0;

  const catalogRawCost = getBuildingRawCostAtLevel(def, nextLevel);
  const rawCost =
    buildingId === SUB_GATE_BUILDING_ID &&
    typeof options?.travelCfg?.subGateCost === 'number' &&
    Number.isFinite(options.travelCfg.subGateCost)
      ? Math.max(0, Math.round(options.travelCfg.subGateCost))
      : catalogRawCost;
  const buildCostPct = mods.extra.buildCostPct ?? 0;
  const cost = Math.max(
    0,
    Math.round(
      buildCostPct !== 0
        ? applyReductionFloor(rawCost, buildCostPct, options?.nationBuffsCfg)
        : rawCost
    )
  );

  const resolvedBaseType: BaseType =
    baseType ?? (isCapital ? 'capital' : 'outpost');
  const rules = cfg.buildings.buildingRules ?? DEFAULT_BASE_LIFE_BUILDING_RULES;
  const bacMults =
    Array.isArray(rules.bacTimeMult) && rules.bacTimeMult.length > 0
      ? rules.bacTimeMult
      : DEFAULT_BASE_LIFE_BUILDING_RULES.bacTimeMult;
  const bacMult =
    bacMults[Math.max(0, Math.min(bacMults.length - 1, bac - 1))] ?? 1;
  const baseDays = Math.max(1, Math.round(cfg.buildings.baseBuildDays));
  const rawBacDays = baseDays * bacMult;
  const typeBuildTimePct = rules.byType?.[resolvedBaseType]?.buildTimePct ?? 0;
  const typeMult = Math.max(0, 1 + typeBuildTimePct / 100);
  const discountFirstN = Math.max(0, Math.floor(cfg.buildings.discountFirstN));
  const buildsStarted = Math.max(0, Math.floor(life.buildsStarted ?? 0));
  const firstNMult =
    buildsStarted < discountFirstN ? cfg.buildings.discountPct / 100 : 1;
  const extraBuildTimePct =
    (mods.extra.buildTimePct ?? 0) + (options?.admiralBuildTimePct ?? 0);
  const extraMult = Math.max(0, 1 + extraBuildTimePct / 100);
  const combinedDays = rawBacDays * typeMult * firstNMult * extraMult;
  const floorDays = applyReductionFloor(rawBacDays, -100, options?.nationBuffsCfg);
  const days = Math.max(1, Math.round(Math.max(floorDays, combinedDays)));

  // P2-2: bậc step NM cost = nmPerBac * b^2 governed by baseLife.nano.enabled; missing nmStock counts as 0.
  const hasNmSystem = sanitizeBaseLifeNanoConfig(cfg.nano).enabled;
  const nmPerBac =
    typeof def.nmPerBac === 'number' && Number.isFinite(def.nmPerBac)
      ? Math.max(0, def.nmPerBac)
      : DEFAULT_BUILDING_NM_PER_BAC;
  const nmCost =
    isBacStep && hasNmSystem ? Math.max(0, Math.round(nmPerBac * bac * bac)) : 0;

  const wpPerBac =
    typeof def.wpPerBac === 'number' && Number.isFinite(def.wpPerBac)
      ? Math.max(0, def.wpPerBac)
      : DEFAULT_BUILDING_WP_PER_BAC;
  const wpCost = isBacStep ? Math.max(0, Math.round(wpPerBac * (bac - 1))) : 0;

  const resultMeta = { cost, nmCost, wpCost, days, bac, isBacStep };

  // BR-3a bậc rule: target level L allowed only when ceil(L / 3) <= mk + 1.
  const mk = getBaseMk(life, baseType);
  if (bac > mk + 1) {
    return {
      ok: false,
      reason: 'mk_too_low',
      requiredMk: bac - 1,
      ...resultMeta,
    };
  }

  const thisBuildingInProgress =
    existing !== undefined &&
    existing.doneDay !== null &&
    existing.doneDay !== undefined;
  if (thisBuildingInProgress) {
    return { ok: false, reason: 'build_in_progress', ...resultMeta };
  }

  const runningBuilds = life.buildings.filter(
    (b) => b.doneDay !== null && b.doneDay !== undefined
  ).length;
  const crews = getBaseBuildCrews(life, resolvedBaseType, cfg);
  if (runningBuilds >= crews) {
    return { ok: false, reason: 'crews_busy', ...resultMeta };
  }

  // Only a NEW building requires a free slot (= getBaseBuildSlots; capitalScale scales slots for new-world capitals;
  // core buildings and mo_rong never need and never consume a build slot).
  if (currentLevel === 0 && !isNoSlotBuilding(buildingId, cfg)) {
    const tierSlots = getBaseBuildSlots(life, resolvedBaseType, cfg);
    const usedSlots = getUsedBuildSlots(life, cfg);
    if (usedSlots >= tierSlots) {
      return { ok: false, reason: 'no_slot', ...resultMeta };
    }
  }

  const payer: BaseBuildPayer = options?.payer ?? 'base';
  if (payer === 'base') {
    if (life.fund < cost) {
      return { ok: false, reason: 'not_enough_money', ...resultMeta };
    }
  } else if (payer === 'commander') {
    if (
      options?.commanderCredits !== undefined &&
      options.commanderCredits < cost
    ) {
      return { ok: false, reason: 'not_enough_money', ...resultMeta };
    }
  }

  if (nmCost > 0) {
    const availableNm =
      typeof options?.nmStock === 'number' && Number.isFinite(options.nmStock)
        ? Math.max(0, options.nmStock)
        : Math.max(0, life.nmStock ?? 0);
    if (availableNm < nmCost) {
      return { ok: false, reason: 'not_enough_nm', ...resultMeta };
    }
  }

  if (wpCost > 0) {
    const baseWp = Math.max(0, Math.floor(life.fundWp ?? 0));
    const nationWp =
      typeof options?.nationWp === 'number' && Number.isFinite(options.nationWp)
        ? Math.max(0, Math.floor(options.nationWp))
        : 0;
    const shortfall = wpCost - baseWp - nationWp;
    if (shortfall > 0) {
      const cmdrWp =
        options?.useCommanderWp &&
        options?.faction === 'allied' &&
        typeof options.commanderWp === 'number' &&
        Number.isFinite(options.commanderWp)
          ? Math.max(0, Math.floor(options.commanderWp))
          : 0;
      if (!options?.useCommanderWp || options?.faction !== 'allied' || cmdrWp < shortfall) {
        return {
          ok: false,
          reason: 'not_enough_wp',
          wpShortfall: shortfall,
          ...resultMeta,
        };
      }
    }
  }

  return { ok: true, ...resultMeta };
}

/**
 * ITEM 2 + P2-1a ITEM 4: Starts constructing or upgrading a building at a base, paid from base fund, commander credits, or nation fund,
 * plus bậc-step WP (base fundWp first, then faction nation WP) and NM when active.
 */
export function startBaseBuild(
  pilot: PilotAccount,
  sectorId: string,
  buildingId: string,
  payer: BaseBuildPayer,
  rawCfg?: Partial<BaseLifeConfig> | null,
  dayOverride?: number,
  options?: {
    allowAnyFaction?: boolean;
    useCommanderWp?: boolean;
    nationBuffsCfg?: Partial<NationBuffsConfig> | null;
  }
): BaseBuildActionResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  if (!cfg.switches.buildings) {
    return { ok: false, reason: 'switch_off' };
  }

  const node = getMapNodeById(sectorId);
  const st = pilot.baseStates?.[sectorId];
  if (
    !node ||
    !st ||
    (!options?.allowAnyFaction && st.faction !== 'allied')
  ) {
    return { ok: false, reason: 'not_allied' };
  }
  const life = st.life;
  if (!life) {
    return { ok: false, reason: 'switch_off' };
  }

  const day = Math.max(
    0,
    Math.floor(dayOverride ?? pilot.worldClock?.worldDay ?? 0)
  );
  const nationWpAvailable =
    st.faction === 'allied'
      ? Math.max(0, Math.floor(pilot.nationWp ?? 0))
      : st.faction === 'hostile'
        ? Math.max(0, Math.floor(pilot.enemyFaction?.fundWp ?? 0))
        : 0;
  const commanderWpAvailable =
    st.faction === 'allied'
      ? Math.max(0, Math.floor(pilot.warPoints ?? 0))
      : 0;
  const admBaseMods = getBaseAdmiralMods(pilot, sectorId);
  const check = canBuild(life, buildingId, cfg, day, {
    baseType: node.baseType,
    faction: st.faction,
    payer,
    commanderCredits: pilot.credits,
    nationWp: nationWpAvailable,
    commanderWp: commanderWpAvailable,
    useCommanderWp: options?.useCommanderWp === true,
    ...(typeof life.nmStock === 'number' ? { nmStock: life.nmStock } : {}),
    nationBuffsCfg: options?.nationBuffsCfg,
    admiralBuildTimePct:
      admBaseMods.baseBuildSpeedPct > 0 ? -admBaseMods.baseBuildSpeedPct : 0,
  });
  if (!check.ok) {
    return {
      ok: false,
      reason: check.reason,
      ...(check.requiredMk !== undefined ? { requiredMk: check.requiredMk } : {}),
      ...(check.wpShortfall !== undefined ? { wpShortfall: check.wpShortfall } : {}),
      cost: check.cost,
      nmCost: check.nmCost,
      wpCost: check.wpCost,
      days: check.days,
      bac: check.bac,
      isBacStep: check.isBacStep,
    };
  }

  const baseWpBefore = Math.max(0, Math.floor(life.fundWp ?? 0));
  const wpFromBase = Math.min(baseWpBefore, check.wpCost);
  const wpFromNation = Math.min(
    nationWpAvailable,
    Math.max(0, check.wpCost - wpFromBase)
  );
  const wpFromCommander =
    options?.useCommanderWp === true && st.faction === 'allied'
      ? Math.max(0, check.wpCost - wpFromBase - wpFromNation)
      : 0;

  const doneDay = day + check.days;
  const idx = life.buildings.findIndex((b) => b.id === buildingId);
  const buildMeta = {
    doneDay,
    buildPayer: payer,
    buildCost: check.cost,
    buildDays: check.days,
    ...(check.nmCost > 0 ? { buildNmCost: check.nmCost } : {}),
    ...(check.wpCost > 0 ? { buildWpCost: check.wpCost } : {}),
    ...(wpFromNation > 0 ? { buildWpNationPaid: wpFromNation } : {}),
    ...(wpFromCommander > 0 ? { buildWpCommanderPaid: wpFromCommander } : {}),
  };
  const nextBuildings: BaseLifeBuildingState[] =
    idx >= 0
      ? life.buildings.map((b, i) =>
          i === idx
            ? {
                ...b,
                ...buildMeta,
              }
            : b
        )
      : [
          ...life.buildings,
          {
            id: buildingId,
            level: 0,
            prebuilt: false,
            ...buildMeta,
          },
        ];

  let nextGov = life.gov;
  if (nextGov) {
    const clearPin = nextGov.pinned === buildingId;
    const clearPause =
      !options?.allowAnyFaction &&
      nextGov.pausedUntil !== undefined &&
      nextGov.pausedUntil[buildingId] !== undefined;
    if (clearPin || clearPause) {
      const updatedGov = { ...nextGov };
      if (clearPin) {
        delete updatedGov.pinned;
      }
      if (clearPause && updatedGov.pausedUntil) {
        const nextPaused = { ...updatedGov.pausedUntil };
        delete nextPaused[buildingId];
        if (Object.keys(nextPaused).length > 0) {
          updatedGov.pausedUntil = nextPaused;
        } else {
          delete updatedGov.pausedUntil;
        }
      }
      nextGov = Object.keys(updatedGov).length > 0 ? updatedGov : undefined;
    }
  }

  const currentMonth = Math.max(1, Math.floor(pilot.campaignMonth || 1));
  const nextLife: BaseLifeState = {
    ...life,
    fund:
      payer === 'base'
        ? Math.max(0, Math.round(life.fund - check.cost))
        : life.fund,
    ...(wpFromBase > 0
      ? { fundWp: Math.max(0, baseWpBefore - wpFromBase) }
      : {}),
    ...(check.nmCost > 0
      ? {
          nmStock: Math.max(0, Math.round((life.nmStock ?? 0) - check.nmCost)),
          lastNmMonth: recordNmMonthDelta(life, currentMonth, {
            spent: check.nmCost,
          }),
        }
      : {}),
    buildings: nextBuildings,
    buildsStarted: Math.max(0, Math.floor(life.buildsStarted ?? 0)) + 1,
  };
  if (nextGov !== undefined) {
    nextLife.gov = nextGov;
  } else if ('gov' in nextLife) {
    delete nextLife.gov;
  }

  const nextPilot: PilotAccount = {
    ...pilot,
    credits:
      payer === 'commander' ? pilot.credits - check.cost : pilot.credits,
    ...(wpFromCommander > 0
      ? {
          warPoints: Math.max(
            0,
            Math.floor(pilot.warPoints ?? 0) - wpFromCommander
          ),
        }
      : {}),
    ...(wpFromNation > 0 && st.faction === 'allied'
      ? { nationWp: Math.max(0, Math.floor(pilot.nationWp ?? 0) - wpFromNation) }
      : {}),
    ...(wpFromNation > 0 && st.faction === 'hostile' && pilot.enemyFaction
      ? {
          enemyFaction: {
            ...pilot.enemyFaction,
            fundWp: Math.max(
              0,
              Math.floor(pilot.enemyFaction.fundWp ?? 0) - wpFromNation
            ),
          },
        }
      : {}),
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...st,
        life: nextLife,
      },
    },
  };

  return {
    ok: true,
    cost: check.cost,
    nmCost: check.nmCost,
    wpCost: check.wpCost,
    days: check.days,
    bac: check.bac,
    isBacStep: check.isBacStep,
    payer,
    pilot: nextPilot,
  };
}

/**
 * ITEM 2: Cancels the active build at an allied base and refunds 50% of its cost to the original payer.
 */
export function cancelBaseBuild(
  pilot: PilotAccount,
  sectorId: string,
  buildingId?: string,
  rawCfg?: Partial<BaseLifeConfig> | null,
  dayOverride?: number
): BaseBuildActionResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  if (!cfg.switches.buildings) {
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

  const activeIdx = life.buildings.findIndex(
    (b) =>
      b.doneDay !== null &&
      b.doneDay !== undefined &&
      (!buildingId || b.id === buildingId)
  );
  if (activeIdx < 0) {
    return { ok: false, reason: 'no_active_build' };
  }

  const active = life.buildings[activeIdx];
  const buildingMap = getCatalogMap(cfg);
  const def = buildingMap.get(active.id);
  const fallbackCost = def
    ? getBuildingRawCostAtLevel(def, active.level + 1)
    : 0;
  const paidCost = Math.max(0, Math.round(active.buildCost ?? fallbackCost));
  const refund = Math.round(paidCost * 0.5);
  const payer: BaseBuildPayer = active.buildPayer ?? 'base';
  const paidWp = Math.max(0, Math.round(active.buildWpCost ?? 0));
  const paidWpNation = Math.min(
    paidWp,
    Math.max(0, Math.round(active.buildWpNationPaid ?? 0))
  );
  const paidWpCommander = Math.min(
    Math.max(0, paidWp - paidWpNation),
    Math.max(0, Math.round(active.buildWpCommanderPaid ?? 0))
  );
  const paidWpBase = Math.max(0, paidWp - paidWpNation - paidWpCommander);
  const refundWpBase = Math.round(paidWpBase * 0.5);
  const refundWpNation = Math.round(paidWpNation * 0.5);
  const refundWpCommander = Math.round(paidWpCommander * 0.5);
  const paidNm = Math.max(0, Math.round(active.buildNmCost ?? 0));
  const refundNm = Math.round(paidNm * 0.5);

  const nextBuildings: BaseLifeBuildingState[] = [];
  for (let i = 0; i < life.buildings.length; i++) {
    const b = life.buildings[i];
    if (i !== activeIdx) {
      nextBuildings.push(b);
      continue;
    }
    if (b.level > 0) {
      const {
        buildPayer: _p,
        buildCost: _c,
        buildDays: _d,
        buildNmCost: _nm,
        buildWpCost: _wp,
        buildWpNationPaid: _wpn,
        buildWpCommanderPaid: _wpc,
        ...rest
      } = b;
      nextBuildings.push({
        ...rest,
        doneDay: null,
      });
    }
    // New level-0 building is removed completely to free the slot
  }

  const day = Math.max(
    0,
    Math.floor(dayOverride ?? pilot.worldClock?.worldDay ?? 0)
  );
  const pauseDays = sanitizeAutoBuildConfig(cfg.autoBuild).cancelPauseDays;
  const nextLife: BaseLifeState = {
    ...life,
    fund: payer === 'base' ? Math.round(life.fund + refund) : life.fund,
    ...(refundWpBase > 0
      ? { fundWp: Math.round((life.fundWp ?? 0) + refundWpBase) }
      : {}),
    ...(refundNm > 0
      ? { nmStock: Math.round((life.nmStock ?? 0) + refundNm) }
      : {}),
    buildings: nextBuildings,
    ...(pauseDays > 0
      ? {
          gov: {
            ...(life.gov ?? {}),
            pausedUntil: {
              ...(life.gov?.pausedUntil ?? {}),
              [active.id]: day + pauseDays,
            },
          },
        }
      : {}),
  };

  const nextNationLedger =
    payer === 'nation' && refund > 0
      ? appendNationLedger(pilot.nationLedger, {
          day,
          kind: 'build_aid',
          amount: refund,
          sectorId,
        })
      : undefined;

  return {
    ok: true,
    refund,
    payer,
    pilot: {
      ...pilot,
      credits: payer === 'commander' ? pilot.credits + refund : pilot.credits,
      ...(payer === 'nation'
        ? { nationFund: Math.round((pilot.nationFund ?? 0) + refund) }
        : {}),
      ...(refundWpNation > 0
        ? { nationWp: Math.round((pilot.nationWp ?? 0) + refundWpNation) }
        : {}),
      ...(refundWpCommander > 0
        ? { warPoints: Math.round((pilot.warPoints ?? 0) + refundWpCommander) }
        : {}),
      ...(nextNationLedger !== undefined
        ? { nationLedger: nextNationLedger }
        : {}),
      baseStates: {
        ...pilot.baseStates,
        [sectorId]: {
          ...st,
          life: nextLife,
        },
      },
    },
  };
}

/**
 * ITEM 2 helper for `runLifeUpdate`: completes any building with `day >= doneDay`
 * (level +1, doneDay = null) and emits `'building'` news for allied bases.
 */
export function completeFinishedBuildingsForLife(
  life: BaseLifeState,
  sectorId: string,
  isAllied: boolean,
  day: number,
  cfg: BaseLifeConfig
): { life: BaseLifeState; news: WorldNewsEntry[] } {
  if (!cfg.switches.buildings) {
    return { life, news: [] };
  }
  const safeDay = Math.max(0, Math.floor(day));
  const buildingMap = getCatalogMap(cfg);
  const mkBefore = getBaseMk(life);
  let changed = false;
  const news: WorldNewsEntry[] = [];

  const nextBuildings = life.buildings.map((b) => {
    if (b.doneDay === null || b.doneDay === undefined || safeDay < b.doneDay) {
      return b;
    }
    changed = true;
    const def = buildingMap.get(b.id);
    const maxLv = def ? def.maxLevel : b.level + 1;
    const nextLevel = Math.min(maxLv, Math.max(0, Math.round(b.level)) + 1);
    if (isAllied) {
      news.push({
        day: safeDay,
        kind: 'building',
        sectorId,
        params: {
          buildingId: b.id,
          nameVi: def ? getBuildingDisplayName(def, nextLevel) : b.id,
          nameEn: def?.nameEn ?? b.id,
          level: nextLevel,
        },
      });
    }
    const {
      buildPayer: _p,
      buildCost: _c,
      buildDays: _d,
      buildNmCost: _nm,
      buildWpCost: _wp,
      buildWpNationPaid: _wpn,
      buildWpCommanderPaid: _wpc,
      ...rest
    } = b;
    return {
      ...rest,
      level: nextLevel,
      doneDay: null,
    };
  });

  if (!changed) {
    return { life, news };
  }

  const mkAfter = getBaseMk({
    buildings: nextBuildings,
    ...(life.mkFloor !== undefined ? { mkFloor: life.mkFloor } : {}),
  });
  if (mkAfter > mkBefore && isAllied) {
    news.push({
      day: safeDay,
      kind: 'building',
      sectorId,
      params: {
        type: 'mk_up',
        mk: mkAfter,
        mkLabel: formatMkLabel(mkAfter),
      },
    });
  }

  return {
    life: {
      ...life,
      buildings: nextBuildings,
    },
    news,
  };
}

export interface AutoExpansionResult {
  pilot: PilotAccount;
  startedSectorIds: string[];
  news: WorldNewsEntry[];
}

/**
 * BR-3a monthly auto-upgrade: for every base of BOTH factions, if level >= 10*(mk+1),
 * "Mở rộng căn cứ" level < mk+1, no build is running, and base fund can pay,
 * starts "Mở rộng căn cứ" via the exact same `startBaseBuild` path as a player build.
 */
export function runMonthlyAutoExpansionForBases(
  pilot: PilotAccount,
  rawCfg?: Partial<BaseLifeConfig> | null,
  dayOverride?: number
): AutoExpansionResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  if (!cfg.switches.buildings || sanitizeAutoBuildConfig(cfg.autoBuild).enabled) {
    return { pilot, startedSectorIds: [], news: [] };
  }
  const day = Math.max(
    0,
    Math.floor(dayOverride ?? pilot.worldClock?.worldDay ?? 0)
  );
  let working = pilot;
  const startedSectorIds: string[] = [];
  const emittedNews: WorldNewsEntry[] = [];

  for (const node of getMapNodes()) {
    const st = working.baseStates?.[node.id];
    const life = st?.life;
    if (!st || !life) continue;
    if (st.faction !== 'allied' && st.faction !== 'hostile') continue;

    const level = getBaseLevel(life);
    const mk = getBaseMk(life, node.baseType);
    const targetMk = mk + 1;
    if (level < 10 * targetMk) continue;

    const expLevel = getExpansionBuildingLevel(life);
    if (expLevel >= targetMk) continue;

    const expRunning = life.buildings.some(
      (b) =>
        b.id === 'mo_rong' && b.doneDay !== null && b.doneDay !== undefined
    );
    if (expRunning) continue;

    const res = startBaseBuild(
      working,
      node.id,
      'mo_rong',
      'base',
      cfg,
      day,
      { allowAnyFaction: true }
    );
    if (!res.ok || !res.pilot) continue;

    working = res.pilot;
    startedSectorIds.push(node.id);
    if (st.faction === 'allied') {
      emittedNews.push({
        day,
        kind: 'building',
        sectorId: node.id,
        params: {
          type: 'auto_expansion',
          buildingId: 'mo_rong',
          level: expLevel + 1,
          cost: res.cost ?? 0,
        },
      });
    }
  }

  if (emittedNews.length > 0) {
    const newsCap = Math.max(0, Math.floor(cfg.newsSize));
    const merged = [...(working.worldNews ?? []), ...emittedNews];
    const nextWorldNews =
      newsCap === 0
        ? []
        : merged.length > newsCap
          ? merged.slice(merged.length - newsCap)
          : merged;
    working = {
      ...working,
      worldNews: nextWorldNews,
    };
  }

  return { pilot: working, startedSectorIds, news: emittedNews };
}
