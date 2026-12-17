import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { BaseLifeState, CombatUnit, PilotAccount } from '../../types/game';
import { canBuild } from '../baseBuildingsEngine';
import {
  buyBaseSupply,
  computeBaseMonthlyUpkeep,
  computeMonthlyIncomeSplit,
  getBaseGarrisonCap,
  recruitBaseGarrison,
} from '../baseEconomy';
import { initBaseLife, runLifeUpdate } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import {
  applySiegeDamage,
  cloneBaseSiegeConfig,
  computeIdleSiegeShieldRegenGain,
  DEFAULT_BASE_SIEGE_CONFIG,
  getBaseSiege,
  getBaseSiegeDamageTakenPct,
  getBaseSiegeMax,
} from '../baseSiege';
import { applyPostBattleGarrisonConsequences } from '../chiVien';
import { advanceCampaignMonth } from '../mapWorld';
import { createFreshCampaignState } from '../migration';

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

function getAlliedSector() {
  const node = getMapNodes().find((n) => n.initialFaction === 'allied');
  if (!node) throw new Error('No allied sector');
  return node;
}

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 1,
    pop: 1000,
    supply: 80,
    score: 25,
    traits: [],
    fund: 50000,
    garrison: { ready: 2, damagedUntil: [] },
    support: { ready: 1, damagedUntil: [] },
    buildings: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

describe('TASK NAT-3b — Wire base-side effect keys (siege, garrison, supply, buildings, pop, split)', () => {
  it('1) siegeDamageTakenPct -15 lowers damage, siegeHpMaxPct raises max HP, and siegeShieldRegenPct raises idle shield regen', () => {
    const fresh = createFreshCampaignState('SiegePilot', 'striker', mulberry32(41));
    const siegeCfg = cloneBaseSiegeConfig(DEFAULT_BASE_SIEGE_CONFIG);
    siegeCfg.regen.idleMonths = 1;
    siegeCfg.regen.shieldPct = 25;
    siegeCfg.raid.enabled = false;
    const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    lifeCfg.switches.life = true;

    const allied = getAlliedSector();
    const baseNoRows = {
      ...fresh.pilot.baseStates[allied.id],
      faction: 'allied' as const,
      status: 'operational' as const,
      siegeShield: 400,
      siegeHp: 600,
      siegeMaxSnapshot: undefined,
      lastAttackedMonth: 0,
      life: makeLife(),
    };
    // Zero-row identity fixture for baseSiege
    expect(getBaseSiegeMax(allied.baseType, siegeCfg)).toEqual(
      getBaseSiegeMax(allied.baseType, siegeCfg, 0)
    );
    expect(applySiegeDamage({ shield: 400, hp: 600 }, 200, 100)).toEqual(
      applySiegeDamage({ shield: 400, hp: 600 }, 200, 100, 0)
    );

    // siegeDamageTakenPct -15 -> 200 shield dmg becomes 170; 100 hp dmg becomes 85
    const baseWithM01 = {
      ...baseNoRows,
      life: makeLife({
        effectRows: [
          { key: 'siegeDamageTakenPct', value: -15, src: 'manager:M01' },
          { key: 'siegeShieldRegenPct', value: 10, src: 'manager:M01' },
          { key: 'siegeHpMaxPct', value: 15, src: 'manager:M04' },
        ],
      }),
    };
    const dmgPct = getBaseSiegeDamageTakenPct(baseWithM01, allied.baseType, lifeCfg);
    expect(dmgPct).toBe(-15);
    const dmgShield = applySiegeDamage({ shield: 400, hp: 600 }, 200, 100, dmgPct);
    expect(dmgShield.shield).toBe(230); // 400 - 170
    const dmgHp = applySiegeDamage({ shield: 0, hp: 600 }, 200, 100, dmgPct);
    expect(dmgHp.hp).toBe(515); // 600 - 85

    // siegeHpMaxPct +15 raises maxHp relative to current baseTypes maxHp
    const siegeWithHp = getBaseSiege(baseWithM01, allied.baseType, siegeCfg, lifeCfg);
    expect(siegeWithHp.maxHp).toBe(
      getBaseSiegeMax(allied.baseType, siegeCfg, 15).maxHp
    );

    // Idle shield regen: 0 rows gives +250 (400 -> 650); +10% siegeShieldRegenPct gives +275 (400 -> 675)
    const pilotNoRows: PilotAccount = {
      ...fresh.pilot,
      campaignMonth: 2,
      baseStates: { ...fresh.pilot.baseStates, [allied.id]: baseNoRows },
    };
    const pilotWithM01: PilotAccount = {
      ...fresh.pilot,
      campaignMonth: 2,
      baseStates: { ...fresh.pilot.baseStates, [allied.id]: baseWithM01 },
    };
    const resNoRows = advanceCampaignMonth(
      pilotNoRows,
      0,
      siegeCfg,
      undefined,
      mulberry32(42),
      lifeCfg
    );
    const resWithM01 = advanceCampaignMonth(
      pilotWithM01,
      0,
      siegeCfg,
      undefined,
      mulberry32(42),
      lifeCfg
    );
    const beforeNoRows = getBaseSiege(baseNoRows, allied.baseType, siegeCfg, lifeCfg);
    const beforeWithM01 = getBaseSiege(baseWithM01, allied.baseType, siegeCfg, lifeCfg);
    expect(resNoRows.pilot.baseStates[allied.id].siegeShield).toBe(
      beforeNoRows.shield + computeIdleSiegeShieldRegenGain(beforeNoRows.maxShield, 25, 0)
    );
    expect(resWithM01.pilot.baseStates[allied.id].siegeShield).toBe(
      beforeWithM01.shield + computeIdleSiegeShieldRegenGain(beforeWithM01.maxShield, 25, 10)
    );
  });

  it('2) garrisonCapPct 20 on cap 8 -> 10 (and garrisonRepairPct shortens repair days, min 1)', () => {
    const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    lifeCfg.switches.life = true;
    lifeCfg.tiers[0].garrisonCap = 8;
    lifeCfg.garrison.repairDays = 5;

    const noRowsLife = makeLife({ tier: 1 });
    expect(getBaseGarrisonCap(noRowsLife, 'relay', lifeCfg)).toBe(8);

    const withCap20 = makeLife({
      tier: 1,
      effectRows: [{ key: 'garrisonCapPct', value: 20, src: 'manager:M04' }],
    });
    expect(getBaseGarrisonCap(withCap20, 'relay', lifeCfg)).toBe(10);

    // chiVien post-battle repair days: zero-row = 5 days; garrisonRepairPct 20 -> 4 days; 100 -> min 1 day
    const fresh = createFreshCampaignState('CapPilot', 'striker', mulberry32(43));
    const allied = getAlliedSector();
    const deadUnit = {
      side: 'ally',
      alive: false,
      garrisonFrom: allied.id,
    } as CombatUnit;

    const pilotBase: PilotAccount = {
      ...fresh.pilot,
      worldClock: { ...fresh.pilot.worldClock, worldDay: 10 },
      baseStates: {
        ...fresh.pilot.baseStates,
        [allied.id]: {
          ...fresh.pilot.baseStates[allied.id],
          faction: 'allied',
          life: makeLife({ garrison: { ready: 3, damagedUntil: [] } }),
        },
      },
    };
    const afterNoRows = applyPostBattleGarrisonConsequences(
      pilotBase,
      [deadUnit],
      allied.id,
      'defend',
      true,
      lifeCfg,
      undefined,
      undefined,
      undefined,
      { repairDays: lifeCfg.garrison.repairDays }
    );
    expect(afterNoRows.baseStates[allied.id].life!.garrison.damagedUntil).toEqual([15]);

    const pilotRepair20: PilotAccount = {
      ...pilotBase,
      baseStates: {
        ...pilotBase.baseStates,
        [allied.id]: {
          ...pilotBase.baseStates[allied.id],
          life: makeLife({
            garrison: { ready: 3, damagedUntil: [] },
            effectRows: [{ key: 'garrisonRepairPct', value: 20, src: 'manager:M11' }],
          }),
        },
      },
    };
    const afterRepair20 = applyPostBattleGarrisonConsequences(
      pilotRepair20,
      [deadUnit],
      allied.id,
      'defend',
      true,
      lifeCfg,
      undefined,
      undefined,
      undefined,
      { repairDays: lifeCfg.garrison.repairDays }
    );
    expect(afterRepair20.baseStates[allied.id].life!.garrison.damagedUntil).toEqual([14]);
  });

  it('3) garrisonUpkeepPct, recruitCostPct, supplyCostPct, supplyCapPlus & deathPct apply cleanly with zero-row identity', () => {
    const fresh = createFreshCampaignState('CostPilot', 'striker', mulberry32(44));
    const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    lifeCfg.switches.life = true;
    lifeCfg.switches.economy = true;
    lifeCfg.switches.garrison = true;
    lifeCfg.garrison.upkeepPerGearMonth = 1000;
    lifeCfg.garrison.supportUpkeepMonth = 500;
    lifeCfg.garrison.recruitCost = 2000;
    lifeCfg.supply.buyCostPer10 = 1000;

    const allied = getAlliedSector();
    const baseLife = makeLife({
      pop: 2000,
      supply: 95,
      garrison: { ready: 2, damagedUntil: [] },
      support: { ready: 1, damagedUntil: [] },
    });

    // Zero-row baseline
    expect(computeBaseMonthlyUpkeep(baseLife, lifeCfg)).toBe(2500);

    // garrisonUpkeepPct -20 -> garrison 2000 -> 1600, support stays 500 => 2100
    const lifeUpkeep = {
      ...baseLife,
      effectRows: [{ key: 'garrisonUpkeepPct', value: -20, src: 'manager:M03' }],
    };
    expect(computeBaseMonthlyUpkeep(lifeUpkeep, lifeCfg)).toBe(2100);

    // recruitCostPct -15 -> 2000 -> 1700; supplyCostPct -10 -> 1000 -> 900; supplyCapPlus +10 -> cap 110
    const pilotNoRows: PilotAccount = {
      ...fresh.pilot,
      credits: 10000,
      baseStates: {
        ...fresh.pilot.baseStates,
        [allied.id]: {
          ...fresh.pilot.baseStates[allied.id],
          faction: 'allied',
          life: baseLife,
        },
      },
    };
    const pilotDiscounted: PilotAccount = {
      ...pilotNoRows,
      baseStates: {
        ...pilotNoRows.baseStates,
        [allied.id]: {
          ...pilotNoRows.baseStates[allied.id],
          life: {
            ...baseLife,
            effectRows: [
              { key: 'recruitCostPct', value: -15, src: 'manager:M20' },
              { key: 'supplyCostPct', value: -10, src: 'manager:M05' },
              { key: 'supplyCapPlus', value: 10, src: 'manager:M09' },
              { key: 'deathPct', value: -30, src: 'manager:M13' },
            ],
          },
        },
      },
    };

    const recBase = recruitBaseGarrison(pilotNoRows, allied.id, 'base', lifeCfg);
    const recDisc = recruitBaseGarrison(pilotDiscounted, allied.id, 'base', lifeCfg);
    expect(recBase.ok && recBase.cost).toBe(2000);
    expect(recDisc.ok && recDisc.cost).toBe(1700);

    const supBase = buyBaseSupply(pilotNoRows, allied.id, 'base', 2, lifeCfg);
    const supDisc = buyBaseSupply(pilotDiscounted, allied.id, 'base', 2, lifeCfg);
    expect(supBase.ok && supBase.cost).toBe(2000);
    expect(supBase.pilot!.baseStates[allied.id].life!.supply).toBe(100);
    expect(supDisc.ok && supDisc.cost).toBe(1800);
    expect(supDisc.pilot!.baseStates[allied.id].life!.supply).toBe(110);

    // deathPct -30 increases surviving population over a 30-day life update
    const popCfg = cloneBaseLifeConfig(lifeCfg);
    popCfg.population.birthPctPerMonth = 1.5;
    popCfg.population.deathPctPerMonth = 15;
    popCfg.population.migrationPctPerMonth = 0;
    const initNoRows = initBaseLife(pilotNoRows, popCfg, mulberry32(45));
    const initDeath = {
      ...initNoRows,
      baseStates: {
        ...initNoRows.baseStates,
        [allied.id]: {
          ...initNoRows.baseStates[allied.id],
          life: {
            ...initNoRows.baseStates[allied.id].life!,
            pop: 1000,
            lastUpdateDay: 0,
            effectRows: [{ key: 'deathPct', value: -30, src: 'manager:M13' }],
          },
        },
      },
    };
    const initZero = {
      ...initNoRows,
      baseStates: {
        ...initNoRows.baseStates,
        [allied.id]: {
          ...initNoRows.baseStates[allied.id],
          life: {
            ...initNoRows.baseStates[allied.id].life!,
            pop: 1000,
            lastUpdateDay: 0,
          },
        },
      },
    };
    const popZero = runLifeUpdate(initZero, popCfg, 30, mulberry32(46)).pilot.baseStates[allied.id].life!.pop;
    const popLessDeath = runLifeUpdate(initDeath, popCfg, 30, mulberry32(46)).pilot.baseStates[allied.id].life!.pop;
    expect(popLessDeath).toBeGreaterThan(popZero);
  });

  it('4) buildTimePct -10 on 30 days -> 27 (and buildCostPct scales cost; zero-row identical)', () => {
    const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    lifeCfg.switches.life = true;
    lifeCfg.switches.buildings = true;
    lifeCfg.buildings.baseBuildDays = 30;
    lifeCfg.buildings.discountFirstN = 2;
    lifeCfg.buildings.discountPct = 50;

    // 3rd build (buildsStarted = 2 >= discountFirstN) -> base 30 days
    const lifeNoRows = makeLife({ tier: 2, fund: 100000, buildsStarted: 2 });
    const baseCheck = canBuild(lifeNoRows, 'khu_dan_cu', lifeCfg, 10, {
      baseType: 'colony',
      payer: 'base',
    });
    expect(baseCheck.ok).toBe(true);
    expect(baseCheck.days).toBe(30);

    const lifeWithEffects = makeLife({
      tier: 2,
      fund: 100000,
      buildsStarted: 2,
      effectRows: [
        { key: 'buildTimePct', value: -10, src: 'manager:M07' },
        { key: 'buildCostPct', value: -5, src: 'manager:M11' },
      ],
    });
    const effCheck = canBuild(lifeWithEffects, 'khu_dan_cu', lifeCfg, 10, {
      baseType: 'colony',
      payer: 'base',
    });
    expect(effCheck.ok).toBe(true);
    expect(effCheck.days).toBe(27);
    expect(effCheck.cost).toBe(Math.round(baseCheck.cost * 0.95));
  });

  it('5) baseSharePlusPct 10 moves 10 points from nation -> base (nation >= 0, commander untouched)', () => {
    const fresh = createFreshCampaignState('SplitPilot', 'striker', mulberry32(47));
    const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    lifeCfg.switches.life = true;
    lifeCfg.switches.economy = true;
    lifeCfg.economy.splitBasePct = 70;
    lifeCfg.economy.splitNationPct = 25;
    lifeCfg.economy.splitCommanderPct = 5;

    const allied = getAlliedSector();
    const tier1Cap = lifeCfg.tiers[0].popCap;
    const baseStateZero = {
      ...fresh.pilot.baseStates[allied.id],
      faction: 'allied' as const,
      status: 'operational' as const,
      life: makeLife({ tier: 1, pop: tier1Cap }),
    };

    const splitZero = computeMonthlyIncomeSplit(
      { [allied.id]: baseStateZero },
      lifeCfg,
      [allied]
    );
    const total =
      splitZero.baseFundEarned +
      splitZero.nationFundEarned +
      splitZero.commanderCreditsEarned;
    expect(total).toBeGreaterThan(0);

    const splitPlus10 = computeMonthlyIncomeSplit(
      {
        [allied.id]: {
          ...baseStateZero,
          life: makeLife({
            tier: 1,
            pop: tier1Cap,
            effectRows: [{ key: 'baseSharePlusPct', value: 10, src: 'manager:M06' }],
          }),
        },
      },
      lifeCfg,
      [allied]
    );
    expect(splitPlus10.baseFundEarned).toBe(Math.round(total * 0.8));
    expect(splitPlus10.nationFundEarned).toBe(Math.round(total * 0.15));
    expect(splitPlus10.commanderCreditsEarned).toBe(
      splitZero.commanderCreditsEarned
    );

    // Extreme +40 clamps nation to 0 and still leaves commander untouched
    const splitPlus40 = computeMonthlyIncomeSplit(
      {
        [allied.id]: {
          ...baseStateZero,
          life: makeLife({
            tier: 1,
            pop: tier1Cap,
            effectRows: [{ key: 'baseSharePlusPct', value: 40, src: 'manager:M06' }],
          }),
        },
      },
      lifeCfg,
      [allied]
    );
    expect(splitPlus40.nationFundEarned).toBe(0);
    expect(splitPlus40.baseFundEarned).toBe(Math.round(total * 0.95));
    expect(splitPlus40.commanderCreditsEarned).toBe(
      splitZero.commanderCreditsEarned
    );
  });
});
