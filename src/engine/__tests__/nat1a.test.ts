import { describe, expect, it } from 'vitest';
import {
  createDefaultAdminConfig,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import {
  DEFAULT_NATION_CONFIG,
  sanitizeNationConfig,
} from '../nationConfig';

describe('TASK NAT-1a — Nation config defaults & sanitizer', () => {
  it('1) defaults have all 8 switches false, seatsByTier length 5, and wire into AdminConfig without bumping save version', () => {
    expect(CURRENT_SAVE_VERSION).toBe(16);

    const def = sanitizeNationConfig(undefined);
    expect(def).toEqual(DEFAULT_NATION_CONFIG);
    for (const [k, val] of Object.entries(def.switches)) {
      expect(val).toBe(k === 'battleFund' || k === 'wpExchange');
    }
    expect(def.managers.seatsByTier).toHaveLength(5);
    expect(def.managers.seatsByTier).toEqual([1, 1, 1, 1, 3]);
    expect(def.policies.list).toHaveLength(4);
    expect(Object.keys(def.enemy.doctrines)).toEqual([
      'l1-varnus',
      'l2-seraphine',
      'l3-morgana',
      'l4-evangeline',
    ]);

    const admin = createDefaultAdminConfig();
    expect(admin.nation).toEqual(DEFAULT_NATION_CONFIG);

    const migrated = migrateSaveData({ adminConfig: {} }, 15);
    expect(migrated.adminConfig.nation).toEqual(DEFAULT_NATION_CONFIG);
  });

  it('2) repairs enemy weights 70/40/x to sum 100 and keeps seatsByTier/namePool/counts valid', () => {
    const over = sanitizeNationConfig({
      managers: {
        seatsByTier: [-3, 2.6, 1],
        candidatesPerMonth: -5,
      },
      policies: { slots: -2 },
      enemy: {
        namePool: ['  ', ''],
        weights: { calm: 70, war: 40, fund: 99 },
      },
    });

    const w1 = over.enemy.weights;
    expect(w1.calm + w1.war + w1.fund).toBe(100);
    expect(w1).toEqual({ calm: 64, war: 36, fund: 0 });
    expect(over.managers.seatsByTier).toHaveLength(5);
    expect(over.managers.seatsByTier).toEqual([0, 3, 1, 1, 3]);
    expect(over.managers.candidatesPerMonth).toBe(0);
    expect(over.policies.slots).toBe(0);
    expect(over.enemy.namePool).toEqual(DEFAULT_NATION_CONFIG.enemy.namePool);

    const under = sanitizeNationConfig({
      enemy: { weights: { calm: 20, war: 30, fund: 10 } },
    });
    expect(
      under.enemy.weights.calm +
        under.enemy.weights.war +
        under.enemy.weights.fund
    ).toBe(100);
    expect(under.enemy.weights).toEqual({ calm: 20, war: 30, fund: 50 });
  });

  it('3) bad risk value falls back to default while unknown effect keys are kept', () => {
    const dirty = sanitizeNationConfig({
      inbox: {
        riskByAction: {
          subsidy_over_cap: 'extreme_bad',
          counter_offensive: 123,
          general_offensive: null,
        } as never,
      },
      policies: {
        slots: 2,
        list: [
          {
            id: 'custom_policy',
            nameVi: 'Chính sách thử',
            nameEn: 'Test Policy',
            effects: [{ key: 'futureUnknownStatPct', value: 18 }],
          },
        ],
      },
      enemy: {
        doctrines: {
          'l1-varnus': [{ key: 'futureDoctrineKey', value: -7 }],
        },
      },
    });

    expect(dirty.inbox.riskByAction.subsidy_over_cap).toBe('safe');
    expect(dirty.inbox.riskByAction.counter_offensive).toBe('medium');
    expect(dirty.inbox.riskByAction.general_offensive).toBe('danger');
    expect(dirty.policies.list[0].effects).toEqual([
      { key: 'futureUnknownStatPct', value: 18 },
    ]);
    expect(dirty.enemy.doctrines['l1-varnus']).toEqual([
      { key: 'futureDoctrineKey', value: -7 },
    ]);
  });
});
