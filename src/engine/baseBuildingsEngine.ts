import {
  DEFAULT_BASE_BUILDINGS,
  getPrebuiltBuildingsForTier,
} from '../data/baseBuildings';
import { getMapNodeById } from '../data/maps';
import type {
  BaseLifeBuildingDef,
  BaseLifeBuildingState,
  BaseLifeConfig,
  BaseLifeState,
  BaseType,
  PilotAccount,
  WorldNewsEntry,
} from '../types/game';
import {
  getBasePeopleUsed,
  type BaseEconomyPayer,
} from './baseEconomy';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getBaseModifiers } from './baseModifiers';

export type BuildingCheckReason =
  | 'switch_off'
  | 'not_allied'
  | 'unknown_building'
  | 'capital_only'
  | 'not_for_capital'
  | 'tier_too_low'
  | 'max_level'
  | 'build_in_progress'
  | 'no_slot'
  | 'not_enough_money'
  | 'no_active_build';

export interface CanBuildOptions {
  baseType?: BaseType;
  payer?: BaseEconomyPayer;
  commanderCredits?: number;
}

export interface CanBuildResult {
  ok: boolean;
  reason?: BuildingCheckReason;
  cost: number;
  days: number;
}

export interface BaseBuildActionResult {
  ok: boolean;
  reason?: BuildingCheckReason;
  cost?: number;
  days?: number;
  refund?: number;
  payer?: BaseEconomyPayer;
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

function toCompletedBuildingInputs(
  buildings: readonly BaseLifeBuildingState[]
): Array<{ id: string; level: number; prebuilt?: boolean }> {
  const out: Array<{ id: string; level: number; prebuilt?: boolean }> = [];
  for (const b of buildings) {
    if (b.doneDay !== null && b.doneDay !== undefined) continue;
    if (b.level <= 0) continue;
    out.push({ id: b.id, level: b.level, prebuilt: b.prebuilt });
  }
  return out;
}

/**
 * Returns the effective tier of a base after applying completed "Mở rộng căn cứ" upgrades (cap 4; capitals unchanged).
 */
export function getEffectiveBaseTier(
  life: Pick<BaseLifeState, 'tier' | 'traits' | 'buildings' | 'pop' | 'garrison' | 'support'> & {
    effectRows?: BaseLifeState['effectRows'];
  },
  cfg: BaseLifeConfig,
  baseType?: BaseType
): number {
  return getBaseModifiers(
    {
      baseType,
      tier: life.tier,
      traits: life.traits,
      buildings: toCompletedBuildingInputs(life.buildings),
      pop: life.pop,
      garrison: life.garrison,
      support: life.support,
      effects: life.effectRows,
    },
    cfg
  ).effectiveTier;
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
  const tierCount = Math.max(1, cfg.tiers.length);
  const baseTier = clamp(
    Math.round(life.tier || cfg.startTierByType[resolvedBaseType] || 1),
    1,
    tierCount
  );
  const isCapital = resolvedBaseType === 'capital' || baseTier >= 5;
  const buildingMap = getCatalogMap(cfg);
  const prebuiltSet = new Set(getPrebuiltBuildingsForTier(baseTier, cfg));

  let needed = 0;
  for (const inst of toCompletedBuildingInputs(life.buildings)) {
    const def = buildingMap.get(inst.id);
    if (!def) continue;
    if (def.capitalOnly && !isCapital) continue;
    if ((def.notForCapital || def.id === 'mo_rong') && isCapital) continue;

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
  const isCapital = baseType === 'capital' || life.tier >= 5;
  if (def.capitalOnly && !isCapital) {
    return { ok: false, reason: 'capital_only', cost: 0, days: 0 };
  }
  if ((def.notForCapital || def.id === 'mo_rong') && isCapital) {
    return { ok: false, reason: 'not_for_capital', cost: 0, days: 0 };
  }

  const mods = getBaseModifiers(
    {
      baseType,
      tier: life.tier,
      traits: life.traits,
      buildings: toCompletedBuildingInputs(life.buildings),
      pop: life.pop,
      garrison: life.garrison,
      support: life.support,
      effects: life.effectRows,
    },
    cfg
  );
  const effectiveTier = mods.effectiveTier;
  if (effectiveTier < def.minTier) {
    return { ok: false, reason: 'tier_too_low', cost: 0, days: 0 };
  }

  const existing = life.buildings.find((b) => b.id === buildingId);
  const currentLevel = existing ? Math.max(0, Math.round(existing.level)) : 0;
  if (currentLevel >= def.maxLevel) {
    return { ok: false, reason: 'max_level', cost: 0, days: 0 };
  }

  const nextLevel = currentLevel + 1;
  const rawCost =
    def.costByLevel[nextLevel - 1] ??
    def.costByLevel[def.costByLevel.length - 1] ??
    0;
  const buildCostPct = mods.extra.buildCostPct ?? 0;
  const cost = Math.max(
    0,
    Math.round(
      buildCostPct !== 0
        ? rawCost * Math.max(0, 1 + buildCostPct / 100)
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
  const buildTimePct = mods.extra.buildTimePct ?? 0;
  const days =
    buildTimePct !== 0
      ? Math.max(
          1,
          Math.round(discountedDays * Math.max(0, 1 + buildTimePct / 100))
        )
      : discountedDays;

  const hasInProgress = life.buildings.some(
    (b) => b.doneDay !== null && b.doneDay !== undefined
  );
  if (hasInProgress) {
    return { ok: false, reason: 'build_in_progress', cost, days };
  }

  // Only a NEW building requires a free slot (= effective tier slots)
  if (currentLevel === 0) {
    const tierIdx = clamp(effectiveTier, 1, cfg.tiers.length) - 1;
    const tierSlots = Math.max(0, Math.round(cfg.tiers[tierIdx]?.slots ?? 0));
    const usedSlots = life.buildings.filter(
      (b) => b.level > 0 || (b.doneDay !== null && b.doneDay !== undefined)
    ).length;
    if (usedSlots >= tierSlots) {
      return { ok: false, reason: 'no_slot', cost, days };
    }
  }

  const payer: BaseEconomyPayer = options?.payer ?? 'base';
  if (payer === 'base') {
    if (life.fund < cost) {
      return { ok: false, reason: 'not_enough_money', cost, days };
    }
  } else if (
    options?.commanderCredits !== undefined &&
    options.commanderCredits < cost
  ) {
    return { ok: false, reason: 'not_enough_money', cost, days };
  }

  return { ok: true, cost, days };
}

/**
 * ITEM 2: Starts constructing or upgrading a building at an allied base, paid from base fund or commander credits.
 */
export function startBaseBuild(
  pilot: PilotAccount,
  sectorId: string,
  buildingId: string,
  payer: BaseEconomyPayer,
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

  const day = Math.max(
    0,
    Math.floor(dayOverride ?? pilot.worldClock?.worldDay ?? 0)
  );
  const check = canBuild(life, buildingId, cfg, day, {
    baseType: node.baseType,
    payer,
    commanderCredits: pilot.credits,
  });
  if (!check.ok) {
    return {
      ok: false,
      reason: check.reason,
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
          },
        ];

  const nextLife: BaseLifeState = {
    ...life,
    fund:
      payer === 'base'
        ? Math.max(0, Math.round(life.fund - check.cost))
        : life.fund,
    buildings: nextBuildings,
    buildsStarted: Math.max(0, Math.floor(life.buildsStarted ?? 0)) + 1,
  };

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
  rawCfg?: Partial<BaseLifeConfig> | null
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
  const payer: BaseEconomyPayer = active.buildPayer ?? 'base';

  const nextBuildings: BaseLifeBuildingState[] = [];
  for (let i = 0; i < life.buildings.length; i++) {
    const b = life.buildings[i];
    if (i !== activeIdx) {
      nextBuildings.push(b);
      continue;
    }
    if (b.level > 0) {
      const { buildPayer: _p, buildCost: _c, ...rest } = b;
      nextBuildings.push({ ...rest, doneDay: null });
    }
    // New level-0 building is removed completely to free the slot
  }

  const nextLife: BaseLifeState = {
    ...life,
    fund: payer === 'base' ? Math.round(life.fund + refund) : life.fund,
    buildings: nextBuildings,
  };

  return {
    ok: true,
    refund,
    payer,
    pilot: {
      ...pilot,
      credits: payer === 'commander' ? pilot.credits + refund : pilot.credits,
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
    const { buildPayer: _p, buildCost: _c, ...rest } = b;
    return {
      ...rest,
      level: nextLevel,
      doneDay: null,
    };
  });

  if (!changed) {
    return { life, news };
  }
  return {
    life: {
      ...life,
      buildings: nextBuildings,
    },
    news,
  };
}
