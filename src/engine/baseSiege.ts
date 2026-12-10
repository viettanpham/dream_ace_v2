import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  BaseLifeConfig,
  BaseLifeState,
  BaseRuntimeState,
  BaseSiegeConfig,
  BaseSiegePoolMax,
  BaseSiegeRepairTierConfig,
  BaseType,
  PilotAccount,
} from '../types/game';
import {
  ALL_BASE_TYPES,
  getBaseLevel,
  getBaseMk,
  sanitizeBaseTypesConfig,
  type BaseTypesConfigInput,
} from './baseTypes';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getBaseModifiers } from './baseModifiers';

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
    regen: { ...cfg.regen },
    repair: {
      hp: { ...cfg.repair.hp },
      shield: { ...cfg.repair.shield },
      cooldownMonths: cfg.repair.cooldownMonths,
    },
    raid: { ...cfg.raid },
  };
}

export function sanitizeBaseSiegeConfig(
  raw?: BaseSiegeConfigInput
): BaseSiegeConfig {
  const def = DEFAULT_BASE_SIEGE_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneBaseSiegeConfig(def);
  }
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

  return {
    byType,
    shieldDamagePerWin: clampInt(
      raw.shieldDamagePerWin,
      def.shieldDamagePerWin,
      1,
      100_000
    ),
    hpDamagePerWin: clampInt(raw.hpDamagePerWin, def.hpDamagePerWin, 1, 100_000),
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
  };
}

export function getBaseSiegeHpMaxPct(
  life: BaseLifeState | undefined | null,
  baseType: BaseType,
  baseLifeCfg?: Partial<BaseLifeConfig> | null,
  baseTypesCfg?: BaseTypesConfigInput
): number {
  if (!life?.effectRows || life.effectRows.length === 0) return 0;
  const mods = getBaseModifiers(
    {
      baseType,
      tier: life.tier,
      traits: life.traits,
      buildings: life.buildings
        .filter((b) => (b.doneDay === null || b.doneDay === undefined) && b.level > 0)
        .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt })),
      pop: life.pop,
      garrison: life.garrison,
      support: life.support,
      effects: life.effectRows,
    },
    sanitizeBaseLifeConfig(baseLifeCfg),
    baseTypesCfg
  );
  return mods.extra.siegeHpMaxPct ?? 0;
}

export function getBaseSiegeDamageTakenPct(
  baseState: BaseRuntimeState | undefined | null,
  baseType: BaseType,
  baseLifeCfg?: Partial<BaseLifeConfig> | null,
  baseTypesCfg?: BaseTypesConfigInput
): number {
  const life = baseState?.life;
  const mods = getBaseModifiers(
    {
      baseType,
      tier: life?.tier,
      traits: life?.traits,
      buildings: life
        ? life.buildings
            .filter((b) => (b.doneDay === null || b.doneDay === undefined) && b.level > 0)
            .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt }))
        : [],
      pop: life?.pop,
      garrison: life?.garrison,
      support: life?.support,
      effects: life?.effectRows,
    },
    sanitizeBaseLifeConfig(baseLifeCfg),
    baseTypesCfg
  );
  return mods.extra.siegeDamageTakenPct ?? 0;
}

export function getBaseSiegeShieldRegenPct(
  baseState: BaseRuntimeState | undefined | null,
  baseType: BaseType,
  baseLifeCfg?: Partial<BaseLifeConfig> | null
): number {
  const life = baseState?.life;
  if (!life) return 0;
  const mods = getBaseModifiers(
    {
      baseType,
      tier: life.tier,
      traits: life.traits,
      buildings: life.buildings
        .filter((b) => (b.doneDay === null || b.doneDay === undefined) && b.level > 0)
        .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt })),
      pop: life.pop,
      garrison: life.garrison,
      support: life.support,
      effects: life.effectRows,
    },
    sanitizeBaseLifeConfig(baseLifeCfg)
  );
  return mods.siegeShieldRegenPct;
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
  const sourceRow =
    baseType === 'capital'
      ? typesCfg.rows.fortress
      : (typesCfg.rows[baseType] ?? typesCfg.rows.outpost);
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

  const maxShield = Math.max(0, Math.round(rawShield));
  const maxHp =
    siegeHpMaxPct !== 0 && Number.isFinite(siegeHpMaxPct)
      ? Math.max(1, Math.round(rawHp * Math.max(0, 1 + siegeHpMaxPct / 100)))
      : Math.max(1, Math.round(rawHp));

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
  baseTypesCfg?: BaseTypesConfigInput
): { shield: number; hp: number; maxShield: number; maxHp: number } {
  const hpMaxPct = getBaseSiegeHpMaxPct(
    baseState?.life,
    baseType,
    baseLifeCfg,
    baseTypesCfg
  );
  const { maxShield, maxHp } = getBaseSiegeMax(baseType, cfg, hpMaxPct, {
    life: baseState?.life,
    baseTypesCfg,
  });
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
    const legacy = getLegacyBaseSiegeMax(baseType, cfg, hpMaxPct);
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

export function applySiegeDamage(
  siege: { shield: number; hp: number },
  shieldDmg: number,
  hpDmg: number,
  siegeDamageTakenPct = 0
): { shield: number; hp: number; broken: boolean } {
  const curShield = Math.max(0, Math.round(siege.shield));
  const curHp = Math.max(0, Math.round(siege.hp));
  const dmgMult =
    siegeDamageTakenPct !== 0 && Number.isFinite(siegeDamageTakenPct)
      ? Math.max(0, 1 + siegeDamageTakenPct / 100)
      : 1;
  const sDmg = Math.max(0, Math.round(shieldDmg * dmgMult));
  const hDmg = Math.max(0, Math.round(hpDmg * dmgMult));

  if (curShield > 0) {
    const nextShield = Math.max(0, curShield - sDmg);
    return {
      shield: nextShield,
      hp: curHp,
      broken: curHp <= 0,
    };
  }

  const nextHp = Math.max(0, curHp - hDmg);
  return {
    shield: 0,
    hp: nextHp,
    broken: nextHp <= 0,
  };
}

export function computeWinsToCapture(
  baseType: BaseType,
  cfg?: BaseSiegeConfigInput,
  options?: BaseSiegeMaxOptions & { siegeHpMaxPct?: number }
): number {
  const safe = sanitizeBaseSiegeConfig(cfg);
  const { maxShield, maxHp } = getBaseSiegeMax(
    baseType,
    safe,
    options?.siegeHpMaxPct ?? 0,
    options
  );
  return (
    Math.ceil(maxShield / safe.shieldDamagePerWin) +
    Math.ceil(maxHp / safe.hpDamagePerWin)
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
  siege: { shield: number; hp: number },
  cfg?: BaseSiegeConfigInput
): number {
  const safeCfg = sanitizeBaseSiegeConfig(cfg);
  const s = Math.max(0, Math.round(siege.shield));
  const h = Math.max(0, Math.round(siege.hp));
  if (s === 0 && h === 0) return 0;
  return (
    Math.ceil(s / safeCfg.shieldDamagePerWin) +
    Math.ceil(h / safeCfg.hpDamagePerWin)
  );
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
  options?: BaseSiegeMaxOptions & { siegeHpMaxPct?: number }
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
  return Math.max(1, Math.round((maxVal * pct) / 100));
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
  const hpMaxPct = getBaseSiegeHpMaxPct(
    curBase.life,
    sector.baseType,
    baseLifeCfg,
    baseTypesCfg
  );
  const siege = getBaseSiege(
    curBase,
    sector.baseType,
    safeCfg,
    baseLifeCfg,
    baseTypesCfg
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

  const repairMaxOpts = {
    life: curBase.life,
    baseTypesCfg,
    siegeHpMaxPct: hpMaxPct,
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
    const { maxShield, maxHp } = getBaseSiegeMax(
      sector.baseType,
      safeCfg,
      getBaseSiegeHpMaxPct(
        existing?.life,
        sector.baseType,
        baseLifeCfg,
        baseTypesCfg
      ),
      { life: existing?.life, baseTypesCfg }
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
