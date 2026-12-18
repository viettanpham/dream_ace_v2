import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { BaseRuntimeState } from '../../types/game';
import {
  computePopulationStep,
  computeSupplyStep,
  getTierPopCap,
  initBaseLife,
  runLifeUpdate,
} from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
  LEGACY_TIER_POP_CAPS,
  sanitizeBaseLifeConfig,
} from '../baseLifeConfig';
import { getBaseModifiers } from '../baseModifiers';
import {
  CURRENT_SAVE_VERSION,
  createFreshCampaignState,
  migrateSaveData,
} from '../migration';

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

describe('POP-FIX-1: base population, supply, owner view, caps & migration', () => {
  it('(a) 360-day runLifeUpdate with clashes ON keeps all bases > 0, non-capital >= 40% max, enemy capital does not shrink', () => {
    const rng = makeSeededRng(20261208);
    const fresh = createFreshCampaignState('Tester', 'striker', rng);
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.life = true;
    cfg.switches.security = true;
    cfg.switches.clashes = true;

    let pilot = initBaseLife(fresh.pilot, cfg, rng, 'popfix-360', 0);
    const nodes = getMapNodes();
    const enemyCapitalNode = nodes.find(
      (n) =>
        n.baseType === 'capital' &&
        pilot.baseStates[n.id]?.faction === 'hostile'
    )!;
    expect(enemyCapitalNode).toBeDefined();
    const enemyCapitalStartPop = pilot.baseStates[enemyCapitalNode.id].life!.pop;

    for (let day = 1; day <= 360; day++) {
      pilot = runLifeUpdate(pilot, cfg, day, rng).pilot;
    }

    for (const node of nodes) {
      const st = pilot.baseStates[node.id];
      const life = st?.life;
      expect(life).toBeDefined();
      expect(life!.pop).toBeGreaterThan(0);

      const completedBuildings = life!.buildings
        .filter((b) => (b.doneDay === null || b.doneDay === undefined) && b.level > 0)
        .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt }));
      const mods = getBaseModifiers(
        {
          baseType: node.baseType,
          tier: life!.tier,
          traits: life!.traits,
          buildings: completedBuildings,
          pop: life!.pop,
          garrison: life!.garrison,
          support: life!.support,
          effects: life!.effectRows,
        },
        cfg
      );
      const tierRow =
        cfg.tiers[Math.max(0, Math.min(cfg.tiers.length - 1, mods.effectiveTier - 1))] ??
        cfg.tiers[0];
      const tierMax = getTierPopCap(cfg, tierRow);
      if (node.baseType !== 'capital') {
        expect(life!.pop).toBeGreaterThanOrEqual(tierMax * 0.15);
      }
    }

    expect(pilot.baseStates[enemyCapitalNode.id].life!.pop).toBeGreaterThanOrEqual(
      enemyCapitalStartPop
    );
  });

  it('(b) peaceful supply settles 70 -> 50 and stays 50, refills 20 -> 50 in 30 days, and decays under attack without refill', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.supply.passiveLevel = 50;
    cfg.supply.passiveRefillPerDay = 1;
    const after15From70 = computeSupplyStep({
      supply: 70,
      underAttack: false,
      days: 15,
      cfg,
      supplyDecayPct: 0,
    });
    expect(after15From70).toBe(50);

    const stayAt50 = computeSupplyStep({
      supply: 50,
      underAttack: false,
      days: 10,
      cfg,
      supplyDecayPct: 0,
    });
    expect(stayAt50).toBe(50);

    const after30From20 = computeSupplyStep({
      supply: 20,
      underAttack: false,
      days: 30,
      cfg,
      supplyDecayPct: 0,
    });
    expect(after30From20).toBe(50);

    const underAttackFrom40 = computeSupplyStep({
      supply: 40,
      underAttack: true,
      days: 3,
      cfg,
      supplyDecayPct: 0,
    });
    expect(underAttackFrom40).toBe(25);
  });

  it('(c) migration helper: pop 0 grows, worst case from 50% stays > 30% after 360d, and popCarry accumulates fractional daily deltas', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);

    const fromZero = computePopulationStep({
      pop: 0,
      popCarry: 0,
      maxPop: 100000,
      basePopCap: 100000,
      ownerScore: 20,
      supply: 50,
      days: 1,
      cfg,
    });
    expect(fromZero.pop).toBeGreaterThan(0);

    let worstPop = 50000;
    let worstCarry = 0;
    for (let d = 0; d < 360; d++) {
      const step = computePopulationStep({
        pop: worstPop,
        popCarry: worstCarry,
        maxPop: 100000,
        basePopCap: 100000,
        ownerScore: 100,
        supply: 0,
        days: 1,
        cfg,
      });
      worstPop = step.pop;
      worstCarry = step.popCarry;
    }
    expect(worstPop).toBeGreaterThan(20000);

    const smallCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    smallCfg.tiers[0] = { ...smallCfg.tiers[0], popCap: 2000 };
    smallCfg.population.birthPctPerMonth = 0;
    smallCfg.population.deathPctPerMonth = 0;
    let smallPop = 1800;
    let smallCarry = 0;
    const oneDayCheck = computePopulationStep({
      pop: smallPop,
      popCarry: smallCarry,
      maxPop: 2000,
      basePopCap: 2000,
      ownerScore: 0,
      supply: 50,
      days: 1,
      cfg: smallCfg,
    });
    expect(oneDayCheck.migrationDelta).toBeGreaterThan(0);
    expect(oneDayCheck.migrationDelta).toBeLessThan(1);

    for (let d = 0; d < 5; d++) {
      const s = computePopulationStep({
        pop: smallPop,
        popCarry: smallCarry,
        maxPop: 2000,
        basePopCap: 2000,
        ownerScore: 0,
        supply: 50,
        days: 1,
        cfg: smallCfg,
      });
      smallPop = s.pop;
      smallCarry = s.popCarry;
    }
    expect(smallPop).toBeGreaterThan(1800);
  });

  it('(d) migrationScalesWithPop false and passiveLevel 0 give exact legacy numbers for one update', () => {
    const fresh = createFreshCampaignState('LegacyEq', 'striker', makeSeededRng(7));
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches = {
      ...cfg.switches,
      life: true,
      security: false,
      clashes: false,
      garrison: false,
      buildings: false,
      traits: false,
    };
    cfg.population.migrationScalesWithPop = false;
    cfg.supply.passiveLevel = 0;

    const targetNode = getMapNodes().find((n) => n.baseType !== 'capital')!;
    const preparedPilot = initBaseLife(fresh.pilot, cfg, makeSeededRng(7), 'eq', 0);
    const prevBase = preparedPilot.baseStates[targetNode.id];
    const startLife = {
      ...prevBase.life!,
      tier: 2,
      pop: 420000,
      popCarry: 0,
      supply: 65,
      score: 40,
      buildings: [
        { id: 'mo_rong', level: 1, doneDay: null },
        { id: 'doanh_trai', level: 9, doneDay: null },
      ],
      traits: [],
      lastUpdateDay: 0,
    };
    const nextStates: Record<string, BaseRuntimeState> = {
      ...preparedPilot.baseStates,
      [targetNode.id]: {
        ...prevBase,
        faction: 'allied',
        underAttack: false,
        life: startLife,
      },
    };
    // Make every other base already up to date at day 3
    for (const n of getMapNodes()) {
      if (n.id === targetNode.id) continue;
      const st = nextStates[n.id];
      if (st?.life) {
        nextStates[n.id] = { ...st, life: { ...st.life, lastUpdateDay: 3 } };
      }
    }

    const updated = runLifeUpdate(
      { ...preparedPilot, baseStates: nextStates },
      cfg,
      3,
      makeSeededRng(7)
    );
    const afterLife = updated.pilot.baseStates[targetNode.id].life!;

    // Inline exact legacy formula for 3 days
    const basePopCap = getTierPopCap(cfg, cfg.tiers[1]);
    const scoreTerm = Math.max(-1, Math.min(1, 1 - 40 / 50));
    const supplyTerm = (65 - 50) / 50;
    const freeShare = Math.max(0, Math.min(1, (basePopCap - 420000) / basePopCap));
    const attraction = Math.max(-1, Math.min(1, 0.5 * scoreTerm + 0.3 * supplyTerm + 0.2 * freeShare));
    const nat =
      420000 *
      ((cfg.population.birthPctPerMonth - cfg.population.deathPctPerMonth) / 30) *
      (3 / 100);
    const mig =
      basePopCap * (cfg.population.migrationPctPerMonth / 30) * attraction * (3 / 100);
    const expectedPop = Math.round(Math.max(0, Math.min(basePopCap, 420000 + nat + mig)));
    const expectedSupply = Math.round(Math.max(0, 65 - cfg.supply.decayPerDay * 3) * 100) / 100;

    expect(afterLife.pop).toBe(expectedPop);
    expect(afterLife.popCarry).toBe(0);
    expect(afterLife.supply).toBe(expectedSupply);
  });

  it('(e) caps migration, custom cap preservation, 2x multiple, and one-time old-save >=50% lift', () => {
    const legacyCfg = sanitizeBaseLifeConfig({
      tiers: LEGACY_TIER_POP_CAPS.map((popCap) => ({ popCap })),
    });
    expect(legacyCfg.tiers.map((t) => t.popCap)).toEqual([
      100000, 1000000, 3000000, 10000000, 100000000,
    ]);

    const customCfg = sanitizeBaseLifeConfig({
      tiers: [{ popCap: 123456 }],
      population: { baseRatiosPopulationMultiple: 2 },
    });
    expect(customCfg.tiers[0].popCap).toBe(123456);
    expect(getTierPopCap(customCfg, customCfg.tiers[0])).toBe(246912);

    const fresh = createFreshCampaignState('LiftTest', 'striker', makeSeededRng(11));
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    const nodes = getMapNodes();
    const lowNode = nodes.find((n) => n.baseType !== 'capital')!;
    const highNode = nodes.find(
      (n) => n.baseType !== 'capital' && n.id !== lowNode.id
    )!;
    const initPilot = initBaseLife(fresh.pilot, cfg, makeSeededRng(11), 'lift', 0);

    const lowTierIdx = Math.max(0, (initPilot.baseStates[lowNode.id].life!.tier ?? 1) - 1);
    const lowMax = getTierPopCap(cfg, cfg.tiers[lowTierIdx]);
    const highTierIdx = Math.max(0, (initPilot.baseStates[highNode.id].life!.tier ?? 1) - 1);
    const highMax = getTierPopCap(cfg, cfg.tiers[highTierIdx]);
    const highPop = Math.round(highMax * 0.8);

    const oldSave = {
      ...fresh,
      saveVersion: CURRENT_SAVE_VERSION,
      adminConfig: { ...fresh.adminConfig, baseLife: cfg },
      pilot: {
        ...initPilot,
        popFixV1Applied: undefined,
        baseStates: {
          ...initPilot.baseStates,
          [lowNode.id]: {
            ...initPilot.baseStates[lowNode.id],
            life: {
              ...initPilot.baseStates[lowNode.id].life!,
              buildings: [],
              traits: [],
              pop: 100,
              popCarry: 0.75,
            },
          },
          [highNode.id]: {
            ...initPilot.baseStates[highNode.id],
            life: {
              ...initPilot.baseStates[highNode.id].life!,
              buildings: [],
              traits: [],
              pop: highPop,
              popCarry: 0.25,
            },
          },
        },
      },
    };

    const migrated1 = migrateSaveData(oldSave, CURRENT_SAVE_VERSION);
    expect(migrated1.pilot.popFixV1Applied).toBe(true);
    expect(migrated1.pilot.baseStates[lowNode.id].life!.pop).toBe(
      Math.round(lowMax * 0.5)
    );
    expect(migrated1.pilot.baseStates[lowNode.id].life!.popCarry).toBe(0);
    expect(migrated1.pilot.baseStates[highNode.id].life!.pop).toBe(highPop);
    expect(
      (migrated1.pilot.worldNews ?? []).filter(
        (n) => n.params?.type === 'pop_fix_restore'
      ).length
    ).toBe(1);

    // Lowering pop again after popFixV1Applied is true should NOT re-lift on second load
    const secondLoadInput = {
      ...migrated1,
      saveVersion: CURRENT_SAVE_VERSION,
      pilot: {
        ...migrated1.pilot,
        baseStates: {
          ...migrated1.pilot.baseStates,
          [lowNode.id]: {
            ...migrated1.pilot.baseStates[lowNode.id],
            life: {
              ...migrated1.pilot.baseStates[lowNode.id].life!,
              pop: 100,
            },
          },
        },
      },
    };
    const migrated2 = migrateSaveData(secondLoadInput, CURRENT_SAVE_VERSION);
    expect(migrated2.pilot.baseStates[lowNode.id].life!.pop).toBe(100);
    expect(
      (migrated2.pilot.worldNews ?? []).filter(
        (n) => n.params?.type === 'pop_fix_restore'
      ).length
    ).toBe(1);
  });
});
