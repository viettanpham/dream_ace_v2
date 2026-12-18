import type {
  ActiveSlotsConfig,
  BattlePenaltyConfig,
  BattleRewardsConfig,
  BattleSpeed,
  FluxTransferConfig,
  FluxTransferLevelRule,
  ItemRarity,
  MechClassId,
  PassiveSlotsConfig,
  RepairFeeTierConfig,
  SectorDifficulty,
  SkillCategory,
  SkillTiersConfig,
  SpEconomyConfig,
} from '../types/game';

/** Hard ceiling for active skill bars & priority lists (replacing legacy 6-slot constant). */
export const ACTIVE_SLOTS_HARD_MAX = 9;

/**
 * Single centralized balance & economy configuration file for DREAM ACE.
 * All leveling, reward, War Points, skill shop, shop, enchant, and garage constants live here.
 */
export const BALANCE_CONFIG = {
  // ---- Per-Gear Progression ----
  startingLevel: 1,
  maxLevel: 100,
  initialStatPoints: 3,
  statPointsPerLevel: 3,
  startingCredits: 350,
  startingWarPoints: 0,

  // EXP to next level = Math.round(expBase * level ^ expExponent)
  expBase: 60,
  expExponent: 1.4,

  // ---- Battle Rewards Rebalance ----
  // EXP per enemy = 25 + 8 * enemyLevel
  // Credits per enemy = 60 + 20 * enemyLevel
  rewardMultDefault: 2.0,
  enemyExpBase: 25,
  enemyExpPerLevel: 8,
  enemyCreditsBase: 60,
  enemyCreditsPerLevel: 20,
  bossRewardMultiplier: 5,

  // War Points earned from battles & base captures
  warPointsPerEnemyBase: 4,
  warPointsPerEnemyLevel: 1,
  warPointsBaseCaptureBonus: {
    Standard: 40,
    Hard: 80,
    Elite: 140,
  } as Record<SectorDifficulty, number>,

  // Victory = 100% base (+ national support for low-level Gears); Defeat/Retreat configured via DEFAULT_BATTLE_REWARDS_CONFIG
  victoryRewardRatio: 1.0,

  // ---- Garage Unlock Prices (by number of Gears currently owned) ----
  garageUnlockPrices: [0, 800, 2000, 4500] as readonly number[],

  // ---- Shop & Cargo Economy ----
  shopStockSize: 12,
  shopRefreshCost: 120,
  shopSellRatio: 0.4,
  maxInventorySize: 100, // default, use getBoxCapacity

  // ---- Auto Battle Tactics ----
  maxTacticsRules: 12,

  // ---- Enchant (+0 to +10) ----
  enchantMaxLevel: 10,
  enchantBonusPerLevel: 0.08,
  enchantSuccessRates: [100, 92, 84, 75, 66, 58, 50, 42, 36, 30] as readonly number[],
  enchantBaseCostFloor: 40,
  enchantPriceCostFactor: 0.14,
  enchantLevelCostStep: 0.45,

  // ---- Gear Skill System (Default cap 30, configurable 1+, +10% effect/level, hard max 9-slot active bar) ----
  /** @deprecated Use ACTIVE_SLOTS_HARD_MAX (9) as ceiling and getUnlockedActiveSlots() per Gear. */
  maxEquippedActiveSkills: ACTIVE_SLOTS_HARD_MAX,
  skillMaxLevel: 30,
  skillEffectScalePerLevel: 0.1, // +10% effect per level above Lv1
  skillLevelReqStep: 4, // Gear level needed for skill Lv n = unlockLevel + 4 * (n - 1)
  skillLearnBaseCost: {
    normal: 160,
    passive: 220,
    special: 420,
    elite: 750,
  } as Record<SkillCategory, number>,
  skillUpgradeCosts: [250, 550, 1100, 2200] as readonly number[],
  openingCardCosts: {
    special: 800,
    elite: 1600,
  },

  // ---- Randomized Item Rarity Config ----
  rarityAffixCount: {
    common: 0,
    uncommon: 0,
    rare: 1,
    epic: 2,
    legendary: 3,
  } as Record<ItemRarity, number>,

  rarityStatMultiplier: {
    common: 1.0,
    uncommon: 1.08,
    rare: 1.16,
    epic: 1.34,
    legendary: 1.56,
  } as Record<ItemRarity, number>,

  rarityPriceMultiplier: {
    common: 1.0,
    uncommon: 1.3,
    rare: 1.65,
    epic: 2.75,
    legendary: 4.6,
  } as Record<ItemRarity, number>,

  tierStatScale: [1.0, 1.45, 2.05, 2.8] as readonly number[],
  /** @deprecated Replaced by PRICE_FORMULA.tierFactor in src/data/itemPricing.ts */
  tierPriceScale: [1.0, 1.85, 3.2, 5.4] as readonly number[],

  // ---- Drop Rates per Sector Difficulty ----
  dropConfig: {
    Standard: {
      perEnemyDropChance: 0.28,
      maxDropsPerBattle: 2,
      rarityWeights: { common: 42, uncommon: 22, rare: 26, epic: 8, legendary: 2 },
      maxTier: 2,
    },
    Hard: {
      perEnemyDropChance: 0.36,
      maxDropsPerBattle: 3,
      rarityWeights: { common: 26, uncommon: 14, rare: 38, epic: 17, legendary: 5 },
      maxTier: 3,
    },
    Elite: {
      perEnemyDropChance: 0.45,
      maxDropsPerBattle: 3,
      rarityWeights: { common: 12, uncommon: 6, rare: 38, epic: 31, legendary: 13 },
      maxTier: 4,
    },
  } as Record<
    SectorDifficulty,
    {
      perEnemyDropChance: number;
      maxDropsPerBattle: number;
      rarityWeights: Record<ItemRarity, number>;
      maxTier: number;
    }
  > ,

  // ---- Status Effects ----
  burnDamageRatio: 0.08, // 8% of Max HP per turn
  slowSpeedPenalty: 0.3, // -30% Turn Speed
  shieldBreakDuration: 2,
  backRowDamageReduction: 0.15, // 15% damage reduction in back row unless attacker is in Siege Mode

  // ---- Battle Speed Delays (ms) ----
  battleSpeedDelays: {
    1: 760,
    2: 400,
    3: 240,
    5: 120,
    10: 40,
    12: 32,
    15: 24,
    20: 16,
    30: 10,
  } as Record<BattleSpeed, number>,
  maxAccuracyPct: 30,
} as const;

export const DEFAULT_ENRAGE_CONFIG = {
  rage: {
    startRound: 20,
    everyRounds: 1,
    maxStacks: 100,
    value: 5,
  },
  frenzy: {
    startRound: 25,
    everyRounds: 1,
    maxStacks: 100,
    value: 10,
  },
  berserker: {
    startRound: 30,
    everyRounds: 1,
    maxStacks: 100,
    critRatePct: 3,
    critDamagePct: 10,
    critOverflowRatio: 2,
  },
} as const;

export function cloneEnrageConfig(cfg: {
  rage: { startRound: number; everyRounds: number; maxStacks: number; value: number };
  frenzy: { startRound: number; everyRounds: number; maxStacks: number; value: number };
  berserker: {
    startRound: number;
    everyRounds: number;
    maxStacks: number;
    critRatePct: number;
    critDamagePct: number;
    critOverflowRatio?: number;
  };
} = DEFAULT_ENRAGE_CONFIG) {
  return {
    rage: { ...cfg.rage },
    frenzy: { ...cfg.frenzy },
    berserker: {
      ...cfg.berserker,
      critOverflowRatio:
        cfg.berserker.critOverflowRatio ??
        DEFAULT_ENRAGE_CONFIG.berserker.critOverflowRatio,
    },
  };
}

export const COMBAT_FORMULAS = {
  hpPerDefense: 8,
  hpPerLevel: 22,
  shieldPerShieldStat: 6,
  shieldPerLevel: 8,
  spPerSpirit: 2,
  spPerLevel: 2,
  speedFuelWeight: 0.85,
  speedEvasionWeight: 0.55,
  dodgePerEvasion: 0.75,
  maxDodgeChance: 42,
  baseCritChance: 8,
  critPerEvasion: 0.4,
  maxCritChance: 65,
  critDamageMultiplier: 1.5,
  defenseMitigationDivisor: 65,
  defendDamageMultiplier: 0.5,
  attackSpGain: 0,
  defendSpGain: 0,
  defendShieldRestoreRatio: 0.16,
  damageVarianceMin: 0.92,
  damageVarianceMax: 1.08,
} as const;

export const DEFAULT_SP_ECONOMY_CONFIG: SpEconomyConfig = {
  regenPerSpirit: 0.3,
  classFactor: {
    striker: 1,
    interceptor: 1,
    siege: 1,
    support: 1.3,
  },
  costLevelPct: 0.02,
  spCostMult: 3,
};

export function cloneSpEconomyConfig(cfg: SpEconomyConfig): SpEconomyConfig {
  return {
    regenPerSpirit: cfg.regenPerSpirit,
    classFactor: { ...cfg.classFactor },
    costLevelPct: cfg.costLevelPct,
    spCostMult: cfg.spCostMult ?? DEFAULT_SP_ECONOMY_CONFIG.spCostMult,
  };
}

function clampSpNum(
  raw: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, raw));
}

export function sanitizeSpEconomyConfig(raw: unknown): SpEconomyConfig {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const rawFactors =
    obj.classFactor && typeof obj.classFactor === 'object' && !Array.isArray(obj.classFactor)
      ? (obj.classFactor as Record<string, unknown>)
      : {};
  const classIds: MechClassId[] = ['striker', 'interceptor', 'siege', 'support'];
  const classFactor = { ...DEFAULT_SP_ECONOMY_CONFIG.classFactor };
  for (const id of classIds) {
    classFactor[id] = clampSpNum(
      rawFactors[id],
      0.1,
      3,
      DEFAULT_SP_ECONOMY_CONFIG.classFactor[id]
    );
  }
  return {
    regenPerSpirit: clampSpNum(
      obj.regenPerSpirit,
      0,
      2,
      DEFAULT_SP_ECONOMY_CONFIG.regenPerSpirit
    ),
    classFactor,
    costLevelPct: clampSpNum(
      obj.costLevelPct,
      0,
      0.1,
      DEFAULT_SP_ECONOMY_CONFIG.costLevelPct
    ),
    spCostMult: clampSpNum(
      obj.spCostMult,
      0.1,
      999_999_999,
      DEFAULT_SP_ECONOMY_CONFIG.spCostMult
    ),
  };
}

export const DEFAULT_STEALTH_CONFIG = {
  lidarDetectMin: 1,
  lidarDetectMax: 5,
} as const;

export function cloneStealthConfig(cfg: {
  lidarDetectMin: number;
  lidarDetectMax: number;
}) {
  return {
    lidarDetectMin: cfg.lidarDetectMin,
    lidarDetectMax: cfg.lidarDetectMax,
  };
}

export function sanitizeStealthConfig(raw: unknown): {
  lidarDetectMin: number;
  lidarDetectMax: number;
} {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const clampInt = (val: unknown, min: number, max: number, fallback: number) => {
    const n = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : fallback;
    return Math.max(min, Math.min(max, n));
  };
  const lidarDetectMin = clampInt(
    obj.lidarDetectMin,
    1,
    10,
    DEFAULT_STEALTH_CONFIG.lidarDetectMin
  );
  const rawMax = clampInt(
    obj.lidarDetectMax,
    1,
    10,
    DEFAULT_STEALTH_CONFIG.lidarDetectMax
  );
  const lidarDetectMax = Math.max(lidarDetectMin, rawMax);
  return {
    lidarDetectMin,
    lidarDetectMax,
  };
}

export function computeLidarDetectCount(
  skillLevel: number,
  stealthCfg?: unknown,
  skillMaxLevel: number = BALANCE_CONFIG.skillMaxLevel
): number {
  const cfg = sanitizeStealthConfig(stealthCfg);
  const maxLv = sanitizeSkillMaxLevel(skillMaxLevel);
  const safeLv = Number.isFinite(skillLevel) ? skillLevel : 1;
  const lv = Math.max(1, Math.min(maxLv, Math.round(safeLv || 1)));
  if (maxLv <= 1) return Math.round(cfg.lidarDetectMin);
  return Math.round(
    cfg.lidarDetectMin +
      ((cfg.lidarDetectMax - cfg.lidarDetectMin) * (lv - 1)) / (maxLv - 1)
  );
}

export const DEFAULT_FLUX_TRANSFER_LEVELS: readonly FluxTransferLevelRule[] = [
  { targets: 3, pct: 3, fee: 10 },
  { targets: 4, pct: 4, fee: 8 },
  { targets: 5, pct: 5, fee: 5 },
  { targets: 6, pct: 6, fee: 3 },
  { targets: 7, pct: 8, fee: 1 },
];

export const DEFAULT_FLUX_TRANSFER_CONFIG: Required<FluxTransferConfig> = {
  levels: DEFAULT_FLUX_TRANSFER_LEVELS.map((r) => ({ ...r })),
  minPerLevel: 20,
  allySpBelowPct: 25,
  keepSelfPct: 50,
};

export function cloneFluxTransferConfig(
  cfg: FluxTransferConfig
): Required<FluxTransferConfig> {
  const clean = sanitizeFluxTransferConfig(cfg);
  return {
    levels: clean.levels.map((r) => ({ ...r })),
    minPerLevel: clean.minPerLevel,
    allySpBelowPct: clean.allySpBelowPct,
    keepSelfPct: clean.keepSelfPct,
  };
}

export function sanitizeFluxTransferConfig(
  raw: unknown
): Required<FluxTransferConfig> {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const rawLevels = Array.isArray(obj.levels) ? obj.levels : [];
  const levels: FluxTransferLevelRule[] = DEFAULT_FLUX_TRANSFER_LEVELS.map(
    (def, idx) => {
      const row =
        rawLevels[idx] &&
        typeof rawLevels[idx] === 'object' &&
        !Array.isArray(rawLevels[idx])
          ? (rawLevels[idx] as Record<string, unknown>)
          : {};
      return {
        targets: Math.round(clampSpNum(row.targets, 1, 10, def.targets)),
        pct: clampSpNum(row.pct, 0, 100, def.pct),
        fee: clampSpNum(row.fee, 0, 100, def.fee),
      };
    }
  );
  return {
    levels,
    minPerLevel: Math.round(
      clampSpNum(
        obj.minPerLevel,
        0,
        200,
        DEFAULT_FLUX_TRANSFER_CONFIG.minPerLevel
      )
    ),
    allySpBelowPct: clampSpNum(
      obj.allySpBelowPct,
      0,
      100,
      DEFAULT_FLUX_TRANSFER_CONFIG.allySpBelowPct
    ),
    keepSelfPct: clampSpNum(
      obj.keepSelfPct,
      0,
      100,
      DEFAULT_FLUX_TRANSFER_CONFIG.keepSelfPct
    ),
  };
}

export function getClampedFluxSkillLevel(
  skillLevel: number,
  skillMaxLevel: number = DEFAULT_SKILL_MAX_LEVEL
): number {
  const maxLv = sanitizeSkillMaxLevel(skillMaxLevel);
  const safeLv = Number.isFinite(skillLevel) ? skillLevel : 1;
  return Math.max(1, Math.min(maxLv, Math.floor(safeLv || 1)));
}

export const DEFAULT_SKILL_MAX_LEVEL = BALANCE_CONFIG.skillMaxLevel;
export const MIN_SKILL_MAX_LEVEL = 1;
export const MAX_SKILL_MAX_LEVEL = 999999999;
export const DEFAULT_PASSIVE_SCALE_AFTER_5 = 0.5;
export const DEFAULT_RESTORE_PCT_CAP = 0.8;
export const MIN_RESTORE_PCT_CAP = 0.1;
export const MAX_RESTORE_PCT_CAP = 1.0;
export const DEFAULT_PASSIVE_SLOTS_CONFIG: PassiveSlotsConfig = {
  initial: 2,
  everyLevels: 5,
  max: 12,
};
export const DEFAULT_ACTIVE_SLOTS_CONFIG: ActiveSlotsConfig = {
  initial: 3,
  everyLevels: 5,
  max: ACTIVE_SLOTS_HARD_MAX,
};

export function sanitizeSkillMaxLevel(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_SKILL_MAX_LEVEL;
  }
  return Math.max(MIN_SKILL_MAX_LEVEL, Math.min(MAX_SKILL_MAX_LEVEL, Math.round(raw)));
}

export function getEffectiveSkillMaxLevel(
  adminOrCap?: { skillMaxLevel?: unknown } | number | null
): number {
  if (typeof adminOrCap === 'number') {
    return sanitizeSkillMaxLevel(adminOrCap);
  }
  return sanitizeSkillMaxLevel(adminOrCap?.skillMaxLevel);
}

export function sanitizePassiveScaleAfter5(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_PASSIVE_SCALE_AFTER_5;
  }
  return Math.max(0, Math.min(1, Math.round(raw * 100) / 100));
}

export function sanitizeRestorePctCap(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_RESTORE_PCT_CAP;
  }
  return Math.max(
    MIN_RESTORE_PCT_CAP,
    Math.min(MAX_RESTORE_PCT_CAP, Math.round(raw * 100) / 100)
  );
}

export function sanitizePassiveSlotsConfig(raw: unknown): PassiveSlotsConfig {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const initialRaw =
    typeof obj.initial === 'number' && Number.isFinite(obj.initial)
      ? Math.round(obj.initial)
      : DEFAULT_PASSIVE_SLOTS_CONFIG.initial;
  const initial = Math.max(1, Math.min(12, initialRaw));
  const everyRaw =
    typeof obj.everyLevels === 'number' && Number.isFinite(obj.everyLevels)
      ? Math.round(obj.everyLevels)
      : DEFAULT_PASSIVE_SLOTS_CONFIG.everyLevels;
  const everyLevels = Math.max(1, Math.min(50, everyRaw));
  const maxRaw =
    typeof obj.max === 'number' && Number.isFinite(obj.max)
      ? Math.round(obj.max)
      : DEFAULT_PASSIVE_SLOTS_CONFIG.max;
  const max = Math.max(initial, Math.min(12, maxRaw));
  return { initial, everyLevels, max };
}

export function clonePassiveSlotsConfig(
  cfg?: Partial<PassiveSlotsConfig> | null
): PassiveSlotsConfig {
  return { ...sanitizePassiveSlotsConfig(cfg) };
}

export function getUnlockedPassiveSlots(
  level: number,
  cfg?: Partial<PassiveSlotsConfig> | null
): number {
  const clean = sanitizePassiveSlotsConfig(cfg);
  const lv = Number.isFinite(level) ? Math.max(0, Math.floor(level)) : 0;
  return Math.min(clean.max, clean.initial + Math.floor(lv / clean.everyLevels));
}

export function getPassiveSlotUnlockGearLevel(
  slotIndex: number,
  cfg?: Partial<PassiveSlotsConfig> | null
): number {
  const clean = sanitizePassiveSlotsConfig(cfg);
  if (slotIndex < clean.initial) return 1;
  return Math.max(1, (slotIndex + 1 - clean.initial) * clean.everyLevels);
}

export function sanitizeActiveSlotsConfig(raw: unknown): ActiveSlotsConfig {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const initialRaw =
    typeof obj.initial === 'number' && Number.isFinite(obj.initial)
      ? Math.round(obj.initial)
      : DEFAULT_ACTIVE_SLOTS_CONFIG.initial;
  const initial = Math.max(1, Math.min(ACTIVE_SLOTS_HARD_MAX, initialRaw));
  const everyRaw =
    typeof obj.everyLevels === 'number' && Number.isFinite(obj.everyLevels)
      ? Math.round(obj.everyLevels)
      : DEFAULT_ACTIVE_SLOTS_CONFIG.everyLevels;
  const everyLevels = Math.max(1, Math.min(50, everyRaw));
  const maxRaw =
    typeof obj.max === 'number' && Number.isFinite(obj.max)
      ? Math.round(obj.max)
      : DEFAULT_ACTIVE_SLOTS_CONFIG.max;
  const max = Math.max(initial, Math.min(ACTIVE_SLOTS_HARD_MAX, maxRaw));
  return { initial, everyLevels, max };
}

export function cloneActiveSlotsConfig(
  cfg?: Partial<ActiveSlotsConfig> | null
): ActiveSlotsConfig {
  return { ...sanitizeActiveSlotsConfig(cfg) };
}

export function getUnlockedActiveSlots(
  level: number,
  cfg?: Partial<ActiveSlotsConfig> | null
): number {
  const clean = sanitizeActiveSlotsConfig(cfg);
  const lv = Number.isFinite(level) ? Math.max(0, Math.floor(level)) : 0;
  return Math.min(clean.max, clean.initial + Math.floor(lv / clean.everyLevels));
}

export function getActiveSlotUnlockGearLevel(
  slotIndex: number,
  cfg?: Partial<ActiveSlotsConfig> | null
): number {
  const clean = sanitizeActiveSlotsConfig(cfg);
  if (slotIndex < clean.initial) return 1;
  return Math.max(1, (slotIndex + 1 - clean.initial) * clean.everyLevels);
}

export function getFluxTransferRule(
  skillLevel: number,
  cfg?: FluxTransferConfig | null,
  skillMaxLevel: number = DEFAULT_SKILL_MAX_LEVEL
): FluxTransferLevelRule {
  const clean = sanitizeFluxTransferConfig(cfg);
  const maxLv = sanitizeSkillMaxLevel(skillMaxLevel);
  const lv = getClampedFluxSkillLevel(skillLevel, maxLv);
  if (maxLv === clean.levels.length) {
    return { ...clean.levels[lv - 1] };
  }
  const first = clean.levels[0];
  const last = clean.levels[clean.levels.length - 1];
  const t = maxLv <= 1 ? 0 : (lv - 1) / (maxLv - 1);
  return {
    targets: Math.max(
      1,
      Math.round(first.targets + (last.targets - first.targets) * t)
    ),
    pct: Math.round((first.pct + (last.pct - first.pct) * t) * 100) / 100,
    fee: Math.round((first.fee + (last.fee - first.fee) * t) * 100) / 100,
  };
}

export function getFluxMinPerAlly(
  skillLevel: number,
  cfg?: FluxTransferConfig | null,
  skillMaxLevel: number = DEFAULT_SKILL_MAX_LEVEL
): number {
  const clean = sanitizeFluxTransferConfig(cfg);
  const lv = getClampedFluxSkillLevel(skillLevel, skillMaxLevel);
  return clean.minPerLevel * lv;
}

export function getFluxPlannedAmountEach(
  actorSp: number,
  skillLevel: number,
  cfg?: FluxTransferConfig | null,
  skillMaxLevel: number = DEFAULT_SKILL_MAX_LEVEL
): number {
  const rule = getFluxTransferRule(skillLevel, cfg, skillMaxLevel);
  const minPerAlly = getFluxMinPerAlly(skillLevel, cfg, skillMaxLevel);
  const safeSp = Math.max(0, Math.floor(actorSp));
  return Math.max(Math.floor(safeSp * (rule.pct / 100)), minPerAlly);
}

export function getFluxMinCastCost(
  actorSp: number,
  skillLevel: number,
  cfg?: FluxTransferConfig | null,
  skillMaxLevel: number = DEFAULT_SKILL_MAX_LEVEL
): number {
  const rule = getFluxTransferRule(skillLevel, cfg, skillMaxLevel);
  const amountEach = getFluxPlannedAmountEach(
    actorSp,
    skillLevel,
    cfg,
    skillMaxLevel
  );
  return amountEach > 0 ? Math.ceil(amountEach * (1 + rule.fee / 100)) : 0;
}

export function getGarageUnlockCost(ownedCount: number): number {
  const idx = Math.max(
    0,
    Math.min(BALANCE_CONFIG.garageUnlockPrices.length - 1, ownedCount)
  );
  return BALANCE_CONFIG.garageUnlockPrices[idx];
}

export function getSkillUpgradeBaseCostForTargetLevel(targetLevel: number): number {
  const lv = Math.max(2, Math.floor(targetLevel));
  const table = BALANCE_CONFIG.skillUpgradeCosts;
  const idx = lv - 2;
  if (idx < table.length) {
    return table[idx];
  }
  const lastCost = table[table.length - 1];
  const extraLevels = idx - (table.length - 1);
  const raw = lastCost * Math.pow(1.8, extraLevels);
  return Number.isFinite(raw)
    ? Math.min(Number.MAX_SAFE_INTEGER, Math.round(raw))
    : Number.MAX_SAFE_INTEGER;
}

export function getSkillUpgradeCost(
  currentLevel: number,
  skillMaxLevel: number = DEFAULT_SKILL_MAX_LEVEL
): number | null {
  const maxLv = sanitizeSkillMaxLevel(skillMaxLevel);
  if (currentLevel >= maxLv) return null;
  return getSkillUpgradeBaseCostForTargetLevel(Math.max(1, currentLevel) + 1);
}

export function getSkillPurchaseCost(
  category: SkillCategory,
  unlockLevel: number,
  targetLevel: number
): number {
  const base = BALANCE_CONFIG.skillLearnBaseCost[category] + unlockLevel * 18;
  if (targetLevel <= 1) return base;
  const stepCost = getSkillUpgradeBaseCostForTargetLevel(targetLevel);
  const raw = stepCost + unlockLevel * 20;
  return Number.isFinite(raw)
    ? Math.min(Number.MAX_SAFE_INTEGER, Math.round(raw))
    : Number.MAX_SAFE_INTEGER;
}

let runtimeMaxLevel: number = BALANCE_CONFIG.maxLevel;

export function sanitizeMaxLevel(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return BALANCE_CONFIG.maxLevel;
  }
  const rounded = Math.round(raw);
  if (rounded < 1) {
    return BALANCE_CONFIG.maxLevel;
  }
  return rounded;
}

export function getMaxLevel(): number {
  return runtimeMaxLevel;
}

export function setRuntimeMaxLevel(raw: unknown): number {
  runtimeMaxLevel = sanitizeMaxLevel(raw);
  return runtimeMaxLevel;
}

export const DEFAULT_BATTLE_REWARDS_CONFIG: BattleRewardsConfig = {
  supportMaxLevel: 10,
  supportExpPerLevelPct: 20,
  supportCreditWpPerLevelPct: 10,
  defeatExpPct: 5,
  defeatCreditPct: 20,
  defeatWpPct: 50,
  defeatMaxPctOfVictory: 50,
  retreatRewardPct: 50,
};

function clampBattleRewardNum(
  raw: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, raw));
}

export function cloneBattleRewardsConfig(
  cfg: BattleRewardsConfig
): BattleRewardsConfig {
  return { ...cfg };
}

export function sanitizeBattleRewardsConfig(
  raw: unknown
): BattleRewardsConfig {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  return {
    supportMaxLevel: Math.round(
      clampBattleRewardNum(
        obj.supportMaxLevel,
        0,
        100,
        DEFAULT_BATTLE_REWARDS_CONFIG.supportMaxLevel
      )
    ),
    supportExpPerLevelPct: clampBattleRewardNum(
      obj.supportExpPerLevelPct,
      0,
      500,
      DEFAULT_BATTLE_REWARDS_CONFIG.supportExpPerLevelPct
    ),
    supportCreditWpPerLevelPct: clampBattleRewardNum(
      obj.supportCreditWpPerLevelPct,
      0,
      500,
      DEFAULT_BATTLE_REWARDS_CONFIG.supportCreditWpPerLevelPct
    ),
    defeatExpPct: clampBattleRewardNum(
      obj.defeatExpPct,
      0,
      100,
      DEFAULT_BATTLE_REWARDS_CONFIG.defeatExpPct
    ),
    defeatCreditPct: clampBattleRewardNum(
      obj.defeatCreditPct,
      0,
      100,
      DEFAULT_BATTLE_REWARDS_CONFIG.defeatCreditPct
    ),
    defeatWpPct: clampBattleRewardNum(
      obj.defeatWpPct,
      0,
      100,
      DEFAULT_BATTLE_REWARDS_CONFIG.defeatWpPct
    ),
    defeatMaxPctOfVictory: clampBattleRewardNum(
      obj.defeatMaxPctOfVictory,
      0,
      100,
      DEFAULT_BATTLE_REWARDS_CONFIG.defeatMaxPctOfVictory
    ),
    retreatRewardPct: clampBattleRewardNum(
      obj.retreatRewardPct,
      0,
      100,
      DEFAULT_BATTLE_REWARDS_CONFIG.retreatRewardPct
    ),
  };
}

export const DEFAULT_BATTLE_PENALTY_CONFIG: BattlePenaltyConfig = {
  retreatFreeLevel: 10,
  retreatExpPenaltyPct: 10,
  retreatShortfallExtraCreditPct: 20,
  retreatWpPenaltyPct: 10,
  defeatFreeLevel: 10,
  defeatExpPenaltyFactor: 0.5,
  repairDefeat: {
    subsidyLevel: 15,
    subsidyMax: 20000,
    hpCoef: 10,
    shieldCoef: 10,
  },
  repairRetreat: {
    subsidyLevel: 12,
    subsidyMax: 10000,
    hpCoef: 10,
    shieldCoef: 10,
  },
};

function clampNonNegativeNum(raw: unknown, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(0, raw);
}

function sanitizeRepairTier(
  raw: unknown,
  def: RepairFeeTierConfig
): RepairFeeTierConfig {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  return {
    subsidyLevel: Math.round(
      clampNonNegativeNum(obj.subsidyLevel, def.subsidyLevel)
    ),
    subsidyMax: Math.round(
      clampNonNegativeNum(obj.subsidyMax, def.subsidyMax)
    ),
    hpCoef: clampNonNegativeNum(obj.hpCoef, def.hpCoef),
    shieldCoef: clampNonNegativeNum(obj.shieldCoef, def.shieldCoef),
  };
}

export function cloneBattlePenaltyConfig(
  cfg: BattlePenaltyConfig
): BattlePenaltyConfig {
  return {
    ...cfg,
    repairDefeat: { ...cfg.repairDefeat },
    repairRetreat: { ...cfg.repairRetreat },
  };
}

export function sanitizeBattlePenaltyConfig(raw: unknown): BattlePenaltyConfig {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  return {
    retreatFreeLevel: Math.round(
      clampNonNegativeNum(
        obj.retreatFreeLevel,
        DEFAULT_BATTLE_PENALTY_CONFIG.retreatFreeLevel
      )
    ),
    retreatExpPenaltyPct: clampNonNegativeNum(
      obj.retreatExpPenaltyPct,
      DEFAULT_BATTLE_PENALTY_CONFIG.retreatExpPenaltyPct
    ),
    retreatShortfallExtraCreditPct: clampNonNegativeNum(
      obj.retreatShortfallExtraCreditPct,
      DEFAULT_BATTLE_PENALTY_CONFIG.retreatShortfallExtraCreditPct
    ),
    retreatWpPenaltyPct: clampNonNegativeNum(
      obj.retreatWpPenaltyPct,
      DEFAULT_BATTLE_PENALTY_CONFIG.retreatWpPenaltyPct
    ),
    defeatFreeLevel: Math.round(
      clampNonNegativeNum(
        obj.defeatFreeLevel,
        DEFAULT_BATTLE_PENALTY_CONFIG.defeatFreeLevel
      )
    ),
    defeatExpPenaltyFactor: Math.min(
      5,
      clampNonNegativeNum(
        obj.defeatExpPenaltyFactor,
        DEFAULT_BATTLE_PENALTY_CONFIG.defeatExpPenaltyFactor
      )
    ),
    repairDefeat: sanitizeRepairTier(
      obj.repairDefeat,
      DEFAULT_BATTLE_PENALTY_CONFIG.repairDefeat
    ),
    repairRetreat: sanitizeRepairTier(
      obj.repairRetreat,
      DEFAULT_BATTLE_PENALTY_CONFIG.repairRetreat
    ),
  };
}

export const DEFAULT_SKILL_WP_COST_FACTOR = 0.001;
export const MIN_SKILL_WP_COST_FACTOR = 0.0001;
export const MAX_SKILL_WP_COST_FACTOR = 1;

export const DEFAULT_SKILL_CARD_PRICE_MULT = 10;
export const MIN_SKILL_CARD_PRICE_MULT = 0.1;
export const MAX_SKILL_CARD_PRICE_MULT = 999999999;

export const DEFAULT_SKILL_TIERS_CONFIG: SkillTiersConfig = {
  striker: {
    active: { creditCount: 2, cardCount: 2 },
    passive: { creditCount: 1, cardCount: 2 },
  },
  siege: {
    active: { creditCount: 2, cardCount: 2 },
    passive: { creditCount: 1, cardCount: 2 },
  },
  interceptor: {
    active: { creditCount: 2, cardCount: 2 },
    passive: { creditCount: 1, cardCount: 2 },
  },
  support: {
    active: { creditCount: 2, cardCount: 3 },
    passive: { creditCount: 1, cardCount: 3 },
  },
};

export function cloneSkillTiersConfig(
  cfg: SkillTiersConfig = DEFAULT_SKILL_TIERS_CONFIG
): SkillTiersConfig {
  return {
    striker: {
      active: { ...cfg.striker.active },
      passive: { ...cfg.striker.passive },
    },
    siege: {
      active: { ...cfg.siege.active },
      passive: { ...cfg.siege.passive },
    },
    interceptor: {
      active: { ...cfg.interceptor.active },
      passive: { ...cfg.interceptor.passive },
    },
    support: {
      active: { ...cfg.support.active },
      passive: { ...cfg.support.passive },
    },
  };
}

export function sanitizeSkillWpCostFactor(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return DEFAULT_SKILL_WP_COST_FACTOR;
  const clamped = Math.max(
    MIN_SKILL_WP_COST_FACTOR,
    Math.min(MAX_SKILL_WP_COST_FACTOR, num)
  );
  return Number(clamped.toFixed(6));
}

export function sanitizeSkillCardPriceMult(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return DEFAULT_SKILL_CARD_PRICE_MULT;
  const clamped = Math.max(
    MIN_SKILL_CARD_PRICE_MULT,
    Math.min(MAX_SKILL_CARD_PRICE_MULT, num)
  );
  return Number(clamped.toFixed(4));
}

export function readPriceOverride(
  priceOverrides: Record<string, number> | null | undefined,
  itemId: string | undefined
): number | null {
  if (!priceOverrides || typeof priceOverrides !== 'object' || !itemId) {
    return null;
  }
  const raw = priceOverrides[itemId];
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
    return null;
  }
  const intVal = Math.round(raw);
  return intVal >= 1 ? intVal : null;
}

export const VOICE_MAX_PER_ROUND_CAP = 50;

export const OLD_VOICE_DEFAULTS = {
  enabled: true,
  actionCooldown: 3,
  maxPerRound: 2,
  chances: {
    startTaunt: 30,
    skillAttack: 15,
    skillSupport: 20,
    supplyUse: 25,
    kill: 40,
    crit: 30,
    evade: 25,
    lowHp: 60,
    shieldBreak: 35,
    allyDown: 40,
    win: 100,
    lose: 100,
  },
} as const;

export const VOICE_DEFAULTS = {
  enabled: true,
  actionCooldown: 0,
  maxPerRound: VOICE_MAX_PER_ROUND_CAP,
  chances: {
    startTaunt: 100,
    skillAttack: 100,
    skillSupport: 100,
    supplyUse: 100,
    kill: 100,
    crit: 100,
    evade: 100,
    lowHp: 60,
    shieldBreak: 100,
    allyDown: 100,
    win: 100,
    lose: 100,
  },
} as const;

export const ALLOWED_BATTLE_SPEEDS: BattleSpeed[] = [
  1, 2, 3, 5, 10, 12, 15, 20, 30,
];

export const MIN_DEFEAT_STREAK_LIMIT = 1;
export const MAX_DEFEAT_STREAK_LIMIT = 99;
export const DEFAULT_DEFEAT_STREAK_LIMIT = 3;

export function clampDefeatStreakLimit(
  raw: unknown,
  fallback: number = DEFAULT_DEFEAT_STREAK_LIMIT
): number {
  const safeFallback = Math.max(
    MIN_DEFEAT_STREAK_LIMIT,
    Math.min(MAX_DEFEAT_STREAK_LIMIT, Math.round(fallback))
  );
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return safeFallback;
    return Math.max(
      MIN_DEFEAT_STREAK_LIMIT,
      Math.min(MAX_DEFEAT_STREAK_LIMIT, Math.round(raw))
    );
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return safeFallback;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) return safeFallback;
    return Math.max(
      MIN_DEFEAT_STREAK_LIMIT,
      Math.min(MAX_DEFEAT_STREAK_LIMIT, Math.round(parsed))
    );
  }
  return safeFallback;
}
