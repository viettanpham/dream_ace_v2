import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { BaseRuntimeState, PilotAccount } from '../../types/game';
import { refreshBaseEffects } from '../baseEffects';
import {
  applyMonthlySecurityRollover,
  computeMonthlySecurityV2Step,
  computeOwnerThreatDelta,
  createEmptySecMonth,
  getHopsToNearestOpposingBase,
  getSecurityBand,
  initBaseLife,
  runLifeUpdate,
} from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from '../baseLifeConfig';
import { neighbours } from '../frontline';
import { createFreshCampaignState } from '../migration';
import {
  cloneNationConfig,
  DEFAULT_NATION_CONFIG,
  sanitizeNationConfig,
} from '../nationConfig';
import '../nationPolicies';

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

function makeFreshInitializedPilot(seed = 20261209): PilotAccount {
  const rng = makeSeededRng(seed);
  const fresh = createFreshCampaignState('BR9Tester', 'striker', rng);
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  cfg.switches.life = true;
  cfg.switches.security = true;
  return initBaseLife(fresh.pilot, cfg, rng, 'br9-init', 0);
}

describe('BR-9: SECURITY v2 monthly formula, 5 bands migration, policy & v1 fallback', () => {
  it('(a) locked example: 40 GEAR, 20 patrol, 10 pirate, 6 wins, 2 enemy neighbours, 1 hop, last 0 -> 55000 (Trung bình)', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    const pilot = makeFreshInitializedPilot(101);
    const nodes = getMapNodes();
    const target = nodes.find(
      (n) => n.baseType !== 'capital' && neighbours(n.id).length >= 2
    )!;
    expect(target).toBeDefined();

    const enemyNeighbourIds = new Set(neighbours(target.id).slice(0, 2));
    const baseStates: Record<string, BaseRuntimeState> = {};
    for (const n of nodes) {
      const st = pilot.baseStates[n.id];
      const faction = enemyNeighbourIds.has(n.id) ? 'hostile' : 'allied';
      baseStates[n.id] = {
        ...st,
        faction,
      };
    }

    const targetState = baseStates[target.id];
    baseStates[target.id] = {
      ...targetState,
      faction: 'allied',
      life: {
        ...targetState.life!,
        security: 0,
        score: 100,
        traits: [],
        buildings: [],
        effectRows: [],
        garrison: { ready: 40, damagedUntil: [] },
        support: { ready: 0, damagedUntil: [] },
        secMonth: {
          patrolSorties: 20,
          pirateSorties: 10,
          wins: 6,
          raided: 0,
          lost: 0,
          pirateUnanswered: 0,
        },
      },
    };

    const testPilot: PilotAccount = {
      ...pilot,
      baseStates,
      lastSecurityRolloverMonth: 0,
    };

    const step = computeMonthlySecurityV2Step({
      pilot: testPilot,
      sectorId: target.id,
      faction: 'allied',
      baseType: target.baseType,
      life: testPilot.baseStates[target.id].life!,
      cfg,
    });

    expect(step.hops).toBe(1);
    expect(step.adjacentEnemies).toBe(2);
    // 20000 + 40*100 + 20*500 + 10*1500 + 6*2000 - 2*3000 = 55000
    expect(step.security).toBe(55000);
    expect(step.score).toBe(45);

    const bandInfo = getSecurityBand(step.score, cfg);
    expect(bandInfo.band.key).toBe('trung_binh');
    expect(bandInfo.band.labelVi).toBe('Trung bình');
  });

  it('(b) interior base 3+ hops, 6 GEAR, no events, 12 rollovers -> >= 80000 Rất an toàn and derived score <= 20', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.life = true;
    cfg.switches.security = true;
    const pilot = makeFreshInitializedPilot(202);
    const nodes = getMapNodes();

    let targetNode = nodes.find((n) => n.baseType !== 'capital')!;
    let distantHostileId = '';
    for (const candidate of nodes) {
      if (candidate.baseType === 'capital') continue;
      for (const far of nodes) {
        if (far.id === candidate.id) continue;
        const probeStates: Record<string, BaseRuntimeState> = {};
        for (const n of nodes) {
          probeStates[n.id] = {
            ...pilot.baseStates[n.id],
            faction: n.id === far.id ? 'hostile' : 'allied',
          };
        }
        const hops = getHopsToNearestOpposingBase(
          { baseStates: probeStates },
          candidate.id,
          'allied'
        );
        if (hops >= 3) {
          targetNode = candidate;
          distantHostileId = far.id;
          break;
        }
      }
      if (distantHostileId) break;
    }
    expect(distantHostileId).not.toBe('');

    const baseStates: Record<string, BaseRuntimeState> = {};
    for (const n of nodes) {
      const st = pilot.baseStates[n.id];
      baseStates[n.id] = {
        ...st,
        faction: n.id === distantHostileId ? 'hostile' : 'allied',
        life: st.life
          ? {
              ...st.life,
              traits: [],
              buildings: [],
              effectRows: [],
              secMonth: createEmptySecMonth(),
            }
          : undefined,
      };
    }
    baseStates[targetNode.id] = {
      ...baseStates[targetNode.id],
      life: {
        ...baseStates[targetNode.id].life!,
        security: 0,
        score: 100,
        garrison: { ready: 6, damagedUntil: [] },
        support: { ready: 0, damagedUntil: [] },
        secMonth: createEmptySecMonth(),
      },
    };

    let working: PilotAccount = {
      ...pilot,
      baseStates,
      lastSecurityRolloverMonth: 0,
    };

    for (let m = 1; m <= 12; m++) {
      working = applyMonthlySecurityRollover(
        working,
        cfg,
        m * 30,
        { daysPerMonth: 30 },
        m
      ).pilot;
    }

    const finalLife = working.baseStates[targetNode.id].life!;
    expect(finalLife.security).toBeGreaterThanOrEqual(80000);
    expect(finalLife.score).toBeLessThanOrEqual(20);
    const band = getSecurityBand(finalLife.score, cfg).band;
    expect(band.key).toBe('rat_an_toan');
    expect(band.labelVi).toBe('Rất an toàn');
  });

  it('(c) migration: old 8 bands -> 5 once, clash keys mapped, Admin edits after that survive', () => {
    const legacyRaw = {
      security: {
        bands: [
          { key: 'rat_an_toan', labelVi: 'Rất an toàn', min: 0, colorHex: '#10b981', allyShips: 2, enemyShipPct: -20, enemyGear: 0 },
          { key: 'an_toan', labelVi: 'An toàn', min: 15, colorHex: '#34d399', allyShips: 1, enemyShipPct: -10, enemyGear: 0 },
          { key: 'binh_thuong', labelVi: 'Bình thường', min: 30, colorHex: '#94a3b8', allyShips: 0, enemyShipPct: 0, enemyGear: 0 },
          { key: 'nguy_co_thap', labelVi: 'Nguy cơ thấp', min: 45, colorHex: '#facc15', allyShips: 0, enemyShipPct: 10, enemyGear: 0 },
          { key: 'nguy_co_cao', labelVi: 'Nguy cơ cao', min: 60, colorHex: '#f59e0b', allyShips: 0, enemyShipPct: 20, enemyGear: 0 },
          { key: 'cang_thang_cao', labelVi: 'Căng thẳng cao', min: 72, colorHex: '#f97316', allyShips: 0, enemyShipPct: 30, enemyGear: 0 },
          { key: 'bi_de_doa', labelVi: 'Bị đe doạ', min: 84, colorHex: '#ef4444', allyShips: 0, enemyShipPct: 40, enemyGear: 0 },
          { key: 'nguy_hiem_cao', labelVi: 'Nguy hiểm cao', min: 92, colorHex: '#dc2626', allyShips: 0, enemyShipPct: 50, enemyGear: 1 },
        ],
      },
      clashes: {
        minBandKey: 'nguy_co_thap',
        raidBandKey: 'cang_thang_cao',
      },
    };

    const migrated = sanitizeBaseLifeConfig(legacyRaw);
    expect(migrated.security.bandsV2Applied).toBe(true);
    expect(migrated.security.bands.map((b) => b.key)).toEqual([
      'rat_an_toan',
      'an_toan',
      'trung_binh',
      'nguy_hiem',
      'nguy_hiem_cao',
    ]);
    expect(migrated.clashes.minBandKey).toBe('trung_binh');
    expect(migrated.clashes.raidBandKey).toBe('nguy_hiem');

    const edited = cloneBaseLifeConfig(migrated);
    edited.security.bands[2].labelVi = 'Ổn định';
    edited.security.bands[2].min = 42;
    edited.clashes.minBandKey = 'an_toan';
    edited.clashes.raidBandKey = 'nguy_hiem_cao';

    const reSanitized = sanitizeBaseLifeConfig(edited);
    expect(reSanitized.security.bandsV2Applied).toBe(true);
    expect(reSanitized.security.bands[2].labelVi).toBe('Ổn định');
    expect(reSanitized.security.bands[2].min).toBe(42);
    expect(reSanitized.clashes.minBandKey).toBe('an_toan');
    expect(reSanitized.clashes.raidBandKey).toBe('nguy_hiem_cao');
  });

  it('(d) Tăng cường tuần tra: presence x1.25 and unanswered pirate costs 2500', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.life = true;
    cfg.switches.security = true;

    const legacyNation = sanitizeNationConfig({
      policies: {
        slots: 2,
        list: [
          {
            id: 'tang_cuong_tuan_tra',
            nameVi: 'Tăng cường tuần tra',
            nameEn: 'Stepped-up Patrols',
            effects: [
              { key: 'securityDeltaPerUpdate', value: -2 },
              { key: 'garrisonUpkeepPct', value: 15 },
            ],
          },
        ],
      },
    });
    const patrolPolicy = legacyNation.policies.list.find(
      (p) => p.id === 'tang_cuong_tuan_tra'
    )!;
    expect(patrolPolicy.effects).toEqual(
      expect.arrayContaining([
        { key: 'presencePct', value: 25 },
        { key: 'pirateUnansweredPct', value: -50 },
        { key: 'garrisonUpkeepPct', value: 15 },
      ])
    );

    const pilot = makeFreshInitializedPilot(404);
    const nodes = getMapNodes();
    const target = nodes.find((n) => n.baseType !== 'capital')!;

    const baseStates: Record<string, BaseRuntimeState> = {};
    for (const n of nodes) {
      const st = pilot.baseStates[n.id];
      baseStates[n.id] = {
        ...st,
        faction: 'allied',
        life: st.life
          ? {
              ...st.life,
              traits: [],
              buildings: [],
              effectRows: [],
              garrison: { ready: 0, damagedUntil: [] },
              support: { ready: 0, damagedUntil: [] },
              security: 0,
              score: 100,
              secMonth: createEmptySecMonth(),
            }
          : undefined,
      };
    }
    baseStates[target.id].life!.secMonth = {
      ...createEmptySecMonth(),
      pirateUnanswered: 1,
    };

    const withPolicy: PilotAccount = {
      ...pilot,
      baseStates,
      lastSecurityRolloverMonth: 0,
      nationPolicies: {
        slots: {
          posture: [null, null],
          domestic: ['tang_cuong_tuan_tra', null],
          manualPosture: [false, false],
          manualDomestic: [true, false],
        },
      },
    };

    const nationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nationCfg.switches.policies = true;

    const refreshed = refreshBaseEffects(withPolicy, {
      nation: nationCfg,
      baseLife: cfg,
    });
    const rows = refreshed.baseStates[target.id].life!.effectRows ?? [];
    expect(rows.some((r) => r.key === 'presencePct' && r.value === 25)).toBe(true);
    expect(
      rows.some((r) => r.key === 'pirateUnansweredPct' && r.value === -50)
    ).toBe(true);

    const rolled = applyMonthlySecurityRollover(
      refreshed,
      cfg,
      30,
      { daysPerMonth: 30 },
      1
    ).pilot;

    // presence = 40000 * 1.25 = 50000; unanswered pirate threat = 5000 * (1 - 0.5) = 2500 -> 47500
    expect(rolled.baseStates[target.id].life!.security).toBe(47500);
  });

  it('(e) v2Enabled false reproduces legacy daily drift for one update', () => {
    const rng = makeSeededRng(505);
    const pilot = makeFreshInitializedPilot(505);
    const nodes = getMapNodes();
    const target = nodes.find(
      (n) =>
        n.baseType !== 'capital' &&
        pilot.baseStates[n.id]?.faction === 'allied'
    )!;
    expect(target).toBeDefined();

    const baseStates: Record<string, BaseRuntimeState> = {
      ...pilot.baseStates,
      [target.id]: {
        ...pilot.baseStates[target.id],
        life: {
          ...pilot.baseStates[target.id].life!,
          score: 50,
          supply: 80,
          traits: [],
          buildings: [],
          effectRows: [],
          garrison: { ready: 4, damagedUntil: [] },
          support: { ready: 0, damagedUntil: [] },
        },
      },
    };
    const testPilot: PilotAccount = { ...pilot, baseStates };

    const cfgV1 = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfgV1.switches.life = true;
    cfgV1.switches.security = true;
    cfgV1.switches.clashes = false;
    cfgV1.switches.missions = false;
    cfgV1.switches.garrison = false;
    cfgV1.switches.economy = false;
    cfgV1.switches.buildings = false;
    cfgV1.security.v2Enabled = false;

    const targetLife = testPilot.baseStates[target.id].life!;
    const expectedDelta = computeOwnerThreatDelta(
      testPilot,
      target.id,
      'allied',
      targetLife,
      0,
      cfgV1
    );
    expect(expectedDelta).not.toBe(0);

    const afterV1 = runLifeUpdate(testPilot, cfgV1, 1, rng).pilot;
    expect(afterV1.baseStates[target.id].life!.score).toBeCloseTo(
      Math.max(0, Math.min(100, 50 + expectedDelta)),
      6
    );
  });
});
