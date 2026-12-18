import { describe, expect, it } from 'vitest';
import * as C from '../combat';
import type {
  ApplyShieldCrackedSource,
  ApplyShieldThenHullOptions,
  ShieldThenHullResult,
} from '../combat';

describe('REF-C — combat.ts re-exports PART A targeting/shield & PART B init symbols', () => {
  it('re-exports all PART A targeting & shield/damage symbols', () => {
    expect(typeof C.isRangedUnit).toBe('function');
    expect(typeof C.isLongRangeAction).toBe('function');
    expect(typeof C.getValidEnemyTargets).toBe('function');
    expect(typeof C.getValidAllyTargets).toBe('function');
    expect(typeof C.getAdjacentUnits).toBe('function');
    expect(typeof C.applyShieldThenHull).toBe('function');
    expect(typeof C.applyShieldCracked).toBe('function');

    const opts: ApplyShieldThenHullOptions = { ignoreShield: false, shieldMult: 1 };
    const src: ApplyShieldCrackedSource = { actorName: 'Test' };
    const res: ShieldThenHullResult = C.applyShieldThenHull({ hp: 100, shield: 50 }, 20, opts);
    expect(res.shieldLost).toBe(20);
    expect(src.actorName).toBe('Test');
  });

  it('re-exports all PART B init & roster symbols', () => {
    expect(typeof C.ARCHETYPE_ROSTER_BY_SIZE).toBe('object');
    expect(Array.isArray(C.ARCHETYPE_ROSTER_BY_SIZE[4])).toBe(true);
    expect(typeof C.getEnemyArchetypeRoster).toBe('function');
    expect(typeof C.createInitialBattleState).toBe('function');
  });
});
