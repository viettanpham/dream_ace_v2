import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { PilotAccount } from '../../types/game';
import {
  getBaseEffectBreakdown,
  refreshBaseEffects,
} from '../baseEffects';
import { advanceBaseLifeToDay, initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { getBaseModifiers } from '../baseModifiers';
import { applyRecallManager } from '../managers';
import { createFreshCampaignState, migrateSaveData } from '../migration';
import {
  cloneNationConfig,
  DEFAULT_NATION_CONFIG,
} from '../nationConfig';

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

function getAlliedSectorId(): string {
  const node = getMapNodes().find((n) => n.initialFaction === 'allied');
  if (!node) throw new Error('No initial allied sector');
  return node.id;
}

function getSecondSectorId(excludeId: string): string {
  const node = getMapNodes().find((n) => n.id !== excludeId);
  if (!node) throw new Error('No second sector');
  return node.id;
}

describe('TASK NAT-3a — Base effect sources: cached effectRows feeding getBaseModifiers', () => {
  it('1) no rows -> getBaseModifiers identical on a fixture', () => {
    const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    lifeCfg.switches.life = true;
    lifeCfg.switches.traits = true;
    lifeCfg.switches.buildings = true;

    const fixture = {
      baseType: 'colony' as const,
      tier: 2,
      traits: ['trade_hub'],
      buildings: [{ id: 'trung_tam_thuong_mai', level: 1, prebuilt: true }],
      pop: 2500,
    };

    const baseline = getBaseModifiers(fixture, lifeCfg);
    const withUndefined = getBaseModifiers(
      { ...fixture, effects: undefined },
      lifeCfg
    );
    const withEmpty = getBaseModifiers({ ...fixture, effects: [] }, lifeCfg);

    expect(withUndefined).toEqual(baseline);
    expect(withEmpty).toEqual(baseline);
    expect(baseline.extra).toEqual({});
  });

  it('2) M06 active -> incomePct +10 only at its base (+ extra, save migration & breakdown active/later)', () => {
    const fresh = createFreshCampaignState('Nat3aPilot', 'striker', mulberry32(31));
    const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    lifeCfg.switches.life = true;
    const nationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nationCfg.switches.managers = true;

    const baseA = getAlliedSectorId();
    const baseB = getSecondSectorId(baseA);

    let pilot: PilotAccount = initBaseLife(fresh.pilot, lifeCfg, mulberry32(32));
    pilot = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [baseB]: {
          ...pilot.baseStates[baseB],
          faction: 'allied',
          status: 'operational',
        },
      },
      managers: {
        byId: {
          'm06-celeste': { status: 'active', sectorId: baseA },
        },
        candidateIds: [],
        candidatesMonth: 1,
      },
    };

    const nodeA = getMapNodes().find((n) => n.id === baseA)!;
    const nodeB = getMapNodes().find((n) => n.id === baseB)!;
    const beforeA = getBaseModifiers(
      {
        baseType: nodeA.baseType,
        tier: pilot.baseStates[baseA].life!.tier,
        traits: pilot.baseStates[baseA].life!.traits,
        buildings: pilot.baseStates[baseA].life!.buildings,
        pop: pilot.baseStates[baseA].life!.pop,
        effects: pilot.baseStates[baseA].life!.effectRows,
      },
      lifeCfg
    );
    const beforeB = getBaseModifiers(
      {
        baseType: nodeB.baseType,
        tier: pilot.baseStates[baseB].life!.tier,
        traits: pilot.baseStates[baseB].life!.traits,
        buildings: pilot.baseStates[baseB].life!.buildings,
        pop: pilot.baseStates[baseB].life!.pop,
        effects: pilot.baseStates[baseB].life!.effectRows,
      },
      lifeCfg
    );

    const refreshed = refreshBaseEffects(pilot, {
      nation: nationCfg,
      baseLife: lifeCfg,
    });

    const lifeA = refreshed.baseStates[baseA].life!;
    const lifeB = refreshed.baseStates[baseB].life!;
    expect(lifeA.effectRows).toEqual([
      { key: 'incomePct', value: 10, src: 'manager:M06' },
      { key: 'baseSharePlusPct', value: 10, src: 'manager:M06' },
    ]);
    expect(lifeB.effectRows).toBeUndefined();

    const afterA = getBaseModifiers(
      {
        baseType: nodeA.baseType,
        tier: lifeA.tier,
        traits: lifeA.traits,
        buildings: lifeA.buildings,
        pop: lifeA.pop,
        effects: lifeA.effectRows,
      },
      lifeCfg
    );
    const afterB = getBaseModifiers(
      {
        baseType: nodeB.baseType,
        tier: lifeB.tier,
        traits: lifeB.traits,
        buildings: lifeB.buildings,
        pop: lifeB.pop,
        effects: lifeB.effectRows,
      },
      lifeCfg
    );

    expect(afterA.incomePct).toBeCloseTo(beforeA.incomePct + 10, 2);
    expect(afterA.extra.baseSharePlusPct).toBe(10);
    expect(afterB).toEqual(beforeB);

    // Migration preserves effectRows at CURRENT_SAVE_VERSION = 16
    const reloaded = migrateSaveData({ ...fresh, pilot: refreshed }, 16);
    expect(reloaded.pilot.baseStates[baseA].life?.effectRows).toEqual(
      lifeA.effectRows
    );

    // Breakdown marks active keys true and later keys (M14 loyaltyPlus) false
    const withM14: PilotAccount = {
      ...refreshed,
      managers: {
        ...refreshed.managers!,
        byId: {
          ...refreshed.managers!.byId,
          'm14-amara': { status: 'active', sectorId: baseB },
        },
      },
    };
    const refreshedM14 = refreshBaseEffects(withM14, {
      nation: nationCfg,
      baseLife: lifeCfg,
    });
    expect(getBaseEffectBreakdown(refreshedM14.baseStates[baseB].life)).toEqual([
      { src: 'manager:M14', key: 'loyaltyPlus', value: 10, active: false },
      { src: 'manager:M14', key: 'popGrowthPct', value: 15, active: true },
    ]);
  });

  it('3) switches.managers off -> no rows on any base', () => {
    const fresh = createFreshCampaignState('OffPilot', 'striker', mulberry32(33));
    const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    lifeCfg.switches.life = true;
    const nationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nationCfg.switches.managers = false;
    nationCfg.switches.enemyLeaders = false;
    nationCfg.switches.enemyManagers = false;
    nationCfg.switches.policies = false;

    const baseA = getAlliedSectorId();
    const initialized = initBaseLife(fresh.pilot, lifeCfg, mulberry32(34));
    const pilot: PilotAccount = {
      ...initialized,
      managers: {
        byId: {
          'm06-celeste': { status: 'active', sectorId: baseA },
        },
        candidateIds: [],
        candidatesMonth: 1,
      },
    };

    const refreshed = refreshBaseEffects(pilot, {
      nation: nationCfg,
      baseLife: lifeCfg,
    });
    expect(refreshed).toBe(pilot);
    for (const bs of Object.values(refreshed.baseStates)) {
      expect(bs.life?.effectRows).toBeUndefined();
    }

    const advanced = advanceBaseLifeToDay(
      pilot,
      lifeCfg,
      mulberry32(35),
      0,
      undefined,
      nationCfg
    );
    for (const bs of Object.values(advanced.pilot.baseStates)) {
      expect(bs.life?.effectRows).toBeUndefined();
    }
  });

  it('4) refresh removes effectRows when the manager leaves', () => {
    const fresh = createFreshCampaignState('LeavePilot', 'striker', mulberry32(36));
    const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    lifeCfg.switches.life = true;
    const nationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nationCfg.switches.managers = true;

    const baseA = getAlliedSectorId();
    const initialized = initBaseLife(fresh.pilot, lifeCfg, mulberry32(37));
    const pilotWithM06: PilotAccount = {
      ...initialized,
      managers: {
        byId: {
          'm06-celeste': { status: 'active', sectorId: baseA },
        },
        candidateIds: [],
        candidatesMonth: 1,
      },
    };

    const populated = refreshBaseEffects(pilotWithM06, {
      nation: nationCfg,
      baseLife: lifeCfg,
    });
    expect(populated.baseStates[baseA].life?.effectRows?.length).toBe(2);

    const recalled = applyRecallManager(populated, 'm06-celeste', nationCfg);
    expect(recalled.ok).toBe(true);

    const cleared = refreshBaseEffects(recalled.pilot!, {
      nation: nationCfg,
      baseLife: lifeCfg,
    });
    const lifeAfter = cleared.baseStates[baseA].life!;
    expect(lifeAfter.effectRows).toBeUndefined();
    expect('effectRows' in lifeAfter).toBe(false);
    expect(getBaseEffectBreakdown(lifeAfter)).toEqual([]);
  });
});
