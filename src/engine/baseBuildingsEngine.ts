import {
  DEFAULT_BASE_BUILDINGS,
  getPrebuiltBuildingsForTier,
  SUB_GATE_BUILDING_ID,
} from '../data/baseBuildings';
import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  BaseBuildPayer,
  BaseLifeBuildingDef,
  BaseLifeBuildingState,
  BaseLifeConfig,
  BaseLifeState,
  BaseType,
  NationBuffsConfig,
  PilotAccount,
  TravelConfig,
  WorldNewsEntry,
} from '../types/game';
import { getBasePeopleUsed } from './baseEconomy';
import { appendNationLedger } from './nationInbox';
import {
  DEFAULT_BASE_LIFE_BUILDINGS_CREWS,
  sanitizeAutoBuildConfig,
  sanitizeBaseLifeConfig,
} from './baseLifeConfig';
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

export type BuildingCheckReason =
  | 'switch_off'
  | 'not_allied'
  | 'unknown_building'
  | 'capital_only'
  | 'not_for_capital'
  | 'tier_too_low'
  | 'mk_too_low'
  | 'max_level'
  | 'build_in_progress'
  | 'crews_busy'
  | 'no_slot'
  | 'not_enough_money'
  | 'no_active_build';

export const NO_SLOT_BUILDING_IDS: readonly string[] = ['khu_dan_cu', 'mo_rong'];

const NO_SLOT_BUILDING_ID_SET = new Set<string>(NO_SLOT_BUILDING_IDS);

export function getUsedBuildSlots(
  life: Pick<BaseLifeState, 'buildings'> | null | undefined
): number {
  if (!life?.buildings) return 0;
  let count = 0;
  for (const b of life.buildings) {
    if (NO_SLOT_BUILDING_ID_SET.has(b.id)) continue;
    if (b.level > 0 || (b.doneDay !== null && b.doneDay !== undefined)) {
      count += 1;
    }
  }
  return count;
}

export interface CanBuildOptions {
  baseType?: BaseType;
  payer?: BaseBuildPayer;
  commanderCredits?: number;
  nationBuffsCfg?: Partial<NationBuffsConfig> | null;
  travelCfg?: Partial<TravelConfig> | null;
  admiralBuildTimePct?: number;
}

export interface CanBuildResult {
  ok: boolean;
  reason?: BuildingCheckReason;
  requiredMk?: number;
  cost: number;
  days: number;
}

export interface BaseBuildActionResult {
  ok: boolean;
  reason?: BuildingCheckReason;
  requiredMk?: number;
  cost?: number;
  days?: number;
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
 * AUTO-BUILD-1a ITEM 1: Number of simultaneous build crews for a base.
 * max(1, byType[baseType] ?? defaultCrews) + floor(max(0, getBaseMk(life) - (life.mkFloor ?? 0)) * (crewsPerMk[baseType] ?? crewsPerMk.default)).
 */
export function getBaseBuildCrews(
  life:
    | (Pick<BaseLifeState, 'buildings'> & Partial<Pick<BaseLifeState, 'mkFloor'>>)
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
  return baseCrews + Math.floor(Math.max(0, mk - mkFloor) * perMk);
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
 * ITEM 1: Checks whether a building can be started/upgraded at a base and calculates its cost & duration.
 */
export function canBuild(
  life: BaseLifeState,
  buildingId: string,
  cfg: BaseLifeConfig,
  _day: number,
  options?: CanBuildOptions
): CanBuildResult {
  if (!cfg.switches.buildings) {
    return { ok: false, reason: 'switch_off', cost: 0, days: 0 };
  }

  const buildingMap = getCatalogMap(cfg);
  const def = buildingMap.get(buildingId);
  if (!def) {
    return { ok: false, reason: 'unknown_building', cost: 0, days: 0 };
  }

  const baseType = options?.baseType;
  const isCapital =
    baseType === 'capital' || (baseType === undefined && life.tier >= 5);
  if (def.capitalOnly && !isCapital) {
    return { ok: false, reason: 'capital_only', cost: 0, days: 0 };
  }
  if (def.notForCapital && isCapital) {
    return { ok: false, reason: 'not_for_capital', cost: 0, days: 0 };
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
    return { ok: false, reason: 'tier_too_low', cost: 0, days: 0 };
  }

  const existing = life.buildings.find((b) => b.id === buildingId);
  const currentLevel = existing ? Math.max(0, Math.round(existing.level)) : 0;
  if (currentLevel >= def.maxLevel) {
    return { ok: false, reason: 'max_level', cost: 0, days: 0 };
  }

  const nextLevel = currentLevel + 1;
  const catalogRawCost =
    def.costByLevel[nextLevel - 1] ??
    def.costByLevel[def.costByLevel.length - 1] ??
    0;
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

  const baseDays = Math.max(1, Math.round(cfg.buildings.baseBuildDays));
  const discountFirstN = Math.max(0, Math.floor(cfg.buildings.discountFirstN));
  const buildsStarted = Math.max(0, Math.floor(life.buildsStarted ?? 0));
  const discountedDays =
    buildsStarted < discountFirstN
      ? Math.max(1, Math.round(baseDays * (cfg.buildings.discountPct / 100)))
      : baseDays;
  const buildTimePct =
    (mods.extra.buildTimePct ?? 0) + (options?.admiralBuildTimePct ?? 0);
  const days =
    buildTimePct !== 0
      ? Math.max(
          1,
          Math.round(
            applyReductionFloor(
              discountedDays,
              buildTimePct,
              options?.nationBuffsCfg
            )
          )
        )
      : discountedDays;

  // BR-3a bậc rule: target level L allowed only when ceil(L / 3) <= mk + 1.
  const mk = getBaseMk(life, baseType);
  const requiredBac = Math.ceil(nextLevel / 3);
  if (requiredBac > mk + 1) {
    return {
      ok: false,
      reason: 'mk_too_low',
      requiredMk: requiredBac - 1,
      cost,
      days,
    };
  }

  const thisBuildingInProgress =
    existing !== undefined &&
    existing.doneDay !== null &&
    existing.doneDay !== undefined;
  if (thisBuildingInProgress) {
    return { ok: false, reason: 'build_in_progress', cost, days };
  }

  const resolvedBaseTypeForCrews: BaseType =
    baseType ?? (isCapital ? 'capital' : 'outpost');
  const runningBuilds = life.buildings.filter(
    (b) => b.doneDay !== null && b.doneDay !== undefined
  ).length;
  const crews = getBaseBuildCrews(life, resolvedBaseTypeForCrews, cfg);
  if (runningBuilds >= crews) {
    return { ok: false, reason: 'crews_busy', cost, days };
  }

  // Only a NEW building requires a free slot (= getBaseBuildSlots; capitalScale scales slots for new-world capitals;
  // NO_SLOT_BUILDING_IDS never need and never consume a build slot).
  if (currentLevel === 0 && !NO_SLOT_BUILDING_ID_SET.has(buildingId)) {
    const resolvedBaseType: BaseType =
      baseType ?? (isCapital ? 'capital' : 'outpost');
    const tierSlots = getBaseBuildSlots(life, resolvedBaseType, cfg);
    const usedSlots = getUsedBuildSlots(life);
    if (usedSlots >= tierSlots) {
      return { ok: false, reason: 'no_slot', cost, days };
    }
  }

  const payer: BaseBuildPayer = options?.payer ?? 'base';
  if (payer === 'base') {
    if (life.fund < cost) {
      return { ok: false, reason: 'not_enough_money', cost, days };
    }
  } else if (payer === 'commander') {
    if (
      options?.commanderCredits !== undefined &&
      options.commanderCredits < cost
    ) {
      return { ok: false, reason: 'not_enough_money', cost, days };
    }
  }

  return { ok: true, cost, days };
}

/**
 * ITEM 2: Starts constructing or upgrading a building at an allied base, paid from base fund, commander credits, or nation fund.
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
  const admBaseMods = getBaseAdmiralMods(pilot, sectorId);
  const check = canBuild(life, buildingId, cfg, day, {
    baseType: node.baseType,
    payer,
    commanderCredits: pilot.credits,
    nationBuffsCfg: options?.nationBuffsCfg,
    admiralBuildTimePct:
      admBaseMods.baseBuildSpeedPct > 0 ? -admBaseMods.baseBuildSpeedPct : 0,
  });
  if (!check.ok) {
    return {
      ok: false,
      reason: check.reason,
      ...(check.requiredMk !== undefined ? { requiredMk: check.requiredMk } : {}),
      cost: check.cost,
      days: check.days,
    };
  }

  const doneDay = day + check.days;
  const idx = life.buildings.findIndex((b) => b.id === buildingId);
  const nextBuildings: BaseLifeBuildingState[] =
    idx >= 0
      ? life.buildings.map((b, i) =>
          i === idx
            ? {
                ...b,
                doneDay,
                buildPayer: payer,
                buildCost: check.cost,
                buildDays: check.days,
              }
            : b
        )
      : [
          ...life.buildings,
          {
            id: buildingId,
            level: 0,
            doneDay,
            prebuilt: false,
            buildPayer: payer,
            buildCost: check.cost,
            buildDays: check.days,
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

  const nextLife: BaseLifeState = {
    ...life,
    fund:
      payer === 'base'
        ? Math.max(0, Math.round(life.fund - check.cost))
        : life.fund,
    buildings: nextBuildings,
    buildsStarted: Math.max(0, Math.floor(life.buildsStarted ?? 0)) + 1,
  };
  if (nextGov !== undefined) {
    nextLife.gov = nextGov;
  } else if ('gov' in nextLife) {
    delete nextLife.gov;
  }

  return {
    ok: true,
    cost: check.cost,
    days: check.days,
    payer,
    pilot: {
      ...pilot,
      credits:
        payer === 'commander' ? pilot.credits - check.cost : pilot.credits,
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
    ? (def.costByLevel[active.level] ??
      def.costByLevel[def.costByLevel.length - 1] ??
      0)
    : 0;
  const paidCost = Math.max(0, Math.round(active.buildCost ?? fallbackCost));
  const refund = Math.round(paidCost * 0.5);
  const payer: BaseBuildPayer = active.buildPayer ?? 'base';

  const nextBuildings: BaseLifeBuildingState[] = [];
  for (let i = 0; i < life.buildings.length; i++) {
    const b = life.buildings[i];
    if (i !== activeIdx) {
      nextBuildings.push(b);
      continue;
    }
    if (b.level > 0) {
      const { buildPayer: _p, buildCost: _c, buildDays: _d, ...rest } = b;
      nextBuildings.push({ ...rest, doneDay: null });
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
          nameVi: def?.nameVi ?? b.id,
          nameEn: def?.nameEn ?? b.id,
          level: nextLevel,
        },
      });
    }
    const { buildPayer: _p, buildCost: _c, buildDays: _d, ...rest } = b;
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
