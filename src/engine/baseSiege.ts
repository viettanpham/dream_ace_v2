import { memoByLife } from './lifeMemo';
import { getCachedConfig, setCachedConfig } from './configCache';
import { COMBAT_FORMULAS } from '../data/balance';
import { MECH_CLASS_LIST } from '../data/classes';
import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  BaseLifeConfig,
  BaseLifeState,
  BaseRuntimeState,
  BaseSiegeConfig,
  BaseSiegePoolMax,
  BaseSiegeRepairTierConfig,
  BaseType,
  CombatUnit,
  PilotAccount,
} from '../types/game';
import {
  ALL_BASE_TYPES,
  getBaseLevel,
  getBaseMk,
  getBaseTypeRow,
  getCustomBaseTypeRow,
  sanitizeBaseTypesConfig,
  type BaseTypesConfigInput,
} from './baseTypes';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getBaseModifiers } from './baseModifiers';
import { getBaseAdmiralMods } from './admirals';

export type BaseSiegeConfigInput =
  | (Omit<Partial<BaseSiegeConfig>, 'byType'> & {
      byType?: Partial<Record<BaseType, Partial<BaseSiegePoolMax>>>;
    })
  | null
  | undefined;

const BASE_TYPES: readonly BaseType[] = ALL_BASE_TYPES;

export const DEFAULT_BASE_SIEGE_CONFIG: BaseSiegeConfig = {
  byType: {
    outpost: { maxShield: 1000, maxHp: 600 },
    colony: { maxShield: 1000, maxHp: 600 },
    relay: { maxShield: 1000, maxHp: 600 },
    fortress: { maxShield: 1500, maxHp: 800 },
    shipyard: { maxShield: 1500, maxHp: 800 },
    capital: { maxShield: 5000, maxHp: 3000 },
    logistics_hub: { maxShield: 1500, maxHp: 800 },
    transit_station: { maxShield: 1000, maxHp: 600 },
    mining_station: { maxShield: 1000, maxHp: 600 },
    research_station: { maxShield: 1000, maxHp: 600 },
    habitat_station: { maxShield: 1000, maxHp: 600 },
    hightech_station: { maxShield: 1500, maxHp: 800 },
    trade_station: { maxShield: 1000, maxHp: 600 },
    gate_station: { maxShield: 1500, maxHp: 800 },
    fire_platform: { maxShield: 1500, maxHp: 800 },
    medical_station: { maxShield: 1000, maxHp: 600 },
  },
  shieldDamagePerWin: 500,
  hpDamagePerWin: 200,
  hpCoefPct: 3,
  hpCoefMaxPct: 30,
  winnerWeight: 2,
  pointValue: 30,
  floorPct: 2,
  capPct: 25,
  skirmishPct: 20,
  regen: {
    idleMonths: 3,
    shieldPct: 10,
    hpPct: 5,
  },
  repair: {
    hp: {
      amountPct: 25,
      costBase: 1000,
      costPerGearLevel: 100,
    },
    shield: {
      amountPct: 25,
      costBase: 1000,
      costPerGearLevel: 100,
    },
    cooldownMonths: 3,
  },
  raid: {
    enabled: true,
    shieldDamage: 500,
    hpDamage: 200,
  },
};

function clampInt(
  raw: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, Math.round(raw)));
}

function clampFloat(
  raw: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, Math.round(raw * 100) / 100));
}

function sanitizeRepairTier(
  raw: Partial<BaseSiegeRepairTierConfig> | undefined | null,
  def: BaseSiegeRepairTierConfig
): BaseSiegeRepairTierConfig {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    amountPct: clampInt(src.amountPct, def.amountPct, 1, 100),
    costBase: clampInt(src.costBase, def.costBase, 0, 10_000_000),
    costPerGearLevel: clampInt(
      src.costPerGearLevel,
      def.costPerGearLevel,
      0,
      1_000_000
    ),
  };
}

export function cloneBaseSiegeConfig(cfg: BaseSiegeConfig): BaseSiegeConfig {
  const byType = {} as Record<BaseType, BaseSiegePoolMax>;
  for (const bt of BASE_TYPES) {
    const src = cfg.byType[bt] ?? DEFAULT_BASE_SIEGE_CONFIG.byType[bt];
    byType[bt] = { ...src };
  }
  return {
    byType,
    shieldDamagePerWin: cfg.shieldDamagePerWin,
    hpDamagePerWin: cfg.hpDamagePerWin,
    hpCoefPct: cfg.hpCoefPct,
    hpCoefMaxPct: cfg.hpCoefMaxPct,
    winnerWeight: cfg.winnerWeight,
    pointValue: cfg.pointValue,
    floorPct: cfg.floorPct,
    capPct: cfg.capPct,
    skirmishPct: cfg.skirmishPct,
    regen: { ...cfg.regen },
    repair: {
      hp: { ...cfg.repair.hp },
      shield: { ...cfg.repair.shield },
      cooldownMonths: cfg.repair.cooldownMonths,
    },
    raid: { ...cfg.raid },
  };
}

const baseSiegeConfigCache = new WeakMap<object, BaseSiegeConfig>();

export function sanitizeBaseSiegeConfig(
  raw?: BaseSiegeConfigInput
): BaseSiegeConfig {
  const def = DEFAULT_BASE_SIEGE_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneBaseSiegeConfig(def);
  }
  const cached = getCachedConfig(baseSiegeConfigCache, raw);
  if (cached) return cached;
  const byType = {} as Record<BaseType, BaseSiegePoolMax>;
  const rawByType =
    raw.byType && typeof raw.byType === 'object' ? raw.byType : undefined;
  for (const bt of BASE_TYPES) {
    const entry = rawByType?.[bt];
    const defEntry = def.byType[bt];
    byType[bt] = {
      maxShield: clampInt(entry?.maxShield, defEntry.maxShield, 1, 100_000),
      maxHp: clampInt(entry?.maxHp, defEntry.maxHp, 1, 100_000),
    };
  }
  const rawRegen =
    raw.regen && typeof raw.regen === 'object' ? raw.regen : undefined;
  const rawRepair =
    raw.repair && typeof raw.repair === 'object' ? raw.repair : undefined;
  const rawRaid =
    raw.raid && typeof raw.raid === 'object' ? raw.raid : undefined;

  return setCachedConfig(baseSiegeConfigCache, raw, {
    byType,
    shieldDamagePerWin: clampInt(
      raw.shieldDamagePerWin,
      def.shieldDamagePerWin,
      1,
      100_000
    ),
    hpDamagePerWin: clampInt(raw.hpDamagePerWin, def.hpDamagePerWin, 1, 100_000),
    hpCoefPct: clampFloat(raw.hpCoefPct, def.hpCoefPct, 0, 100),
    hpCoefMaxPct: clampFloat(raw.hpCoefMaxPct, def.hpCoefMaxPct, 0, 100),
    winnerWeight: clampFloat(raw.winnerWeight, def.winnerWeight, 0, 999_999_999),
    pointValue: clampInt(raw.pointValue, def.pointValue, 0, 999_999_999),
    floorPct: clampFloat(raw.floorPct, def.floorPct, 0, 100),
    capPct: clampFloat(raw.capPct, def.capPct, 0, 100),
    skirmishPct: clampFloat(raw.skirmishPct, def.skirmishPct, 0, 100),
    regen: {
      idleMonths: clampInt(rawRegen?.idleMonths, def.regen.idleMonths, 0, 12),
      shieldPct: clampInt(rawRegen?.shieldPct, def.regen.shieldPct, 0, 100),
      hpPct: clampInt(rawRegen?.hpPct, def.regen.hpPct, 0, 100),
    },
    repair: {
      hp: sanitizeRepairTier(rawRepair?.hp, def.repair.hp),
      shield: sanitizeRepairTier(rawRepair?.shield, def.repair.shield),
      cooldownMonths: clampInt(
        rawRepair?.cooldownMonths,
        def.repair.cooldownMonths,
        0,
        12
      ),
    },
    raid: {
      enabled: rawRaid?.enabled !== false,
      shieldDamage: clampInt(
        rawRaid?.shieldDamage,
        def.raid.shieldDamage,
        0,
        100_000
      ),
      hpDamage: clampInt(rawRaid?.hpDamage, def.raid.hpDamage, 0, 100_000),
    },
  });
}

export interface BaseSiegeBonusMods {
  siegeHpMaxPct: number;
  siegeShieldMaxPct: number;
  siegeHpPlus: number;
}

let defaultLifeCfg: BaseLifeConfig | null = null;

const computeSiegeBonusMods = memoByLife(function computeBonus(
  life: BaseLifeState,
  baseType: BaseType,
  baseLifeCfg: Partial<BaseLifeConfig> | null | undefined,
  baseTypesCfg: BaseTypesConfigInput,
  baseTypeVariant: string | null | undefined
): BaseSiegeBonusMods {
  const mods = getBaseModifiers(
    {
      baseType,
      ...(baseTypeVariant ? { baseTypeVariant } : {}),
      tier: life.tier,
      traits: life.traits,
      buildings: (life.buildings ?? [])
        .filter((b) => b.level > 0)
        .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt })),
      pop: life.pop,
      garrison: life.garrison,
      support: life.support,
      effects: life.effectRows,
      ...(life.mkFloor !== undefined ? { mkFloor: life.mkFloor } : {}),
    },
    // No config given: the default one is read-only here, so one copy is enough
    baseLifeCfg
      ? sanitizeBaseLifeConfig(baseLifeCfg)
      : (defaultLifeCfg ??= sanitizeBaseLifeConfig(undefined)),
    baseTypesCfg
  );
  return {
    siegeHpMaxPct: mods.extra.siegeHpMaxPct ?? 0,
    siegeShieldMaxPct: mods.extra.siegeShieldMaxPct ?? 0,
    siegeHpPlus: mods.extra.siegeHpPlus ?? 0,
  };
});

export function getBaseSiegeBonusMods(
  life: BaseLifeState | undefined | null,
  baseType: BaseType,
  baseLifeCfg?: Partial<BaseLifeConfig> | null,
  baseTypesCfg?: BaseTypesConfigInput,
  baseTypeVariant?: string | null
): BaseSiegeBonusMods {
  if (!life) {
    return { siegeHpMaxPct: 0, siegeShieldMaxPct: 0, siegeHpPlus: 0 };
  }
  const hasEffects = Array.isArray(life.effectRows) && life.effectRows.length > 0;
  const hasBuildings =
    Array.isArray(life.buildings) && life.buildings.some((b) => b.level > 0);
  if (!hasEffects && !hasBuildings) {
    return { siegeHpMaxPct: 0, siegeShieldMaxPct: 0, siegeHpPlus: 0 };
  }
  return computeSiegeBonusMods(
    life,
    baseType,
    baseLifeCfg,
    baseTypesCfg,
    baseTypeVariant
  );
}

export function getBaseSiegeHpMaxPct(
  life: BaseLifeState | undefined | null,
  baseType: BaseType,
  baseLifeCfg?: Partial<BaseLifeConfig> | null,
  baseTypesCfg?: BaseTypesConfigInput,
  baseTypeVariant?: string | null
): number {
  return getBaseSiegeBonusMods(
    life,
    baseType,
    baseLifeCfg,
    baseTypesCfg,
    baseTypeVariant
  ).siegeHpMaxPct;
}

export function getBaseSiegeDamageTakenPct(
  baseState: BaseRuntimeState | undefined | null,
  baseType: BaseType,
  baseLifeCfg?: Partial<BaseLifeConfig> | null,
  baseTypesCfg?: BaseTypesConfigInput,
  baseTypeVariant?: string | null
): number {
  const life = baseState?.life;
  const mods = getBaseModifiers(
    {
      baseType,
      ...(baseTypeVariant ? { baseTypeVariant } : {}),
      tier: life?.tier,
      traits: life?.traits,
      buildings: life
        ? life.buildings
            .filter((b) => b.level > 0)
            .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt }))
        : [],
      pop: life?.pop,
      garrison: life?.garrison,
      support: life?.support,
      effects: life?.effectRows,
      ...(life?.mkFloor !== undefined ? { mkFloor: life.mkFloor } : {}),
    },
    sanitizeBaseLifeConfig(baseLifeCfg),
    baseTypesCfg
  );
  return (mods.extra.siegeDamageTakenPct ?? 0) + (mods.extra.siegeTakenPct ?? 0);
}

export function getBaseSiegeShieldRegenPct(
  baseState: BaseRuntimeState | undefined | null,
  baseType: BaseType,
  baseLifeCfg?: Partial<BaseLifeConfig> | null,
  baseTypesCfg?: BaseTypesConfigInput,
  baseTypeVariant?: string | null,
  admiralBaseRegenPct = 0
): number {
  const life = baseState?.life;
  if (!life) return admiralBaseRegenPct;
  const mods = getBaseModifiers(
    {
      baseType,
      ...(baseTypeVariant ? { baseTypeVariant } : {}),
      tier: life.tier,
      traits: life.traits,
      buildings: life.buildings
        .filter((b) => b.level > 0)
        .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt })),
      pop: life.pop,
      garrison: life.garrison,
      support: life.support,
      effects: life.effectRows,
      ...(life.mkFloor !== undefined ? { mkFloor: life.mkFloor } : {}),
    },
    sanitizeBaseLifeConfig(baseLifeCfg),
    baseTypesCfg
  );
  return mods.siegeShieldRegenPct + admiralBaseRegenPct;
}

export function computeIdleSiegeShieldRegenGain(
  maxShield: number,
  regenShieldPct: number,
  siegeShieldRegenPct = 0
): number {
  const baseGain = (maxShield * regenShieldPct) / 100;
  const mult =
    siegeShieldRegenPct !== 0 && Number.isFinite(siegeShieldRegenPct)
      ? Math.max(0, 1 + siegeShieldRegenPct / 100)
      : 1;
  return Math.max(0, Math.round(baseGain * mult));
}

export interface BaseSiegeMaxOptions {
  level?: number;
  mk?: number;
  life?: BaseLifeState | null;
  baseTypesCfg?: BaseTypesConfigInput;
  baseTypeVariant?: string | null;
  baseLifeCfg?: Partial<BaseLifeConfig> | null;
  siegeShieldMaxPct?: number;
  siegeHpPlus?: number;
}

/**
 * Legacy pre-BR-3a max pool lookup from `baseSiege.byType` (used only to preserve
 * HP/shield percent when reading/migrating old saves without `siegeMaxSnapshot`).
 */
export function getLegacyBaseSiegeMax(
  baseType: BaseType,
  cfg?: BaseSiegeConfigInput,
  siegeHpMaxPct = 0
): BaseSiegePoolMax {
  const safe = sanitizeBaseSiegeConfig(cfg);
  const base = safe.byType[baseType] ?? DEFAULT_BASE_SIEGE_CONFIG.byType.outpost;
  if (siegeHpMaxPct !== 0 && Number.isFinite(siegeHpMaxPct)) {
    return {
      maxShield: base.maxShield,
      maxHp: Math.max(
        1,
        Math.round(base.maxHp * Math.max(0, 1 + siegeHpMaxPct / 100))
      ),
    };
  }
  return { ...base };
}

/**
 * BR-3a base max HP & shield:
 * maxHp = hpL1 + hpPerLevel * (levels 2..level that are NOT one of the reached MK steps) + hpPerMk * mk
 * Same for shield; capital = fortress row * capitalMult; then siegeHpMaxPct on HP.
 */
export function getBaseSiegeMax(
  baseType: BaseType,
  _cfg?: BaseSiegeConfigInput,
  siegeHpMaxPct = 0,
  options?: BaseSiegeMaxOptions
): BaseSiegePoolMax {
  const safeLevel = Math.max(
    1,
    Math.floor(
      options?.level !== undefined && Number.isFinite(options.level)
        ? options.level
        : options?.life
          ? getBaseLevel(options.life)
          : 1
    )
  );
  const safeMk = Math.max(
    0,
    Math.floor(
      options?.mk !== undefined && Number.isFinite(options.mk)
        ? options.mk
        : options?.life
          ? getBaseMk(options.life, baseType)
          : 0
    )
  );

  const typesCfg = sanitizeBaseTypesConfig(options?.baseTypesCfg);
  const customRow =
    baseType !== 'capital'
      ? getCustomBaseTypeRow(options?.baseTypeVariant, typesCfg)
      : undefined;
  const sourceRow =
    baseType === 'capital'
      ? typesCfg.rows.fortress
      : (customRow ?? typesCfg.rows[baseType] ?? typesCfg.rows.outpost);
  const mult = baseType === 'capital' ? Math.max(1, typesCfg.capitalMult) : 1;

  const reachedMkSteps = Math.min(safeMk, Math.floor(safeLevel / 10));
  const normalSteps = Math.max(0, safeLevel - 1 - reachedMkSteps);

  const rawHp =
    (sourceRow.hpL1 +
      sourceRow.hpPerLevel * normalSteps +
      sourceRow.hpPerMk * safeMk) *
    mult;
  const rawShield =
    (sourceRow.shieldL1 +
      sourceRow.shieldPerLevel * normalSteps +
      sourceRow.shieldPerMk * safeMk) *
    mult;

  const lifeBonuses =
    options?.life &&
    (options.siegeShieldMaxPct === undefined || options.siegeHpPlus === undefined)
      ? getBaseSiegeBonusMods(
          options.life,
          baseType,
          options.baseLifeCfg,
          options.baseTypesCfg,
          options.baseTypeVariant
        )
      : undefined;

  const shieldMaxPct =
    typeof options?.siegeShieldMaxPct === 'number' &&
    Number.isFinite(options.siegeShieldMaxPct)
      ? options.siegeShieldMaxPct
      : (lifeBonuses?.siegeShieldMaxPct ?? 0);
  const hpPlus =
    typeof options?.siegeHpPlus === 'number' && Number.isFinite(options.siegeHpPlus)
      ? options.siegeHpPlus
      : (lifeBonuses?.siegeHpPlus ?? 0);

  const maxShield =
    shieldMaxPct !== 0
      ? Math.max(0, Math.round(rawShield * Math.max(0, 1 + shieldMaxPct / 100)))
      : Math.max(0, Math.round(rawShield));
  const scaledHp =
    siegeHpMaxPct !== 0 && Number.isFinite(siegeHpMaxPct)
      ? rawHp * Math.max(0, 1 + siegeHpMaxPct / 100)
      : rawHp;
  const maxHp = Math.max(1, Math.round(scaledHp + hpPlus));

  return { maxShield, maxHp };
}

function rescaleSiegeValue(
  rawVal: number,
  prevMax: number,
  nextMax: number,
  minPositive = 0
): number {
  const clampedRaw = Math.max(0, rawVal);
  if (prevMax <= 0 || prevMax === nextMax) {
    return Math.max(0, Math.min(nextMax, Math.round(clampedRaw)));
  }
  if (clampedRaw <= 0) return 0;
  const scaled = Math.round((clampedRaw / prevMax) * nextMax);
  return Math.max(minPositive, Math.min(nextMax, scaled));
}

export function getBaseSiege(
  baseState: BaseRuntimeState | undefined | null,
  baseType: BaseType,
  cfg?: BaseSiegeConfigInput,
  baseLifeCfg?: Partial<BaseLifeConfig> | null,
  baseTypesCfg?: BaseTypesConfigInput,
  baseTypeVariant?: string | null
): { shield: number; hp: number; maxShield: number; maxHp: number } {
  const siegeBonuses = getBaseSiegeBonusMods(
    baseState?.life,
    baseType,
    baseLifeCfg,
    baseTypesCfg,
    baseTypeVariant
  );
  const { maxShield, maxHp } = getBaseSiegeMax(
    baseType,
    cfg,
    siegeBonuses.siegeHpMaxPct,
    {
      life: baseState?.life,
      baseTypesCfg,
      baseTypeVariant,
      baseLifeCfg,
      siegeShieldMaxPct: siegeBonuses.siegeShieldMaxPct,
      siegeHpPlus: siegeBonuses.siegeHpPlus,
    }
  );
  const rawShield = baseState?.siegeShield;
  const rawHp = baseState?.siegeHp;
  const snap = baseState?.siegeMaxSnapshot;
  const hasValidSnap =
    snap &&
    typeof snap.hp === 'number' &&
    Number.isFinite(snap.hp) &&
    snap.hp > 0 &&
    typeof snap.shield === 'number' &&
    Number.isFinite(snap.shield) &&
    snap.shield >= 0;

  let prevMaxHp = maxHp;
  let prevMaxShield = maxShield;
  if (hasValidSnap) {
    prevMaxHp = snap.hp;
    prevMaxShield = snap.shield;
  } else if (
    (typeof rawShield === 'number' && Number.isFinite(rawShield)) ||
    (typeof rawHp === 'number' && Number.isFinite(rawHp))
  ) {
    // Old save without siegeMaxSnapshot: infer legacy max so HP/shield percent is preserved.
    const legacy = getLegacyBaseSiegeMax(
      baseType,
      cfg,
      siegeBonuses.siegeHpMaxPct
    );
    prevMaxHp = legacy.maxHp;
    prevMaxShield = legacy.maxShield;
  }

  const shield =
    typeof rawShield === 'number' && Number.isFinite(rawShield)
      ? rescaleSiegeValue(rawShield, prevMaxShield, maxShield, 0)
      : maxShield;
  const hp =
    typeof rawHp === 'number' && Number.isFinite(rawHp)
      ? rescaleSiegeValue(rawHp, prevMaxHp, maxHp, maxHp > 0 ? 1 : 0)
      : maxHp;
  return { shield, hp, maxShield, maxHp };
}

export interface SiegeDamageInput {
  attackerTotalMaxHp: number;
  winnersCount: number;
  losersCount: number;
  shield: number;
  hp: number;
  maxShield: number;
  maxHp: number;
  siegeDamageTakenPct?: number;
  siegeTakenPct?: number;
  siegeDealtPct?: number;
  /** Optional output percentage scale (default 100; NPC skirmish uses cfg.skirmishPct = 20). */
  scalePct?: number;
}

export interface SiegeDamageResult {
  rawDamage: number;
  shieldDamage: number;
  hpDamage: number;
  shield: number;
  hp: number;
  broken: boolean;
}

/**
 * BR-3b helper: estimates a single GEAR's max HP at a given level without items
 * (average class base HP + hpPerLevel * (level - 1)).
 */
export function estimateGearMaxHp(level: number): number {
  const safeLv = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  const avgBaseHp =
    MECH_CLASS_LIST.reduce((acc, c) => acc + c.baseHp, 0) /
    Math.max(1, MECH_CLASS_LIST.length);
  return Math.max(
    1,
    Math.round(avgBaseHp + COMBAT_FORMULAS.hpPerLevel * (safeLv - 1))
  );
}

/**
 * BR-3b PART A pure siege damage formula:
 * D = (attackerTotalMaxHp * min(hpCoefPct, hpCoefMaxPct) / 100 + (winnersCount * winnerWeight + losersCount) * pointValue) * (1 + siegeDamageTakenPct / 100)
 * Shield first with [floorPct, capPct] % clamp; leftover D after shield reaches 0 spills into HP (capped at capPct % of maxHp).
 * If shield is already 0, HP damage is clamped to [floorPct, capPct] % of maxHp.
 */
export function computeSiegeDamage(
  input: SiegeDamageInput,
  cfg?: BaseSiegeConfigInput
): SiegeDamageResult {
  const safe = sanitizeBaseSiegeConfig(cfg);
  const attackerTotalMaxHp = Math.max(
    0,
    Number.isFinite(input.attackerTotalMaxHp) ? input.attackerTotalMaxHp : 0
  );
  const winnersCount = Math.max(
    0,
    Number.isFinite(input.winnersCount) ? input.winnersCount : 0
  );
  const losersCount = Math.max(
    0,
    Number.isFinite(input.losersCount) ? input.losersCount : 0
  );
  const maxShield = Math.max(
    0,
    Math.round(Number.isFinite(input.maxShield) ? input.maxShield : 0)
  );
  const maxHp = Math.max(
    1,
    Math.round(Number.isFinite(input.maxHp) ? input.maxHp : 1)
  );
  const curShield = Math.max(
    0,
    Math.min(maxShield, Math.round(Number.isFinite(input.shield) ? input.shield : 0))
  );
  const curHp = Math.max(
    0,
    Math.min(maxHp, Math.round(Number.isFinite(input.hp) ? input.hp : 0))
  );
  const scalePct =
    typeof input.scalePct === 'number' && Number.isFinite(input.scalePct)
      ? Math.max(0, input.scalePct)
      : 100;

  const effectiveHpCoefPct = Math.min(safe.hpCoefPct, safe.hpCoefMaxPct);
  const baseD =
    (attackerTotalMaxHp * effectiveHpCoefPct) / 100 +
    (winnersCount * safe.winnerWeight + losersCount) * safe.pointValue;
  const takenPct =
    typeof input.siegeDamageTakenPct === 'number' &&
    Number.isFinite(input.siegeDamageTakenPct)
      ? input.siegeDamageTakenPct
      : 0;
  const extraTakenPct =
    typeof input.siegeTakenPct === 'number' &&
    Number.isFinite(input.siegeTakenPct)
      ? input.siegeTakenPct
      : 0;
  const dealtPct =
    typeof input.siegeDealtPct === 'number' &&
    Number.isFinite(input.siegeDealtPct)
      ? input.siegeDealtPct
      : 0;
  const totalMult = Math.max(0, 1 + (takenPct + extraTakenPct + dealtPct) / 100);
  const rawD = Math.max(0, baseD * totalMult);

  if (rawD <= 0 || scalePct <= 0) {
    return {
      rawDamage: 0,
      shieldDamage: 0,
      hpDamage: 0,
      shield: curShield,
      hp: curHp,
      broken: curHp <= 0,
    };
  }

  const roundedD = Math.round(rawD);
  const minPct = Math.min(safe.floorPct, safe.capPct);
  const maxPct = Math.max(safe.floorPct, safe.capPct);
  const shieldFloor = maxShield > 0 ? Math.round((maxShield * minPct) / 100) : 0;
  const shieldCap = maxShield > 0 ? Math.round((maxShield * maxPct) / 100) : 0;
  const hpFloor = Math.round((maxHp * minPct) / 100);
  const hpCap = Math.round((maxHp * maxPct) / 100);

  let fullShieldDmg = 0;
  let fullHpDmg = 0;

  if (curShield > 0) {
    const clampedShield = Math.max(shieldFloor, Math.min(shieldCap, roundedD));
    fullShieldDmg = Math.min(curShield, clampedShield);
    if (fullShieldDmg >= curShield) {
      const leftoverD = Math.max(0, roundedD - fullShieldDmg);
      fullHpDmg = Math.min(curHp, Math.min(hpCap, leftoverD));
    }
  } else {
    const clampedHp = Math.max(hpFloor, Math.min(hpCap, roundedD));
    fullHpDmg = Math.min(curHp, clampedHp);
  }

  let shieldDamage = fullShieldDmg;
  let hpDamage = fullHpDmg;

  if (scalePct !== 100) {
    const scaleMult = scalePct / 100;
    if (curShield > 0) {
      if (fullHpDmg === 0) {
        shieldDamage = Math.min(curShield, Math.round(fullShieldDmg * scaleMult));
        hpDamage = 0;
      } else {
        const totalScaled = Math.round((fullShieldDmg + fullHpDmg) * scaleMult);
        shieldDamage = Math.min(curShield, totalScaled);
        const scaledHpCap = Math.round(hpCap * scaleMult);
        hpDamage = Math.min(
          curHp,
          Math.min(scaledHpCap, Math.max(0, totalScaled - shieldDamage))
        );
      }
    } else {
      shieldDamage = 0;
      hpDamage = Math.min(curHp, Math.round(fullHpDmg * scaleMult));
    }
  }

  const nextShield = Math.max(0, curShield - shieldDamage);
  const nextHp = Math.max(0, curHp - hpDamage);

  return {
    rawDamage: roundedD,
    shieldDamage,
    hpDamage,
    shield: nextShield,
    hp: nextHp,
    broken: nextHp <= 0,
  };
}

export function applySiegeDamage(
  input: SiegeDamageInput,
  cfg?: BaseSiegeConfigInput
): SiegeDamageResult;
export function applySiegeDamage(
  siege: { shield: number; hp: number },
  shieldDmg: number,
  hpDmg: number,
  siegeDamageTakenPct?: number
): { shield: number; hp: number; broken: boolean };
export function applySiegeDamage(
  inputOrSiege: SiegeDamageInput | { shield: number; hp: number },
  cfgOrShieldDmg?: BaseSiegeConfigInput | number,
  hpDmg?: number,
  siegeDamageTakenPct = 0
): SiegeDamageResult | { shield: number; hp: number; broken: boolean } {
  if ('attackerTotalMaxHp' in inputOrSiege) {
    return computeSiegeDamage(
      inputOrSiege,
      typeof cfgOrShieldDmg === 'number' ? undefined : cfgOrShieldDmg
    );
  }

  const curShield = Math.max(0, Math.round(inputOrSiege.shield));
  const curHp = Math.max(0, Math.round(inputOrSiege.hp));
  const dmgMult =
    siegeDamageTakenPct !== 0 && Number.isFinite(siegeDamageTakenPct)
      ? Math.max(0, 1 + siegeDamageTakenPct / 100)
      : 1;
  const sDmg = Math.max(
    0,
    Math.round((typeof cfgOrShieldDmg === 'number' ? cfgOrShieldDmg : 0) * dmgMult)
  );
  const hDmg = Math.max(0, Math.round((hpDmg ?? 0) * dmgMult));

  if (curShield > 0) {
    const shieldDealt = Math.min(curShield, sDmg);
    const nextShield = Math.max(0, curShield - shieldDealt);
    const leftover = Math.max(0, sDmg - shieldDealt);
    const nextHp = leftover > 0 ? Math.max(0, curHp - leftover) : curHp;
    return {
      shield: nextShield,
      hp: nextHp,
      broken: nextHp <= 0,
    };
  }

  const nextHp = Math.max(0, curHp - hDmg);
  return {
    shield: 0,
    hp: nextHp,
    broken: nextHp <= 0,
  };
}

export interface SiegeBattleForceInput {
  attackerTotalMaxHp: number;
  winnersCount: number;
  losersCount: number;
  siegeDealtBonusPct?: number;
}

/**
 * Extracts real attacker/defender force metrics from a finished commander assault battle
 * (our side = attackers, alive or destroyed; structures excluded).
 */
export function summarizeAssaultForceFromUnits(
  units: readonly CombatUnit[]
): SiegeBattleForceInput {
  let attackerTotalMaxHp = 0;
  let winnersCount = 0;
  let losersCount = 0;
  for (const u of units) {
    if (!u || u.isStructure) continue;
    if (u.side === 'ally') {
      winnersCount += 1;
      attackerTotalMaxHp += Math.max(
        0,
        Number.isFinite(u.derived?.maxHp) ? u.derived.maxHp : 0
      );
    } else if (u.side === 'enemy') {
      losersCount += 1;
    }
  }
  return {
    attackerTotalMaxHp: Math.round(attackerTotalMaxHp),
    winnersCount,
    losersCount,
  };
}

/**
 * Builds SiegeDamageInput for unit-less auto-resolved battles (raid or NPC skirmish)
 * using estimateGearMaxHp(attackerGearLevel) * attackerCount.
 */
export function buildAutoClashSiegeInput(params: {
  attackerCount: number;
  defenderCount: number;
  attackerGearLevel: number;
  siege: { shield: number; hp: number; maxShield: number; maxHp: number };
  siegeDamageTakenPct?: number;
  siegeTakenPct?: number;
  siegeDealtPct?: number;
  scalePct?: number;
}): SiegeDamageInput {
  const safeAttackers = Math.max(
    1,
    Math.floor(Number.isFinite(params.attackerCount) ? params.attackerCount : 1)
  );
  const safeDefenders = Math.max(
    0,
    Math.floor(Number.isFinite(params.defenderCount) ? params.defenderCount : 0)
  );
  const perGearHp = estimateGearMaxHp(params.attackerGearLevel);
  return {
    attackerTotalMaxHp: perGearHp * safeAttackers,
    winnersCount: safeAttackers,
    losersCount: safeDefenders,
    shield: params.siege.shield,
    hp: params.siege.hp,
    maxShield: params.siege.maxShield,
    maxHp: params.siege.maxHp,
    siegeDamageTakenPct: params.siegeDamageTakenPct ?? 0,
    ...(params.siegeTakenPct !== undefined ? { siegeTakenPct: params.siegeTakenPct } : {}),
    ...(params.siegeDealtPct !== undefined ? { siegeDealtPct: params.siegeDealtPct } : {}),
    scalePct: params.scalePct ?? 100,
  };
}

export interface SiegeEstimateBattleOptions {
  baseType?: BaseType;
  baseTypeVariant?: string | null;
  baseTypesCfg?: BaseTypesConfigInput;
  sideSize?: number;
  gearLevel?: number;
  gearMaxHp?: number;
  siegeDamageTakenPct?: number;
}

export function computeWinsToCapture(
  baseType: BaseType,
  cfg?: BaseSiegeConfigInput,
  options?: BaseSiegeMaxOptions &
    SiegeEstimateBattleOptions & { siegeHpMaxPct?: number }
): number {
  const safe = sanitizeBaseSiegeConfig(cfg);
  const { maxShield, maxHp } = getBaseSiegeMax(
    baseType,
    safe,
    options?.siegeHpMaxPct ?? 0,
    options
  );
  return computeWinsRemaining(
    { shield: maxShield, hp: maxHp, maxShield, maxHp },
    safe,
    {
      baseType,
      baseTypeVariant: options?.baseTypeVariant,
      baseTypesCfg: options?.baseTypesCfg,
      sideSize: options?.sideSize,
      gearLevel: options?.gearLevel,
      gearMaxHp: options?.gearMaxHp,
      siegeDamageTakenPct: options?.siegeDamageTakenPct,
    }
  );
}

export type BaseSiegeLabel =
  | 'ally_held'
  | 'contested'
  | 'recovering'
  | 'enemy_held'
  | 'neutral';

export function getBaseSiegeLabel(
  base: BaseRuntimeState | undefined | null,
  baseType: BaseType,
  cfg?: BaseSiegeConfigInput,
  campaignMonth = 1
): BaseSiegeLabel {
  const safeCfg = sanitizeBaseSiegeConfig(cfg);
  const siege = getBaseSiege(base, baseType, safeCfg);
  const isBelowMax = siege.shield < siege.maxShield || siege.hp < siege.maxHp;
  const curMonth = Math.max(1, Math.floor(campaignMonth || 1));

  if (isBelowMax) {
    if (base?.underAttack) {
      return 'contested';
    }
    if (typeof base?.lastAttackedMonth === 'number') {
      const elapsed = curMonth - base.lastAttackedMonth;
      if (elapsed < safeCfg.regen.idleMonths) {
        return 'contested';
      }
    }
    return 'recovering';
  }

  const faction = base?.faction ?? 'hostile';
  if (faction === 'allied') return 'ally_held';
  if (faction === 'neutral') return 'neutral';
  return 'enemy_held';
}

export function computeWinsRemaining(
  siege: { shield: number; hp: number; maxShield?: number; maxHp?: number },
  cfg?: BaseSiegeConfigInput,
  estimateOpts?: SiegeEstimateBattleOptions
): number {
  const safeCfg = sanitizeBaseSiegeConfig(cfg);
  let s = Math.max(0, Math.round(siege.shield));
  let h = Math.max(0, Math.round(siege.hp));
  if (s === 0 && h === 0) return 0;

  const maxShield = Math.max(
    s,
    Math.round(
      typeof siege.maxShield === 'number' && Number.isFinite(siege.maxShield)
        ? siege.maxShield
        : s
    )
  );
  const maxHp = Math.max(
    1,
    Math.max(
      h,
      Math.round(
        typeof siege.maxHp === 'number' && Number.isFinite(siege.maxHp)
          ? siege.maxHp
          : Math.max(1, h)
      )
    )
  );

  const defaultSize = estimateOpts?.baseType
    ? getBaseTypeRow(
        estimateOpts.baseType,
        estimateOpts.baseTypesCfg,
        estimateOpts.baseTypeVariant
      ).battleSize
    : 4;
  const sideSize = Math.max(
    1,
    Math.floor(
      typeof estimateOpts?.sideSize === 'number' &&
        Number.isFinite(estimateOpts.sideSize)
        ? estimateOpts.sideSize
        : defaultSize
    )
  );
  const gearLv = Math.max(
    1,
    Math.floor(
      typeof estimateOpts?.gearLevel === 'number' &&
        Number.isFinite(estimateOpts.gearLevel)
        ? estimateOpts.gearLevel
        : 1
    )
  );
  const perGearHp =
    typeof estimateOpts?.gearMaxHp === 'number' &&
    Number.isFinite(estimateOpts.gearMaxHp) &&
    estimateOpts.gearMaxHp > 0
      ? estimateOpts.gearMaxHp
      : estimateGearMaxHp(gearLv);
  const attackerTotalMaxHp = perGearHp * sideSize;

  let wins = 0;
  const MAX_SIM = 10000;
  while (h > 0 && wins < MAX_SIM) {
    const res = computeSiegeDamage(
      {
        attackerTotalMaxHp,
        winnersCount: sideSize,
        losersCount: sideSize,
        shield: s,
        hp: h,
        maxShield,
        maxHp,
        siegeDamageTakenPct: estimateOpts?.siegeDamageTakenPct ?? 0,
      },
      safeCfg
    );
    if (res.shieldDamage <= 0 && res.hpDamage <= 0) {
      return MAX_SIM;
    }
    s = res.shield;
    h = res.hp;
    wins += 1;
  }
  return wins;
}

export function getSiegePct(siege: {
  shield: number;
  hp: number;
  maxShield: number;
  maxHp: number;
}): { shieldPct: number; hpPct: number } {
  const shieldPct =
    siege.maxShield > 0
      ? Math.max(0, Math.min(100, Math.round((siege.shield / siege.maxShield) * 100)))
      : 0;
  const hpPct =
    siege.maxHp > 0
      ? Math.max(0, Math.min(100, Math.round((siege.hp / siege.maxHp) * 100)))
      : 0;
  return { shieldPct, hpPct };
}

export function getPilotHighestGearLevel(pilot: PilotAccount): number {
  const levels = Object.values(pilot.gears ?? {}).map((g) => g?.level ?? 1);
  return levels.length > 0 ? Math.max(1, ...levels) : 1;
}

export function computeBaseRepairCost(
  kind: 'hp' | 'shield',
  highestGearLevel: number,
  cfg?: BaseSiegeConfigInput
): number {
  const safe = sanitizeBaseSiegeConfig(cfg);
  const tier = safe.repair[kind];
  const lv = Math.max(1, Math.floor(highestGearLevel || 1));
  return Math.max(0, Math.round(tier.costBase + tier.costPerGearLevel * lv));
}

export function computeBaseRepairAmount(
  kind: 'hp' | 'shield',
  baseType: BaseType,
  cfg?: BaseSiegeConfigInput,
  options?: BaseSiegeMaxOptions & {
    siegeHpMaxPct?: number;
    admiralBaseRepairPct?: number;
  }
): number {
  const safe = sanitizeBaseSiegeConfig(cfg);
  const { maxShield, maxHp } = getBaseSiegeMax(
    baseType,
    safe,
    options?.siegeHpMaxPct ?? 0,
    options
  );
  const maxVal = kind === 'hp' ? maxHp : maxShield;
  const pct = safe.repair[kind].amountPct;
  const admMult = Math.max(0.1, 1 + (options?.admiralBaseRepairPct ?? 0) / 100);
  return Math.max(1, Math.round(((maxVal * pct) / 100) * admMult));
}

export type BaseRepairFailureReason =
  | 'not_allied'
  | 'full'
  | 'no_credits'
  | 'cooldown'
  | 'busy';

export interface BaseRepairResult {
  ok: boolean;
  reason?: BaseRepairFailureReason;
  pilot: PilotAccount;
  cost?: number;
  healed?: { hp: number; shield: number };
}

export function applyBaseRepair(
  pilot: PilotAccount,
  sectorId: string,
  opts: {
    hp?: boolean;
    shield?: boolean;
    hpAmount?: number;
    shieldAmount?: number;
    free?: boolean;
    ignoreCooldown?: boolean;
  },
  cfg?: BaseSiegeConfigInput,
  baseLifeCfg?: Partial<BaseLifeConfig> | null,
  baseTypesCfg?: BaseTypesConfigInput
): BaseRepairResult {
  const sector = getMapNodeById(sectorId);
  if (!sector) {
    return { ok: false, reason: 'not_allied', pilot };
  }
  const curBase: BaseRuntimeState = pilot.baseStates?.[sectorId] ?? {
    faction: sector.initialFaction,
    status: 'operational',
    repairMonthsRemaining: 0,
    underAttack: false,
    attackCountdownMonths: 0,
    attackFromSectorId: null,
  };
  if (curBase.faction !== 'allied') {
    return { ok: false, reason: 'not_allied', pilot };
  }

  const safeCfg = sanitizeBaseSiegeConfig(cfg);
  const siegeBonuses = getBaseSiegeBonusMods(
    curBase.life,
    sector.baseType,
    baseLifeCfg,
    baseTypesCfg,
    sector.baseTypeVariant
  );
  const siege = getBaseSiege(
    curBase,
    sector.baseType,
    safeCfg,
    baseLifeCfg,
    baseTypesCfg,
    sector.baseTypeVariant
  );
  const wantHp = Boolean(opts.hp);
  const wantShield = Boolean(opts.shield);

  const hpMissing = wantHp ? Math.max(0, siege.maxHp - siege.hp) : 0;
  const shieldMissing = wantShield
    ? Math.max(0, siege.maxShield - siege.shield)
    : 0;

  if (hpMissing === 0 && shieldMissing === 0) {
    return { ok: false, reason: 'full', pilot };
  }

  const curMonth = Math.max(1, Math.floor(pilot.campaignMonth || 1));
  const cooldown = safeCfg.repair.cooldownMonths;
  if (!opts.ignoreCooldown) {
    if (
      hpMissing > 0 &&
      typeof curBase.lastRepairHpMonth === 'number' &&
      curMonth < curBase.lastRepairHpMonth + cooldown
    ) {
      return { ok: false, reason: 'cooldown', pilot };
    }
    if (
      shieldMissing > 0 &&
      typeof curBase.lastRepairShieldMonth === 'number' &&
      curMonth < curBase.lastRepairShieldMonth + cooldown
    ) {
      return { ok: false, reason: 'cooldown', pilot };
    }
  }

  const highestLv = getPilotHighestGearLevel(pilot);
  const hpCost =
    hpMissing > 0 ? computeBaseRepairCost('hp', highestLv, safeCfg) : 0;
  const shieldCost =
    shieldMissing > 0 ? computeBaseRepairCost('shield', highestLv, safeCfg) : 0;
  const cost = opts.free ? 0 : hpCost + shieldCost;

  if (pilot.credits < cost) {
    return { ok: false, reason: 'no_credits', pilot, cost };
  }

  const admBaseMods = getBaseAdmiralMods(pilot, sectorId);
  const repairMaxOpts = {
    life: curBase.life,
    baseTypesCfg,
    baseTypeVariant: sector.baseTypeVariant,
    baseLifeCfg,
    siegeHpMaxPct: siegeBonuses.siegeHpMaxPct,
    siegeShieldMaxPct: siegeBonuses.siegeShieldMaxPct,
    siegeHpPlus: siegeBonuses.siegeHpPlus,
    admiralBaseRepairPct: admBaseMods.baseRepairPct,
  };
  const rawHpGain =
    hpMissing > 0
      ? opts.hpAmount !== undefined
        ? Math.max(0, Math.round(opts.hpAmount))
        : computeBaseRepairAmount('hp', sector.baseType, safeCfg, repairMaxOpts)
      : 0;
  const rawShieldGain =
    shieldMissing > 0
      ? opts.shieldAmount !== undefined
        ? Math.max(0, Math.round(opts.shieldAmount))
        : computeBaseRepairAmount(
            'shield',
            sector.baseType,
            safeCfg,
            repairMaxOpts
          )
      : 0;

  const hpGain = Math.min(hpMissing, rawHpGain);
  const shieldGain = Math.min(shieldMissing, rawShieldGain);

  const nextBase: BaseRuntimeState = {
    ...curBase,
    siegeHp: Math.min(siege.maxHp, siege.hp + hpGain),
    siegeShield: Math.min(siege.maxShield, siege.shield + shieldGain),
    siegeMaxSnapshot: { hp: siege.maxHp, shield: siege.maxShield },
    ...(hpGain > 0 && !opts.ignoreCooldown
      ? { lastRepairHpMonth: curMonth }
      : {}),
    ...(shieldGain > 0 && !opts.ignoreCooldown
      ? { lastRepairShieldMonth: curMonth }
      : {}),
  };

  return {
    ok: true,
    cost,
    healed: { hp: hpGain, shield: shieldGain },
    pilot: {
      ...pilot,
      credits: pilot.credits - cost,
      baseStates: {
        ...pilot.baseStates,
        [sectorId]: nextBase,
      },
    },
  };
}

export function resetAllBaseSiegePools(
  pilot: PilotAccount,
  cfg?: BaseSiegeConfigInput,
  baseLifeCfg?: Partial<BaseLifeConfig> | null,
  baseTypesCfg?: BaseTypesConfigInput
): PilotAccount {
  const safeCfg = sanitizeBaseSiegeConfig(cfg);
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...(pilot.baseStates ?? {}),
  };
  for (const sector of getMapNodes()) {
    const existing = nextBaseStates[sector.id];
    const siegeBonuses = getBaseSiegeBonusMods(
      existing?.life,
      sector.baseType,
      baseLifeCfg,
      baseTypesCfg,
      sector.baseTypeVariant
    );
    const { maxShield, maxHp } = getBaseSiegeMax(
      sector.baseType,
      safeCfg,
      siegeBonuses.siegeHpMaxPct,
      {
        life: existing?.life,
        baseTypesCfg,
        baseTypeVariant: sector.baseTypeVariant,
        baseLifeCfg,
        siegeShieldMaxPct: siegeBonuses.siegeShieldMaxPct,
        siegeHpPlus: siegeBonuses.siegeHpPlus,
      }
    );
    if (existing) {
      nextBaseStates[sector.id] = {
        ...existing,
        siegeShield: maxShield,
        siegeHp: maxHp,
        siegeMaxSnapshot: { hp: maxHp, shield: maxShield },
      };
    } else {
      nextBaseStates[sector.id] = {
        faction: sector.initialFaction,
        status: 'operational',
        repairMonthsRemaining: 0,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
        siegeShield: maxShield,
        siegeHp: maxHp,
        siegeMaxSnapshot: { hp: maxHp, shield: maxShield },
      };
    }
  }
  return {
    ...pilot,
    baseStates: nextBaseStates,
  };
}
