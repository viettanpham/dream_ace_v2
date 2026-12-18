import type { NationPolicyEffect } from '../types/game';

export const DEFAULT_MANAGER_EFFECTS: Record<string, NationPolicyEffect[]> = {
  M01: [
    { key: 'siegeDamageTakenPct', value: -15 },
    { key: 'siegeShieldRegenPct', value: 10 },
  ],
  M02: [
    { key: 'chiVienPct', value: 15 },
    { key: 'raidWarnDaysPlus', value: 1 },
  ],
  M03: [
    { key: 'garrisonUpkeepPct', value: -20 },
    { key: 'garrisonRepairPct', value: 10 },
  ],
  M04: [
    { key: 'siegeHpMaxPct', value: 15 },
    { key: 'garrisonCapPct', value: 20 },
  ],
  M05: [
    { key: 'marketTaxPct', value: 15 },
    { key: 'supplyCostPct', value: -10 },
    { key: 'loyaltyPlus', value: -3 },
  ],
  M06: [
    { key: 'incomePct', value: 10 },
    { key: 'baseSharePlusPct', value: 10 },
  ],
  M07: [
    { key: 'industryOutputPct', value: 15 },
    { key: 'buildTimePct', value: -10 },
  ],
  M08: [
    { key: 'nmOutputPct', value: 20 },
    { key: 'mineCostPct', value: -15 },
  ],
  M09: [
    { key: 'supplyDecayPct', value: -30 },
    { key: 'supplyCapPlus', value: 10 },
  ],
  M10: [
    { key: 'transportSpeedPct', value: 30 },
    { key: 'chiVienPct', value: 5 },
  ],
  M11: [
    { key: 'repairFeePct', value: -20 },
    { key: 'garrisonRepairPct', value: 20 },
    { key: 'buildCostPct', value: -5 },
  ],
  M12: [
    { key: 'storageCapPct', value: 25 },
    { key: 'shareSpeedPct', value: 25 },
  ],
  M13: [
    { key: 'deathPct', value: -30 },
    { key: 'happinessPlus', value: 5 },
  ],
  M14: [
    { key: 'loyaltyPlus', value: 10 },
    { key: 'popGrowthPct', value: 15 },
  ],
  M15: [
    { key: 'happinessPlus', value: 10 },
    { key: 'loyaltyPlus', value: 5 },
    { key: 'maxTaxStepMinus', value: 1 },
  ],
  M16: [
    { key: 'loyaltyPlus', value: 15 },
    { key: 'refugeeIntakePct', value: 20 },
  ],
  M17: [
    { key: 'intelRangePlus', value: 1 },
    { key: 'revealHidden', value: 1 },
  ],
  M18: [
    { key: 'pairTensionPct', value: -20 },
    { key: 'raidChancePct', value: -5 },
  ],
  M19: [
    { key: 'securityCalmPct', value: 20 },
    { key: 'pirateMult', value: 0.7 },
  ],
  M20: [
    { key: 'securityOffset', value: -10 },
    { key: 'recruitCostPct', value: -15 },
  ],
};

export function cloneManagerEffectsTable(
  table: Record<string, NationPolicyEffect[]> = DEFAULT_MANAGER_EFFECTS
): Record<string, NationPolicyEffect[]> {
  const out: Record<string, NationPolicyEffect[]> = {};
  for (const [code, rows] of Object.entries(table)) {
    out[code] = rows.map((r) => ({ key: r.key, value: r.value }));
  }
  return out;
}
