import { EMPTY_STAT_BLOCK, STAT_KEYS } from '../data/classes';
import { EQUIPMENT_SLOTS } from '../data/items';
import {
  RAID_GEAR_STEPS,
  RAID_IF_TIER_MULT,
  type RaidGearStep,
} from '../data/raids';
import type {
  AdminConfig,
  ItemSpecialTraits,
  MechClassId,
  RaidGearSpec,
  StatBlock,
} from '../types/game';
import { generateItemInstance, getEffectiveItemStats } from './equipment';
import { createSeededRng } from './raidRng';

/** Rolls one full set (every slot) and returns its summed stats and number traits. */
export function rollRaidGearSet(
  classId: MechClassId,
  level: number,
  spec: RaidGearSpec,
  adminConfig: Partial<AdminConfig> | undefined,
  rng: () => number
): { stats: StatBlock; traits: ItemSpecialTraits } {
  const stats: StatBlock = { ...EMPTY_STAT_BLOCK };
  let critBonusPct = 0;
  let armorPiercePct = 0;
  let splashPct = 0;
  let spRegenPerTurn = 0;
  let evasionMod = 0;
  let accuracyPct = 0;

  for (const slot of EQUIPMENT_SLOTS) {
    const inst = generateItemInstance(
      {
        slot,
        rarity: spec.rarity,
        enchantLevel: spec.enchant,
        requiredLevel: Math.max(1, Math.floor(level)),
        classRestriction: classId,
        itemLevels: adminConfig?.itemLevels,
      },
      rng
    );
    const eff = getEffectiveItemStats(inst);
    for (const k of STAT_KEYS) {
      stats[k] += eff[k];
    }
    const tr = inst.specialTraits;
    if (tr) {
      critBonusPct += tr.critBonusPct ?? 0;
      armorPiercePct += tr.armorPiercePct ?? 0;
      splashPct += tr.splashPct ?? 0;
      spRegenPerTurn += tr.spRegenPerTurn ?? 0;
      evasionMod += tr.evasionMod ?? 0;
      accuracyPct += tr.accuracyPct ?? 0;
    }
  }

  return {
    stats,
    traits: {
      critBonusPct,
      armorPiercePct,
      splashPct,
      spRegenPerTurn,
      evasionMod,
      accuracyPct,
    },
  };
}

const POWER_SEED = 0x6ea51ad;
const SETS_PER_STEP = 24;
/** A set weaker than this share of a full common set has no step. */
const LOWEST_STEP_RATIO = 0.7;

/**
 * Gear strength = the sum of all stats, the same measure NPC gear follows (computeRaidCommanderGearRatio).
 * Attack x HP was tried: two sets of the same rarity differ by up to 30% there, more than one step of the ladder.
 */
function sumPositiveStats(stats: StatBlock): number {
  let sum = 0;
  for (const k of STAT_KEYS) sum += Math.max(0, stats[k]);
  return sum;
}

const NO_CONFIG = {};
/** Average strength of the 12 steps, per config object, class and level. */
const stepPowerCache = new WeakMap<object, Map<string, number[]>>();

function getStepPowers(
  classId: MechClassId,
  level: number,
  adminConfig: Partial<AdminConfig> | undefined
): number[] {
  const owner: object = adminConfig ?? NO_CONFIG;
  let byKey = stepPowerCache.get(owner);
  if (!byKey) {
    byKey = new Map();
    stepPowerCache.set(owner, byKey);
  }
  const key = `${classId}:${level}`;
  const cached = byKey.get(key);
  if (cached) return cached;

  const powers = RAID_GEAR_STEPS.map((step) => {
    const rng = createSeededRng(POWER_SEED);
    let sum = 0;
    for (let i = 0; i < SETS_PER_STEP; i++) {
      sum += sumPositiveStats(
        rollRaidGearSet(classId, level, step, adminConfig, rng).stats
      );
    }
    const ifMult = step.ifTier ? RAID_IF_TIER_MULT[step.ifTier] : 1;
    return (sum / SETS_PER_STEP) * ifMult;
  });
  byKey.set(key, powers);
  return powers;
}

/** Step of a mode's standard gear; an enchant between two steps takes the lower one. */
function findStepIndex(spec: RaidGearSpec): number {
  let found = 0;
  RAID_GEAR_STEPS.forEach((s, i) => {
    if (!s.ifTier && s.rarity === spec.rarity && s.enchant <= spec.enchant) {
      found = i;
    }
  });
  return found;
}

export function getRaidGearAdvice(params: {
  standardGear: RaidGearSpec;
  mk: number;
  classId: MechClassId;
  level: number;
  ownStats: StatBlock;
  adminConfig?: Partial<AdminConfig>;
}): {
  recommendedGear: RaidGearStep;
  commanderGear: RaidGearStep | null;
  gearStepDiff: number;
} {
  const { classId, level, adminConfig } = params;
  const recommendedIdx = Math.min(
    RAID_GEAR_STEPS.length - 1,
    findStepIndex(params.standardGear) + Math.max(0, params.mk - 1)
  );
  // Nearest step by ratio: step i starts halfway (geometric) between step i - 1 and step i
  const ownPower = sumPositiveStats(params.ownStats);
  const powers = getStepPowers(classId, level, adminConfig);
  let commanderIdx = -1;
  powers.forEach((power, i) => {
    const from =
      i === 0 ? power * LOWEST_STEP_RATIO : Math.sqrt(powers[i - 1] * power);
    if (ownPower > 0 && ownPower >= from) commanderIdx = i;
  });
  return {
    recommendedGear: { ...RAID_GEAR_STEPS[recommendedIdx] },
    commanderGear:
      commanderIdx >= 0 ? { ...RAID_GEAR_STEPS[commanderIdx] } : null,
    gearStepDiff: commanderIdx - recommendedIdx,
  };
}
