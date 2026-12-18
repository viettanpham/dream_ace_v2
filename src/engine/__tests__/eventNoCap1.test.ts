import { describe, expect, it } from 'vitest';
import {
  createInitialBattleState,
  getValidEnemyTargets,
  resolveUnitAction,
} from '../combat';
import {
  applyEventModifiersToBattleRewards,
  getActiveModifiers,
  getBattleUnitEventModifiers,
  getEffectiveShopPriceMultiplier,
  sanitizeGameEvent,
} from '../events';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';
import type { AdminConfig, GameEvent } from '../../types/game';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeEvent(partial: Partial<GameEvent>): GameEvent {
  return {
    id: partial.id ?? 'ev_nocap',
    nameVi: partial.nameVi ?? 'No Cap',
    nameEn: partial.nameEn ?? 'No Cap',
    descriptionVi: '',
    descriptionEn: '',
    iconId: partial.iconId ?? 'EV01',
    enabled: partial.enabled ?? true,
    modifiers: partial.modifiers ?? [{ target: 'damage', percent: 300, side: 'player' }],
    scope: partial.scope ?? 'global',
    duration: partial.duration ?? { kind: 'untilOff' },
    createdBy: partial.createdBy ?? 'mods',
    priority: partial.priority ?? 50,
  };
}

describe('EVENT-NOCAP-1: uncapped global event modifiers', () => {
  it('1) +300% damage event yields damagePct 300, capped false, and 4x combat damage multiplier', () => {
    const ev = sanitizeGameEvent(
      makeEvent({
        id: 'dmg_300',
        modifiers: [{ target: 'damage', percent: 300, side: 'player' }],
      })
    )!;
    expect(ev.modifiers[0].percent).toBe(300);

    const fresh = createFreshCampaignState('Vance', 'striker', mulberry32(77));
    const admin: AdminConfig = {
      ...fresh.adminConfig,
      prestage: { enabled: false, countdownSec: 0 },
      events: [ev],
    };
    const mod = getActiveModifiers('damage', 'player', { adminConfig: admin });
    expect(mod.percent).toBe(300);
    expect(mod.multiplier).toBeCloseTo(4, 6);
    expect(mod.capped).toBe(false);

    const unitMods = getBattleUnitEventModifiers('player', { adminConfig: admin });
    expect(unitMods.damagePct).toBe(300);

    const baseBattle = createInitialBattleState(
      fresh.pilot,
      fresh.selectedSectorId,
      mulberry32(9001),
      4,
      { ...admin, events: [] },
      'assault'
    );
    const boostedBattle = createInitialBattleState(
      fresh.pilot,
      fresh.selectedSectorId,
      mulberry32(9001),
      4,
      admin,
      'assault'
    );

    const basePlayer = baseBattle.units.find((u) => u.isPlayer)!;
    const boostPlayer = boostedBattle.units.find((u) => u.isPlayer)!;
    expect(boostPlayer.eventDamagePct).toBe(300);

    const target = getValidEnemyTargets(baseBattle.units, basePlayer, 'attack')[0]!;
    const baseEnemy = baseBattle.units.find((u) => u.id === target.id)!;
    const boostEnemy = boostedBattle.units.find((u) => u.id === target.id)!;

    const baseUnits = baseBattle.units.map((u) =>
      u.id === target.id ? { ...u, hp: 9999, shield: 0 } : u
    );
    const boostedUnits = boostedBattle.units.map((u) =>
      u.id === target.id ? { ...u, hp: 9999, shield: 0 } : u
    );

    const fixedRng = () => 0.5;
    const baseHit = resolveUnitAction(
      baseUnits,
      basePlayer.id,
      'attack',
      baseEnemy.id,
      1,
      { ...admin, events: [] },
      fixedRng
    );
    const boostHit = resolveUnitAction(
      boostedUnits,
      boostPlayer.id,
      'attack',
      boostEnemy.id,
      1,
      admin,
      fixedRng
    );
    const baseAfter = baseHit.updatedUnits.find((u) => u.id === baseEnemy.id)!;
    const boostAfter = boostHit.updatedUnits.find((u) => u.id === boostEnemy.id)!;
    const baseDmg = 9999 - baseAfter.hp;
    const boostDmg = 9999 - boostAfter.hp;
    expect(boostDmg / baseDmg).toBeGreaterThan(3.95);
    expect(boostDmg / baseDmg).toBeLessThan(4.05);
  });

  it('2) two +150% EXP events stack to +300% without clamping', () => {
    const ev1 = makeEvent({
      id: 'exp_1',
      modifiers: [{ target: 'exp', percent: 150, side: 'player' }],
    });
    const ev2 = makeEvent({
      id: 'exp_2',
      modifiers: [{ target: 'exp', percent: 150, side: 'player' }],
    });
    const admin: Partial<AdminConfig> = {
      ...createDefaultAdminConfig(),
      events: [ev1, ev2],
      eventCaps: {
        exp: { minPct: -50, maxPct: 100 },
      },
    };
    const expMod = getActiveModifiers('exp', 'player', { adminConfig: admin });
    expect(expMod.rawPct).toBe(300);
    expect(expMod.percent).toBe(300);
    expect(expMod.multiplier).toBeCloseTo(4, 6);
    expect(expMod.capped).toBe(false);

    const rewards = applyEventModifiersToBattleRewards(
      { expGained: 100, creditsGained: 50, warPointsGained: 10, fullVictoryExp: 200 },
      { adminConfig: admin }
    );
    expect(rewards.expGained).toBe(400);
    expect(rewards.fullVictoryExp).toBe(800);
  });

  it('3) -95% event is not raised to -90%, while technical floors keep rewards/price >= 0', () => {
    const evMinus95 = sanitizeGameEvent(
      makeEvent({
        id: 'price_minus_95',
        modifiers: [{ target: 'shopPrice', percent: -95, side: 'player' }],
      })
    )!;
    expect(evMinus95.modifiers[0].percent).toBe(-95);

    const admin95: Partial<AdminConfig> = {
      ...createDefaultAdminConfig(),
      events: [evMinus95],
    };
    const mod95 = getActiveModifiers('shopPrice', 'player', { adminConfig: admin95 });
    expect(mod95.percent).toBe(-95);
    expect(mod95.multiplier).toBeCloseTo(0.05, 6);
    expect(mod95.capped).toBe(false);
    expect(getEffectiveShopPriceMultiplier(null, admin95)).toBeCloseTo(0.05, 6);

    const evMinus150 = sanitizeGameEvent(
      makeEvent({
        id: 'minus_150',
        modifiers: [
          { target: 'shopPrice', percent: -150, side: 'player' },
          { target: 'dropRate', percent: -150, side: 'player' },
          { target: 'exp', percent: -150, side: 'player' },
        ],
      })
    )!;
    const admin150: Partial<AdminConfig> = {
      ...createDefaultAdminConfig(),
      events: [evMinus150],
    };
    expect(getEffectiveShopPriceMultiplier(null, admin150)).toBe(0);
    const rew = applyEventModifiersToBattleRewards(
      { expGained: 100, creditsGained: 100, warPointsGained: 10, fullVictoryExp: 100 },
      { adminConfig: admin150 }
    );
    expect(rew.expGained).toBe(0);
    expect(rew.dropRateMult).toBe(0);
  });
});
