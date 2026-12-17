import { beforeEach, describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { BaseLifeConfig, BaseRuntimeState } from '../../types/game';
import {
  advanceBaseLifeToDay,
  applySecurityJump,
  getSecurityBand,
  initBaseLife,
  runLifeUpdate,
} from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { neighbours } from '../frontline';
import {
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import { useGameStore } from '../../store/useGameStore';
import { withoutCapitalScaleConfig } from './testCapitalScaleHelper';

function makeLifeCfg(
  overrides?: Partial<BaseLifeConfig['switches']>
): BaseLifeConfig {
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  if (overrides) {
    cfg.switches = { ...cfg.switches, ...overrides };
  }
  return cfg;
}

describe('LIFE-2: base life daily simulation, security bands, news & world tick wiring', () => {
  beforeEach(() => {
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Tester', 'striker');
  });

  it('1. all switches off -> tickWorldClock leaves base life, news, nationFund and lastSimDay unchanged', () => {
    expect(CURRENT_SAVE_VERSION).toBe(16);
    const store = useGameStore.getState();
    const t0 = 1_700_000_000_000;
    const allOffCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    allOffCfg.switches = {
      life: false,
      security: false,
      clashes: false,
      garrison: false,
      chiVien: false,
      economy: false,
      buildings: false,
      missions: false,
      traits: false,
    };
    useGameStore.setState((s) => ({
      pilot: {
        ...s.pilot,
        nationFund: undefined,
        worldClock: {
          ...s.pilot.worldClock,
          worldDay: 0,
          speedMode: 'normal' as const,
          paused: false,
          lastTickAt: t0,
          lastSimDay: null,
        },
      },
      adminConfig: {
        ...s.adminConfig,
        baseLife: allOffCfg,
      },
    }));

    const beforeBaseStates = JSON.stringify(
      useGameStore.getState().pilot.baseStates
    );

    // Default monthSeconds=300, daysPerMonth=30 -> 1 day = 10_000ms -> 5 days = 50_000ms
    store.tickWorldClock(t0 + 50_000);
    const after = useGameStore.getState().pilot;

    expect(after.worldClock.worldDay).toBeGreaterThanOrEqual(5);
    expect(after.worldClock.lastSimDay).toBeNull();
    expect(after.worldNews).toBeUndefined();
    expect(after.nationFund).toBeUndefined();
    expect(JSON.stringify(after.baseStates)).toBe(beforeBaseStates);
    for (const bs of Object.values(after.baseStates)) {
      expect(bs.life).toBeUndefined();
    }
  });

  it('2. initBaseLife sets tier/garrison/pop from BaseType, stable traits for same seed, and migration preserves fields', () => {
    const cfg = withoutCapitalScaleConfig(
      makeLifeCfg({ life: true, security: true, traits: true })
    );
    const pilot = useGameStore.getState().pilot;

    const initA = initBaseLife(pilot, cfg, undefined, 'seed-alpha-42');
    const initB = initBaseLife(pilot, cfg, undefined, 'seed-alpha-42');
    const nodes = getMapNodes();

    expect(nodes.length).toBeGreaterThan(0);
    for (const node of nodes) {
      const lifeA = initA.baseStates[node.id]?.life;
      const lifeB = initB.baseStates[node.id]?.life;
      expect(lifeA).toBeDefined();
      expect(lifeB).toBeDefined();
      const expectedTier = cfg.startTierByType[node.baseType];
      const tierRow = cfg.tiers[expectedTier - 1];
      expect(lifeA!.tier).toBe(expectedTier);
      expect(lifeA!.garrison.ready).toBe(tierRow.garrisonStart);
      expect(lifeA!.pop).toBe(
        Math.round(tierRow.popCap * (cfg.population.startPopPct / 100))
      );
      expect(lifeA!.supply).toBe(cfg.supply.start);
      expect(lifeA!.traits).toEqual(lifeB!.traits);
      if (node.baseType === 'capital') {
        const expectedScore =
          initA.baseStates[node.id].faction === 'allied'
            ? cfg.security.ourCapitalScore
            : 100;
        expect(lifeA!.score).toBe(expectedScore);
      }
    }

    // Migration preserves optional life, nationFund, and worldNews without bumping save version
    const state = useGameStore.getState();
    const rawSave = {
      saveVersion: CURRENT_SAVE_VERSION,
      adminConfig: state.adminConfig,
      pilot: {
        ...initA,
        nationFund: 12500,
        worldNews: [
          {
            day: 3,
            kind: 'supply_low' as const,
            sectorId: nodes[0].id,
            params: { supply: 20 },
          },
        ],
      },
    };
    const migrated = migrateSaveData(rawSave, CURRENT_SAVE_VERSION);
    expect(migrated).not.toBeNull();
    expect(migrated.pilot.nationFund).toBe(12500);
    expect(migrated.pilot.worldNews?.length).toBe(1);
    expect(migrated.pilot.baseStates[nodes[0].id]?.life?.tier).toBe(
      initA.baseStates[nodes[0].id]?.life?.tier
    );
  });

  it('3. population grows in a safe supplied base and drops in a nguy_hiem_cao base (plus supply decay & garrison repair)', () => {
    const cfg = makeLifeCfg({ life: true, security: false, garrison: false });
    cfg.newsSize = 5;
    const basePilot = initBaseLife(
      useGameStore.getState().pilot,
      cfg,
      undefined,
      'seed-pop'
    );
    const nodes = getMapNodes().filter((n) => n.baseType !== 'capital');
    const safeNode = nodes[0];
    const dangerNode = nodes[1];
    expect(safeNode).toBeDefined();
    expect(dangerNode).toBeDefined();

    const safeStartPop = 500000;
    const dangerStartPop = 900000;

    const prepared = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [safeNode.id]: {
          ...basePilot.baseStates[safeNode.id],
          faction: 'allied' as const,
          underAttack: false,
          life: {
            ...basePilot.baseStates[safeNode.id].life!,
            tier: 2,
            buildings: [
              { id: 'mo_rong', level: 1, doneDay: null },
              { id: 'doanh_trai', level: 9, doneDay: null },
            ],
            pop: safeStartPop,
            supply: 90,
            score: 8, // rat_an_toan
            garrison: { ready: 2, damagedUntil: [5, 12] },
            lastUpdateDay: 0,
          },
        },
        [dangerNode.id]: {
          ...basePilot.baseStates[dangerNode.id],
          faction: 'allied' as const,
          underAttack: true,
          life: {
            ...basePilot.baseStates[dangerNode.id].life!,
            tier: 2,
            pop: dangerStartPop,
            supply: 32,
            score: 95, // nguy_hiem_cao
            garrison: { ready: 1, damagedUntil: [] },
            lastUpdateDay: 0,
          },
        },
      },
    };

    const res = runLifeUpdate(prepared, cfg, 5, () => 0.5);
    const safeAfter = res.pilot.baseStates[safeNode.id].life!;
    const dangerAfter = res.pilot.baseStates[dangerNode.id].life!;

    expect(getSecurityBand(95, cfg).band.key).toBe('nguy_hiem_cao');
    expect(safeAfter.pop).toBeGreaterThan(safeStartPop);
    expect(dangerAfter.pop).toBeLessThan(dangerStartPop);

    // Supply decays faster while underAttack and emits supply_low news crossing below 30
    expect(dangerAfter.supply).toBeLessThan(cfg.security.supplyBadBelow);
    expect(
      res.news.some(
        (n) => n.kind === 'supply_low' && n.sectorId === dangerNode.id
      )
    ).toBe(true);
    expect((res.pilot.worldNews ?? []).length).toBeLessThanOrEqual(cfg.newsSize);

    // Garrison damagedUntil <= 5 repaired back to ready; 12 remains damaged
    expect(safeAfter.garrison.ready).toBe(3);
    expect(safeAfter.garrison.damagedUntil).toEqual([12]);
  });

  it('4. security score & bands: allied base with 2 hostile neighbours & 0 garrison rises; garrison 6 lowers it', () => {
    const cfg = makeLifeCfg({ life: true, security: true });
    cfg.security.v2Enabled = false;
    const basePilot = initBaseLife(
      useGameStore.getState().pilot,
      cfg,
      undefined,
      'seed-sec'
    );
    const nodes = getMapNodes();
    // Pick a non-capital node with at least 2 neighbours
    const targetNode = nodes.find(
      (n) => n.baseType !== 'capital' && neighbours(n.id).length >= 2
    )!;
    expect(targetNode).toBeDefined();
    const adjIds = neighbours(targetNode.id);

    const buildScenario = (
      hostileCount: number,
      garrisonReady: number,
      supply: number
    ) => {
      const nextStates: Record<string, BaseRuntimeState> = {
        ...basePilot.baseStates,
      };
      // Set all neighbours to allied first, then flip `hostileCount` of them to hostile
      for (let i = 0; i < adjIds.length; i++) {
        const nid = adjIds[i];
        nextStates[nid] = {
          ...nextStates[nid],
          faction: i < hostileCount ? 'hostile' : 'allied',
        };
      }
      nextStates[targetNode.id] = {
        ...nextStates[targetNode.id],
        faction: 'allied',
        life: {
          ...nextStates[targetNode.id].life!,
          score: 35,
          supply,
          garrison: { ready: garrisonReady, damagedUntil: [] },
          lastUpdateDay: 0,
        },
      };
      return { ...basePilot, baseStates: nextStates };
    };

    // 2 hostile neighbours, 0 garrison -> score rises
    const noGarrisonPilot = buildScenario(2, 0, 50);
    const noGarrisonRes = runLifeUpdate(noGarrisonPilot, cfg, 1, () => 0.5);
    const scoreNoGarrison =
      noGarrisonRes.pilot.baseStates[targetNode.id].life!.score;
    expect(scoreNoGarrison).toBeGreaterThan(35);

    // Same 2 hostile neighbours with garrison 6 -> lower score than 0 garrison
    const withGarrison2Hostile = buildScenario(2, 6, 50);
    const withGarrison2Res = runLifeUpdate(
      withGarrison2Hostile,
      cfg,
      1,
      () => 0.5
    );
    const scoreWithGarrison2 =
      withGarrison2Res.pilot.baseStates[targetNode.id].life!.score;
    expect(scoreWithGarrison2).toBeLessThan(scoreNoGarrison);

    // Garrison 6 on an allied base with 1 normal neighbour + good supply strictly lowers score
    const calmPilot = buildScenario(0, 6, 80);
    const calmRes = runLifeUpdate(calmPilot, cfg, 1, () => 0.5);
    const calmScore = calmRes.pilot.baseStates[targetNode.id].life!.score;
    expect(calmScore).toBeLessThan(35);

    // Band lookup & jump API
    const bandInfo = getSecurityBand(scoreNoGarrison, cfg);
    expect(bandInfo.index).toBeGreaterThanOrEqual(0);
    const jumped = applySecurityJump(
      noGarrisonRes.pilot,
      targetNode.id,
      'lostBattle',
      cfg
    );
    expect(jumped.baseStates[targetNode.id].life!.score).toBe(
      Math.min(100, scoreNoGarrison + cfg.security.jumps.lostBattle)
    );
  });

  it('5. catch-up is capped at maxCatchUpDays and lastSimDay prevents double runs', () => {
    const cfg = makeLifeCfg({ life: true, security: false });
    cfg.maxCatchUpDays = 10;
    cfg.updateEveryDays = 1;

    const basePilot = initBaseLife(
      useGameStore.getState().pilot,
      cfg,
      undefined,
      'seed-catchup',
      0
    );

    const jumpedPilot = {
      ...basePilot,
      worldClock: {
        ...basePilot.worldClock,
        worldDay: 50,
        lastSimDay: 0,
      },
    };

    const first = advanceBaseLifeToDay(jumpedPilot, cfg, () => 0.5);
    expect(first.blocksRun).toBe(10);
    expect(first.pilot.worldClock.lastSimDay).toBe(50);

    // Second run at the same day must be a no-op (no double simulation)
    const second = advanceBaseLifeToDay(first.pilot, cfg, () => 0.5);
    expect(second.blocksRun).toBe(0);
    expect(second.pilot.baseStates).toEqual(first.pilot.baseStates);

    // Store tickWorldClock wiring: respects lastSimDay & does not double-run on immediate re-tick
    const t0 = 1_700_000_000_000;
    useGameStore.setState((s) => ({
      pilot: {
        ...s.pilot,
        worldClock: {
          ...s.pilot.worldClock,
          worldDay: 0,
          speedMode: 'normal' as const,
          paused: false,
          lastTickAt: t0,
          lastSimDay: 0,
        },
      },
      adminConfig: {
        ...s.adminConfig,
        baseLife: cfg,
      },
    }));

    // 1 day = 10_000ms at monthSeconds=300, daysPerMonth=30 -> 25 days = 250_000ms (capped at maxCatchUpDays=10)
    useGameStore.getState().tickWorldClock(t0 + 250_000);
    const afterTick1 = useGameStore.getState().pilot;
    expect(afterTick1.worldClock.lastSimDay).toBe(25);
    const snapshotAfterTick1 = JSON.stringify(afterTick1.baseStates);

    // Re-tick at same timestamp -> no double run
    useGameStore.getState().tickWorldClock(t0 + 250_000);
    expect(JSON.stringify(useGameStore.getState().pilot.baseStates)).toBe(
      snapshotAfterTick1
    );
  });
});
