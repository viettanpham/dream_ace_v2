import { beforeEach, describe, expect, it } from 'vitest';
import { getMapLanes, getMapNodes } from '../../data/maps';
import type { BaseLifeConfig, BaseRuntimeState } from '../../types/game';
import {
  computeClashChancePct,
  computeRaidCap,
  getFrontierPairs,
  resolveClashesForDay,
} from '../baseClashes';
import { initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { getBaseSiege, sanitizeBaseSiegeConfig } from '../baseSiege';
import { advanceCampaignMonth } from '../mapWorld';
import { CURRENT_SAVE_VERSION, migrateSaveData } from '../migration';
import { useGameStore } from '../../store/useGameStore';

function makeCfg(
  overrides?: Partial<BaseLifeConfig['switches']>
): BaseLifeConfig {
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  if (overrides) {
    cfg.switches = { ...cfg.switches, ...overrides };
  }
  return cfg;
}

function makeSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('LIFE-3: living front clashes, auto-skirmishes, timed raids & monthly raid gating', () => {
  beforeEach(() => {
    useGameStore.getState().startCampaign('Commander', 'striker');
  });

  it('1. tension below minBandKey threshold -> zero clash chance and no clashes', () => {
    const cfg = makeCfg({ life: true, security: true, clashes: true });
    const basePilot = initBaseLife(
      useGameStore.getState().pilot,
      cfg,
      undefined,
      'life3-seed-1',
      0
    );

    // Lower every base score to 20 so every frontier pair tension = 20 (< min 40 for nguy_co_thap)
    const calmBaseStates: Record<string, BaseRuntimeState> = {};
    for (const [id, bs] of Object.entries(basePilot.baseStates)) {
      calmBaseStates[id] = {
        ...bs,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
        life: bs.life ? { ...bs.life, score: 20 } : undefined,
      };
    }

    const calmPilot = { ...basePilot, baseStates: calmBaseStates };
    const pairs = getFrontierPairs(calmPilot);
    expect(pairs.length).toBeGreaterThan(0);
    expect(computeClashChancePct(20, cfg)).toBe(0);

    // Even with rng always returning 0 (maximum trigger rate), zero clashes occur
    const res = resolveClashesForDay(calmPilot, cfg, 5, () => 0);
    expect(res.clashesRolled).toBe(0);
    expect(res.skirmishesResolved).toBe(0);
    expect(res.raidsTriggered).toBe(0);
    expect(res.news.length).toBe(0);
    expect(res.raidNotices.length).toBe(0);
  });

  it('2. seeded update with many frontier pairs never exceeds skirmishesPerUpdate and raidCap (and emits <= 1 toast)', () => {
    const cfg = makeCfg({ life: true, security: true, clashes: true });
    cfg.clashes.clashChanceAtMaxPct = 100;
    cfg.clashes.skirmishesPerUpdate = 3;
    cfg.clashes.raidRatioPct = 25;
    cfg.clashes.raidMin = 1;
    cfg.clashes.raidMax = 2;

    const basePilot = initBaseLife(
      useGameStore.getState().pilot,
      cfg,
      undefined,
      'life3-seed-2',
      0
    );

    // Alternate allied/hostile along nodes so multiple frontier pairs exist, all at tension 95
    const nodes = getMapNodes();
    const lanes = getMapLanes();
    const nextStates: Record<string, BaseRuntimeState> = {
      ...basePilot.baseStates,
    };
    nodes.forEach((n, idx) => {
      const cur = nextStates[n.id];
      nextStates[n.id] = {
        ...cur,
        faction: idx % 2 === 0 ? 'allied' : 'hostile',
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
        life: cur.life
          ? {
              ...cur.life,
              score: 95,
              garrison: { ready: 4, damagedUntil: [] },
            }
          : undefined,
      };
    });

    const hotPilot = { ...basePilot, baseStates: nextStates };
    const pairs = getFrontierPairs(hotPilot);
    expect(lanes.length).toBeGreaterThan(0);
    expect(pairs.length).toBeGreaterThan(0);
    const expectedRaidCap = computeRaidCap(pairs.length, cfg);

    const res = resolveClashesForDay(hotPilot, cfg, 10, makeSeededRng(12345));
    expect(res.clashesRolled).toBeLessThanOrEqual(
      cfg.clashes.skirmishesPerUpdate
    );
    expect(res.raidsTriggered).toBeLessThanOrEqual(expectedRaidCap);
    expect(res.raidNotices.length).toBeLessThanOrEqual(1);
    if (res.raidsTriggered > 0) {
      expect(res.raidNotices.length).toBe(1);
      expect(res.raidNotices[0].musterDaysLeft).toBe(cfg.clashes.musterDays);
    }
  });

  it('3. skirmish auto-resolves without combat engine: loser loses 1 garrison, takes siege shield damage & security jumps', () => {
    const cfg = makeCfg({ life: true, security: true, clashes: true });
    cfg.clashes.clashChanceAtMaxPct = 100;
    cfg.clashes.skirmishesPerUpdate = 1;
    // Set raidBandKey high enough (nguy_hiem_cao = 90) while tension = 65 -> guaranteed skirmish, not raid
    cfg.clashes.raidBandKey = 'nguy_hiem_cao';
    cfg.clashes.skirmishSiegeShieldDmg = 100;
    cfg.clashes.skirmishSiegeHpDmg = 0;

    const basePilot = initBaseLife(
      useGameStore.getState().pilot,
      cfg,
      undefined,
      'life3-seed-3',
      0
    );
    const pairs = getFrontierPairs(basePilot);
    expect(pairs.length).toBeGreaterThan(0);
    const targetPair = pairs[0];

    const nextStates: Record<string, BaseRuntimeState> = {};
    for (const [id, bs] of Object.entries(basePilot.baseStates)) {
      const isPairEnd =
        id === targetPair.alliedId || id === targetPair.hostileId;
      nextStates[id] = {
        ...bs,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
        life: bs.life
          ? {
              ...bs.life,
              score: isPairEnd ? 65 : 10,
              garrison: { ready: 4, damagedUntil: [] },
            }
          : undefined,
      };
    }

    const prepared = { ...basePilot, baseStates: nextStates };
    const siegeCfg = sanitizeBaseSiegeConfig(
      useGameStore.getState().adminConfig.baseSiege
    );
    const alliedNode = getMapNodes().find((n) => n.id === targetPair.alliedId)!;
    const hostileNode = getMapNodes().find(
      (n) => n.id === targetPair.hostileId
    )!;
    const beforeAllyShield = getBaseSiege(
      prepared.baseStates[targetPair.alliedId],
      alliedNode.baseType,
      siegeCfg
    ).shield;
    const beforeHostileShield = getBaseSiege(
      prepared.baseStates[targetPair.hostileId],
      hostileNode.baseType,
      siegeCfg
    ).shield;

    // rng = 0.01 -> triggers clash (0.01*100 < chance) and ally wins (0.01 < pAllyWin)
    const res = resolveClashesForDay(prepared, cfg, 7, () => 0.01, siegeCfg);
    expect(res.skirmishesResolved).toBe(1);
    expect(res.raidsTriggered).toBe(0);

    const allyAfter = res.pilot.baseStates[targetPair.alliedId];
    const hostileAfter = res.pilot.baseStates[targetPair.hostileId];
    // Hostile lost: -1 garrison ready, -100 siege shield, news emitted
    expect(allyAfter.life!.garrison.ready).toBe(4);
    expect(hostileAfter.life!.garrison.ready).toBe(3);
    expect(
      getBaseSiege(hostileAfter, hostileNode.baseType, siegeCfg).shield
    ).toBe(Math.max(0, beforeHostileShield - 100));
    expect(getBaseSiege(allyAfter, alliedNode.baseType, siegeCfg).shield).toBe(
      beforeAllyShield
    );
    expect(res.news.some((n) => n.kind === 'skirmish')).toBe(true);
  });

  it('4. raid expiry auto-resolves at raidDeadlineDay <= day, applies raid penalties & clears underAttack (and migration keeps raidDeadlineDay)', () => {
    const cfg = makeCfg({ life: true, security: true, clashes: true });
    cfg.clashes.skirmishesPerUpdate = 0; // isolate raid expiry only

    const basePilot = initBaseLife(
      useGameStore.getState().pilot,
      cfg,
      undefined,
      'life3-seed-4',
      0
    );
    const pair = getFrontierPairs(basePilot).find((p) => {
      const n = getMapNodes().find((x) => x.id === p.alliedId);
      return n && n.baseType !== 'capital';
    })!;
    expect(pair).toBeDefined();
    const alliedNode = getMapNodes().find((n) => n.id === pair.alliedId)!;
    const siegeCfg = sanitizeBaseSiegeConfig(
      useGameStore.getState().adminConfig.baseSiege
    );
    const beforeSiege = getBaseSiege(
      basePilot.baseStates[pair.alliedId],
      alliedNode.baseType,
      siegeCfg
    );

    const raidedPilot = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [pair.alliedId]: {
          ...basePilot.baseStates[pair.alliedId],
          underAttack: true,
          attackCountdownMonths: 0,
          attackFromSectorId: pair.hostileId,
          raidDeadlineDay: 12,
          life: {
            ...basePilot.baseStates[pair.alliedId].life!,
            pop: 2000,
            score: 50,
            garrison: { ready: 3, damagedUntil: [] },
          },
        },
      },
    };

    // Verify migration preserves optional raidDeadlineDay without bumping CURRENT_SAVE_VERSION
    const state = useGameStore.getState();
    const migrated = migrateSaveData(
      { adminConfig: state.adminConfig, pilot: raidedPilot },
      CURRENT_SAVE_VERSION
    );
    expect(migrated.pilot.baseStates[pair.alliedId].raidDeadlineDay).toBe(12);

    // Force auto-resolve LOSS (rng = 0.999 >= pAllyWin) at day 12
    const loseRes = resolveClashesForDay(
      raidedPilot,
      cfg,
      12,
      () => 0.999,
      siegeCfg
    );
    expect(loseRes.raidsExpired).toBe(1);
    const afterLose = loseRes.pilot.baseStates[pair.alliedId];
    expect(afterLose.underAttack).toBe(false);
    expect(afterLose.raidDeadlineDay).toBeUndefined();
    expect(afterLose.life!.garrison.ready).toBe(2);
    expect(afterLose.life!.pop).toBe(
      Math.round(2000 * (1 - cfg.population.raidLossPct / 100))
    );
    expect(afterLose.life!.score).toBe(
      Math.min(100, 50 + cfg.security.jumps.unansweredRaid)
    );
    expect(afterLose.siegeShield).toBe(
      Math.max(0, beforeSiege.shield - siegeCfg.raid.shieldDamage)
    );
    expect(
      loseRes.news.some(
        (n) => n.kind === 'raid' && n.params?.outcome === 'auto_lose'
      )
    ).toBe(true);

    // Force auto-resolve WIN (rng = 0.001 < pAllyWin) at day 12
    const winRes = resolveClashesForDay(
      raidedPilot,
      cfg,
      12,
      () => 0.001,
      siegeCfg
    );
    const afterWin = winRes.pilot.baseStates[pair.alliedId];
    expect(afterWin.underAttack).toBe(false);
    expect(afterWin.raidDeadlineDay).toBeUndefined();
    expect(afterWin.life!.score).toBe(
      Math.max(0, 50 + cfg.security.jumps.wonDefend)
    );
  });

  it('5. switches.clashes OFF keeps monthly raid unchanged; ON suppresses monthly raid scheduling and raidDeadlineDay countdown', () => {
    const pilot = useGameStore.getState().pilot;
    const clearedStates: Record<string, BaseRuntimeState> = {};
    for (const [id, bs] of Object.entries(pilot.baseStates)) {
      clearedStates[id] = {
        ...bs,
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      };
    }
    const cleanPilot = { ...pilot, baseStates: clearedStates };

    // OFF (default): advanceCampaignMonth schedules a monthly raid just like before
    const offCfg = makeCfg({ life: false, clashes: false });
    const monthOff = advanceCampaignMonth(
      cleanPilot,
      10,
      undefined,
      undefined,
      () => 0.5,
      offCfg
    );
    const raidsWhenOff = Object.values(monthOff.pilot.baseStates).filter(
      (b) => b.faction === 'allied' && b.underAttack
    );
    expect(raidsWhenOff.length).toBe(1);
    expect(raidsWhenOff[0].attackCountdownMonths).toBe(2);

    // ON: advanceCampaignMonth must NOT schedule a monthly raid
    const onCfg = makeCfg({ life: true, clashes: true });
    const monthOn = advanceCampaignMonth(
      cleanPilot,
      10,
      undefined,
      undefined,
      () => 0.5,
      onCfg
    );
    const raidsWhenOn = Object.values(monthOn.pilot.baseStates).filter(
      (b) => b.faction === 'allied' && b.underAttack
    );
    expect(raidsWhenOn.length).toBe(0);

    // ON with an existing raid that has raidDeadlineDay: advanceCampaignMonth must NOT tick attackCountdownMonths
    const pair = getFrontierPairs(cleanPilot)[0];
    const withTimedRaid = {
      ...cleanPilot,
      baseStates: {
        ...cleanPilot.baseStates,
        [pair.alliedId]: {
          ...cleanPilot.baseStates[pair.alliedId],
          underAttack: true,
          attackCountdownMonths: 2,
          attackFromSectorId: pair.hostileId,
          raidDeadlineDay: 45,
        },
      },
    };
    const monthWithTimed = advanceCampaignMonth(
      withTimedRaid,
      10,
      undefined,
      undefined,
      () => 0.5,
      onCfg
    );
    expect(monthWithTimed.pilot.baseStates[pair.alliedId].underAttack).toBe(
      true
    );
    expect(
      monthWithTimed.pilot.baseStates[pair.alliedId].attackCountdownMonths
    ).toBe(2);
    expect(
      monthWithTimed.pilot.baseStates[pair.alliedId].raidDeadlineDay
    ).toBe(45);
  });
});
