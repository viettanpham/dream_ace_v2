import { BALANCE_CONFIG, sanitizeBattleRewardsConfig } from '../data/balance';
import { getSectorById } from '../data/maps';
import type { AdminConfig, BattleRewardsConfig, CombatUnit } from '../types/game';
import { sanitizeRewardSoftCapUnits } from './battleSize';

/**
 * Pure per-enemy base reward formula (before global REWARD_MULT).
 * EXP per enemy = 25 + 8 * enemyLevel (x5 for bosses)
 * Credits per enemy = 60 + 20 * enemyLevel (x5 for bosses)
 * War Points per enemy = 4 + 1 * enemyLevel (x5 for bosses)
 */
export function calculateSingleEnemyReward(
  enemyLevel: number,
  isBoss = false
): { exp: number; credits: number; warPoints: number } {
  const lv = Math.max(1, enemyLevel);
  const bossMult = isBoss ? BALANCE_CONFIG.bossRewardMultiplier : 1;
  return {
    exp:
      (BALANCE_CONFIG.enemyExpBase + BALANCE_CONFIG.enemyExpPerLevel * lv) *
      bossMult,
    credits:
      (BALANCE_CONFIG.enemyCreditsBase +
        BALANCE_CONFIG.enemyCreditsPerLevel * lv) *
      bossMult,
    warPoints:
      (BALANCE_CONFIG.warPointsPerEnemyBase +
        BALANCE_CONFIG.warPointsPerEnemyLevel * lv) *
      bossMult,
  };
}

function resolveBattleRewardsInput(
  configOrAdmin?: BattleRewardsConfig | Partial<AdminConfig> | null
): BattleRewardsConfig {
  if (
    configOrAdmin &&
    typeof configOrAdmin === 'object' &&
    ('battleRewards' in configOrAdmin ||
      'rewardMultiplier' in configOrAdmin ||
      'rewardSoftCapUnits' in configOrAdmin)
  ) {
    return sanitizeBattleRewardsConfig(
      (configOrAdmin as Partial<AdminConfig>).battleRewards
    );
  }
  return sanitizeBattleRewardsConfig(configOrAdmin as BattleRewardsConfig | null | undefined);
}

function resolveRewardSoftCapInput(
  configOrAdmin?: BattleRewardsConfig | Partial<AdminConfig> | null
): number {
  if (
    configOrAdmin &&
    typeof configOrAdmin === 'object' &&
    'rewardSoftCapUnits' in configOrAdmin
  ) {
    return sanitizeRewardSoftCapUnits(
      (configOrAdmin as Partial<AdminConfig>).rewardSoftCapUnits
    );
  }
  return sanitizeRewardSoftCapUnits(undefined);
}

/**
 * Rebalanced Battle Rewards + War Points:
 * - Victory: 100% + national support bonus for low-level Gears (enemy WP scaled, baseCaptureBonusWp unscaled)
 * - Soft cap: enemies beyond `rewardSoftCapUnits` (default 50) count at 50%
 * - Defeat: destroyed-enemy shares (EXP/Credit/WP %), capped at defeatMaxPctOfVictory% of full victory
 * - Retreat: defeat result x retreatRewardPct%
 */
export function calculateBattleRewards(
  units: CombatUnit[],
  won: boolean,
  rewardMult: number = BALANCE_CONFIG.rewardMultDefault,
  sectorId?: string,
  alreadyCaptured = true,
  battleRewardsOrAdmin?: BattleRewardsConfig | Partial<AdminConfig> | null,
  gearLevel?: number,
  retreated = false,
  extraExpPct = 0
): {
  expGained: number;
  creditsGained: number;
  warPointsGained: number;
  baseCaptureBonusWp: number;
  fullVictoryExp: number;
  fullVictoryCredits: number;
  fullVictoryWp: number;
  supportExpPct: number;
  supportCreditPct: number;
} {
  const cfg = resolveBattleRewardsInput(battleRewardsOrAdmin);
  const softCapUnits = resolveRewardSoftCapInput(battleRewardsOrAdmin);
  const enemies = units.filter((u) => u.side === 'enemy');
  let fullExpRaw = 0;
  let fullCreditsRaw = 0;
  let fullWpRaw = 0;
  let destroyedExpRaw = 0;
  let destroyedCreditsRaw = 0;
  let destroyedWpRaw = 0;
  let destroyedIndex = 0;

  for (let idx = 0; idx < enemies.length; idx++) {
    const enemy = enemies[idx];
    const r = calculateSingleEnemyReward(enemy.level, Boolean(enemy.isBoss));
    const fullWeight = idx < softCapUnits ? 1 : 0.5;
    fullExpRaw += r.exp * fullWeight;
    fullCreditsRaw += r.credits * fullWeight;
    fullWpRaw += r.warPoints * fullWeight;

    if (!enemy.alive) {
      const destroyedWeight = destroyedIndex < softCapUnits ? 1 : 0.5;
      destroyedIndex += 1;
      destroyedExpRaw += r.exp * destroyedWeight;
      destroyedCreditsRaw += r.credits * destroyedWeight;
      destroyedWpRaw += r.warPoints * destroyedWeight;
    }
  }

  const fullVictoryExp = Math.round(fullExpRaw * rewardMult);
  const fullVictoryCredits = Math.round(fullCreditsRaw * rewardMult);
  const fullVictoryWp = Math.round(fullWpRaw);

  let baseCaptureBonusWp = 0;
  if (won && sectorId && !alreadyCaptured) {
    const sector = getSectorById(sectorId);
    baseCaptureBonusWp = BALANCE_CONFIG.warPointsBaseCaptureBonus[sector.difficulty];
  }

  if (won) {
    const effectiveLevel =
      typeof gearLevel === 'number' && Number.isFinite(gearLevel)
        ? Math.max(1, Math.floor(gearLevel))
        : cfg.supportMaxLevel + 1;
    const bonusLevelSteps = Math.max(
      0,
      cfg.supportMaxLevel + 1 - effectiveLevel
    );
    const supportExpPct = bonusLevelSteps * cfg.supportExpPerLevelPct;
    const supportCreditPct = bonusLevelSteps * cfg.supportCreditWpPerLevelPct;
    const bonusExpPct =
      typeof extraExpPct === 'number' && Number.isFinite(extraExpPct)
        ? Math.max(0, extraExpPct)
        : 0;
    const expMult = 1 + (supportExpPct + bonusExpPct) / 100;
    const creditWpMult = 1 + supportCreditPct / 100;

    return {
      expGained: Math.round(
        fullVictoryExp * BALANCE_CONFIG.victoryRewardRatio * expMult
      ),
      creditsGained: Math.round(
        fullVictoryCredits * BALANCE_CONFIG.victoryRewardRatio * creditWpMult
      ),
      warPointsGained: Math.round(fullWpRaw * creditWpMult) + baseCaptureBonusWp,
      baseCaptureBonusWp,
      fullVictoryExp,
      fullVictoryCredits,
      fullVictoryWp,
      supportExpPct,
      supportCreditPct,
    };
  }

  const rawDefeatExp =
    destroyedExpRaw * rewardMult * (cfg.defeatExpPct / 100);
  const rawDefeatCredits =
    destroyedCreditsRaw * rewardMult * (cfg.defeatCreditPct / 100);
  const rawDefeatWp = destroyedWpRaw * (cfg.defeatWpPct / 100);

  const capExp = fullVictoryExp * (cfg.defeatMaxPctOfVictory / 100);
  const capCredits = fullVictoryCredits * (cfg.defeatMaxPctOfVictory / 100);
  const capWp = fullWpRaw * (cfg.defeatMaxPctOfVictory / 100);

  const defeatExp = Math.round(Math.min(rawDefeatExp, capExp));
  const defeatCredits = Math.round(Math.min(rawDefeatCredits, capCredits));
  const defeatWp = Math.round(Math.min(rawDefeatWp, capWp));

  const retreatMult = retreated ? cfg.retreatRewardPct / 100 : 1;
  const bonusDefeatExpMult =
    typeof extraExpPct === 'number' && Number.isFinite(extraExpPct) && extraExpPct > 0
      ? 1 + extraExpPct / 100
      : 1;

  return {
    expGained: Math.round(defeatExp * retreatMult * bonusDefeatExpMult),
    creditsGained: Math.round(defeatCredits * retreatMult),
    warPointsGained: Math.round(defeatWp * retreatMult),
    baseCaptureBonusWp: 0,
    fullVictoryExp,
    fullVictoryCredits,
    fullVictoryWp,
    supportExpPct: 0,
    supportCreditPct: 0,
  };
}
