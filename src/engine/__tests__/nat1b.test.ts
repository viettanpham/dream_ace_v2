import { describe, expect, it } from 'vitest';
import { DEFAULT_MANAGER_EFFECTS } from '../../data/managerEffects';
import {
  EFFECT_KEYS,
  formatEffectRow,
  getManagerEffectRows,
  isEffectActive,
  sumEffectRows,
} from '../baseEffects';
import {
  cloneNationConfig,
  DEFAULT_NATION_CONFIG,
  sanitizeNationConfig,
} from '../nationConfig';

describe('TASK NAT-1b — Effect key registry, manager effect table & pure helpers', () => {
  it('1) returns M01 rows from getManagerEffectRows("m01-gideon", cfg), honors overrides, formats row labels, and returns [] for unknown id', () => {
    expect(EFFECT_KEYS.length).toBe(43);
    expect(DEFAULT_NATION_CONFIG.managerEffects).toEqual(DEFAULT_MANAGER_EFFECTS);

    const rows = getManagerEffectRows('m01-gideon', DEFAULT_NATION_CONFIG);
    expect(rows).toEqual([
      { key: 'siegeDamageTakenPct', value: -15 },
      { key: 'siegeShieldRegenPct', value: 10 },
    ]);

    expect(
      formatEffectRow({ key: 'incomePct', value: 10 }, 'vi')
    ).toBe('Thu nhập căn cứ +10%');
    expect(getManagerEffectRows('unknown-character', DEFAULT_NATION_CONFIG)).toEqual([]);

    const cloned = cloneNationConfig(DEFAULT_NATION_CONFIG);
    cloned.managerEffects!.M01 = [{ key: 'incomePct', value: 25 }];
    expect(getManagerEffectRows('m01-gideon', cloned)).toEqual([
      { key: 'incomePct', value: 25 },
    ]);
    // Defaults remain unmutated
    expect(DEFAULT_MANAGER_EFFECTS.M01).toEqual([
      { key: 'siegeDamageTakenPct', value: -15 },
      { key: 'siegeShieldRegenPct', value: 10 },
    ]);
  });

  it('2) enemy "e01-garrick" resolves mirrorOf -> M01 rows and sanitizer keeps valid rows & restores missing codes', () => {
    const enemyRows = getManagerEffectRows('e01-garrick', DEFAULT_NATION_CONFIG);
    expect(enemyRows).toEqual(DEFAULT_MANAGER_EFFECTS.M01);

    const sanitized = sanitizeNationConfig({
      managerEffects: {
        M01: [
          { key: 'incomePct', value: 12 },
          { key: '', value: 5 },
          { key: 'badVal', value: Number.NaN },
        ] as never,
      },
    });
    expect(sanitized.managerEffects!.M01).toEqual([
      { key: 'incomePct', value: 12 },
    ]);
    // Missing M02..M20 get default copies
    expect(sanitized.managerEffects!.M19).toEqual(DEFAULT_MANAGER_EFFECTS.M19);
    expect(getManagerEffectRows('e01-garrick', sanitized)).toEqual([
      { key: 'incomePct', value: 12 },
    ]);
  });

  it('3) sumEffectRows multiplies pirateMult (0.7 * 0.7 -> 0.49), sums regular active keys, takes max for revealHidden/intelRangePlus, and separates later keys', () => {
    expect(isEffectActive('incomePct')).toBe(true);
    expect(isEffectActive('marketTaxPct')).toBe(false);

    const summed = sumEffectRows([
      { key: 'pirateMult', value: 0.7 },
      { key: 'pirateMult', value: 0.7 },
      { key: 'incomePct', value: 10 },
      { key: 'incomePct', value: -5 },
      { key: 'intelRangePlus', value: 1 },
      { key: 'intelRangePlus', value: 2 },
      { key: 'revealHidden', value: 1 },
      { key: 'revealHidden', value: 1 },
      { key: 'marketTaxPct', value: 15 },
      { key: 'loyaltyPlus', value: -3 },
    ]);

    expect(summed.active.pirateMult).toBeCloseTo(0.49, 6);
    expect(summed.active.pirateMult).toBe(0.49);
    expect(summed.active.incomePct).toBe(5);
    expect(summed.active.intelRangePlus).toBe(2);
    expect(summed.active.revealHidden).toBe(1);
    expect(summed.later).toEqual([
      { key: 'marketTaxPct', value: 15 },
      { key: 'loyaltyPlus', value: -3 },
    ]);
  });
});
