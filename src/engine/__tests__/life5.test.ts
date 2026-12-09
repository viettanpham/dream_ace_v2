import { beforeEach, describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { BaseLifeConfig, BaseRuntimeState, PilotAccount } from '../../types/game';
import { cloneBaseLifeConfig } from '../baseLifeConfig';
import { runLifeUpdate } from '../baseLife';
import { advanceCampaignMonth } from '../mapWorld';
import { useGameStore } from '../../store/useGameStore';

function createInitialPilot(name: string): PilotAccount {
  useGameStore.getState().startCampaign(name, 'striker');
  return useGameStore.getState().pilot;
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

function makeLifeCfg(
  overrides?: Partial<BaseLifeConfig['switches']>
): BaseLifeConfig {
  const cfg = cloneBaseLifeConfig();
  if (overrides) {
    cfg.switches = { ...cfg.switches, ...overrides };
  }
  return cfg;
}

function setOnlyAlliedBase(
  pilot: PilotAccount,
  sectorId: string,
  baseOverride: Partial<BaseRuntimeState>
): PilotAccount {
  const nextBaseStates: Record<string, BaseRuntimeState> = {};
  for (const node of getMapNodes()) {
    const existing = pilot.baseStates[node.id] ?? {
      faction: 'hostile' as const,
      status: 'operational' as const,
      repairMonthsRemaining: 0,
      underAttack: false,
      attackCountdownMonths: 0,
      attackFromSectorId: null,
    };
    if (node.id === sectorId) {
      nextBaseStates[node.id] = {
        ...existing,
        faction: 'allied',
        status: 'operational',
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
        ...baseOverride,
      };
    } else {
      nextBaseStates[node.id] = {
        ...existing,
        faction: 'hostile',
        underAttack: false,
        attackCountdownMonths: 0,
        attackFromSectorId: null,
      };
    }
  }
  return {
    ...pilot,
    baseStates: nextBaseStates,
  };
}

describe('LIFE-5: base economy, upkeep/subsidy/desertion, auto-refill & manual actions', () => {
  beforeEach(() => {
    useGameStore.getState().startCampaign('LIFE-5 Tester', 'striker');
    useGameStore.setState({
      adminConfig: {
        ...useGameStore.getState().adminConfig,
        baseLife: cloneBaseLifeConfig(),
      },
    });
  });

  it('1. economy off -> credits and month tick output are identical to today for a fixed seed', () => {
    const basePilot = createInitialPilot('OffCheck');
    const cfgOff = makeLifeCfg({ economy: false });

    const legacy = advanceCampaignMonth(
      basePilot,
      10,
      undefined,
      undefined,
      makeSeededRng(1337),
      undefined
    );
    const withCfgOff = advanceCampaignMonth(
      basePilot,
      10,
      undefined,
      undefined,
      makeSeededRng(1337),
      cfgOff
    );

    expect(withCfgOff.pilot.credits).toBe(legacy.pilot.credits);
    expect(withCfgOff.creditsEarned).toBe(legacy.creditsEarned);
    expect(withCfgOff.warPointsEarned).toBe(legacy.warPointsEarned);
    expect(withCfgOff.pilot.warPoints).toBe(legacy.pilot.warPoints);
    expect(withCfgOff.pilot.nationFund).toBe(legacy.pilot.nationFund);
    expect(withCfgOff.baseFundEarned).toBeUndefined();
    expect(withCfgOff.nationFundEarned).toBeUndefined();
    expect(withCfgOff.commanderCreditsEarned).toBeUndefined();
  });

  it('2. split 70/25/5 lands in life.fund, pilot.nationFund and pilot.credits with pop scaling', () => {
    const targetSector = getMapNodes().find((n) => n.monthlyCredits > 0)!;
    const cfg = makeLifeCfg({ economy: true, traits: false, buildings: false });
    cfg.economy.splitBasePct = 70;
    cfg.economy.splitNationPct = 25;
    cfg.economy.splitCommanderPct = 5;

    // Tier 2 -> incomeMultPct = 100%, popCap = 1000000. Full pop (1000000) -> pop factor = 1.0
    const fullPopPilot = setOnlyAlliedBase(
      { ...createInitialPilot('SplitFull'), credits: 1000, nationFund: 200 },
      targetSector.id,
      {
        life: {
          tier: 2,
          pop: 1000000,
          supply: 80,
          score: 20,
          traits: [],
          fund: 100,
          garrison: { ready: 0, damagedUntil: [] },
          support: { ready: 0, damagedUntil: [] },
          buildings: [],
          lastUpdateDay: 0,
        },
      }
    );

    const resFull = advanceCampaignMonth(
      fullPopPilot,
      10,
      undefined,
      undefined,
      makeSeededRng(77),
      cfg
    );
    const expectedTotal = targetSector.monthlyCredits;
    const expectedBase = Math.round(expectedTotal * 0.7);
    const expectedNation = Math.round(expectedTotal * 0.25);
    const expectedCmd = expectedTotal - expectedBase - expectedNation;

    expect(resFull.baseFundEarned).toBe(expectedBase);
    expect(resFull.nationFundEarned).toBe(expectedNation);
    expect(resFull.commanderCreditsEarned).toBe(expectedCmd);
    expect(resFull.creditsEarned).toBe(expectedCmd);
    expect(resFull.pilot.baseStates[targetSector.id].life?.fund).toBe(
      100 + expectedBase
    );
    expect(resFull.pilot.nationFund).toBe(200 + expectedNation);
    expect(resFull.pilot.credits).toBe(1000 + expectedCmd);

    // Half pop (500000 / 1000000) -> pop factor = 0.5 + 0.5*0.5 = 0.75
    const halfPopPilot = setOnlyAlliedBase(
      { ...createInitialPilot('SplitHalf'), credits: 0, nationFund: 0 },
      targetSector.id,
      {
        life: {
          tier: 2,
          pop: 500000,
          supply: 80,
          score: 20,
          traits: [],
          fund: 0,
          garrison: { ready: 0, damagedUntil: [] },
          support: { ready: 0, damagedUntil: [] },
          buildings: [],
          lastUpdateDay: 0,
        },
      }
    );
    const resHalf = advanceCampaignMonth(
      halfPopPilot,
      10,
      undefined,
      undefined,
      makeSeededRng(77),
      cfg
    );
    const expectedHalfTotal = Math.round(targetSector.monthlyCredits * 0.75);
    expect(
      (resHalf.baseFundEarned ?? 0) +
        (resHalf.nationFundEarned ?? 0) +
        (resHalf.commanderCreditsEarned ?? 0)
    ).toBe(expectedHalfTotal);
  });

  it('3. upkeep deducts garrison/support/buildings, draws capped nationFund subsidy, and deserts 1 GEAR with news when still short', () => {
    const targetSector = getMapNodes()[0];
    const cfg = makeLifeCfg({ economy: true, buildings: true });
    cfg.economy.subsidyCapPerMonth = 2000;

    // Upkeep = (4 ready + 1 damaged)*200 + 2*150 + level 2 khu_dan_cu (2 * 3000 * 0.1 / 10 = 60) = 1360
    // Damaged base -> 0 monthly income, isolating upkeep & subsidy
    const pilotCovered = setOnlyAlliedBase(
      { ...createInitialPilot('UpkeepSub'), credits: 500, nationFund: 2000 },
      targetSector.id,
      {
        status: 'damaged',
        life: {
          tier: 2,
          pop: 3000,
          supply: 70,
          score: 25,
          traits: [],
          fund: 500,
          garrison: { ready: 4, damagedUntil: [15] },
          support: { ready: 2, damagedUntil: [] },
          buildings: [{ id: 'khu_dan_cu', level: 2, doneDay: null }],
          lastUpdateDay: 0,
        },
      }
    );

    const resCovered = advanceCampaignMonth(
      pilotCovered,
      10,
      undefined,
      undefined,
      makeSeededRng(101),
      cfg
    );
    expect(resCovered.pilot.baseStates[targetSector.id].life?.fund).toBe(0);
    expect(resCovered.subsidyPaid).toBe(860);
    expect(resCovered.pilot.nationFund).toBe(1140);
    expect(resCovered.desertedSectorIds).toEqual([]);
    expect(
      resCovered.pilot.baseStates[targetSector.id].life?.garrison.ready
    ).toBe(4);

    // Now cap subsidy to 400 -> deficit 1260, still short 860 -> 1 garrison GEAR deserts + news
    const cfgCapped = makeLifeCfg({ economy: true, buildings: true });
    cfgCapped.economy.subsidyCapPerMonth = 400;
    const pilotShort = setOnlyAlliedBase(
      { ...createInitialPilot('UpkeepShort'), credits: 500, nationFund: 5000 },
      targetSector.id,
      {
        status: 'damaged',
        life: {
          tier: 2,
          pop: 3000,
          supply: 70,
          score: 25,
          traits: [],
          fund: 100,
          garrison: { ready: 4, damagedUntil: [15] },
          support: { ready: 2, damagedUntil: [] },
          buildings: [{ id: 'khu_dan_cu', level: 2, doneDay: null }],
          lastUpdateDay: 0,
        },
      }
    );

    const resShort = advanceCampaignMonth(
      pilotShort,
      10,
      undefined,
      undefined,
      makeSeededRng(101),
      cfgCapped
    );
    expect(resShort.pilot.baseStates[targetSector.id].life?.fund).toBe(0);
    expect(resShort.subsidyPaid).toBe(400);
    expect(resShort.pilot.nationFund).toBe(4600);
    expect(
      resShort.pilot.baseStates[targetSector.id].life?.garrison.ready
    ).toBe(3);
    expect(resShort.desertedSectorIds).toEqual([targetSector.id]);
    const desertNews = (resShort.pilot.worldNews ?? []).find(
      (n) => n.kind === 'economy' && n.sectorId === targetSector.id
    );
    expect(desertNews).toBeDefined();
    expect(desertNews?.params?.type).toBe('desertion');
  });

  it('4. daily auto-refill respects refillEveryDays interval, garrison cap, fund, and free crew', () => {
    const targetSector = getMapNodes()[0];
    const cfg = makeLifeCfg({ life: true, garrison: true, economy: true });
    cfg.garrison.autoRefill = true;
    cfg.garrison.refillEveryDays = 5;
    cfg.garrison.recruitCost = 1500;
    cfg.population.crewPerGear = 50;
    // Zero population drift so crew tests stay deterministic
    cfg.population.birthPctPerMonth = 0;
    cfg.population.deathPctPerMonth = 0;
    cfg.population.migrationPctPerMonth = 0;

    const makeScenario = (
      fund: number,
      pop: number,
      ready: number,
      damagedUntil: number[],
      lastUpdateDay: number
    ) =>
      setOnlyAlliedBase(createInitialPilot('RefillTest'), targetSector.id, {
        life: {
          tier: 1, // garrisonCap = 4
          pop,
          supply: 80,
          score: 20,
          traits: [],
          fund,
          garrison: { ready, damagedUntil },
          support: { ready: 0, damagedUntil: [] },
          buildings: [],
          lastUpdateDay,
        },
      });

    // Wrong interval (day 4 % 5 !== 0) -> no refill
    const day4 = runLifeUpdate(makeScenario(5000, 1000, 2, [], 3), cfg, 4);
    expect(day4.pilot.baseStates[targetSector.id].life?.garrison.ready).toBe(2);
    expect(day4.pilot.baseStates[targetSector.id].life?.fund).toBe(5000);

    // Matching interval (day 5 % 5 === 0) with fund & crew & room under cap -> +1 ready, -1500 fund
    const day5 = runLifeUpdate(makeScenario(5000, 1000, 2, [], 4), cfg, 5);
    expect(day5.pilot.baseStates[targetSector.id].life?.garrison.ready).toBe(3);
    expect(day5.pilot.baseStates[targetSector.id].life?.fund).toBe(3500);

    // At cap (3 ready + 1 damaged = 4 >= cap 4) -> skip
    const atCap = runLifeUpdate(makeScenario(5000, 1000, 3, [20], 9), cfg, 10);
    expect(atCap.pilot.baseStates[targetSector.id].life?.garrison.ready).toBe(3);
    expect(atCap.pilot.baseStates[targetSector.id].life?.fund).toBe(5000);

    // Not enough fund (1000 < 1500) -> skip
    const lowFund = runLifeUpdate(makeScenario(1000, 1000, 2, [], 9), cfg, 10);
    expect(lowFund.pilot.baseStates[targetSector.id].life?.garrison.ready).toBe(2);
    expect(lowFund.pilot.baseStates[targetSector.id].life?.fund).toBe(1000);

    // Not enough free crew (2 gears * 50 = 100 used; pop 130 -> 30 free < 50) -> skip
    const lowCrew = runLifeUpdate(makeScenario(5000, 130, 2, [], 9), cfg, 10);
    expect(lowCrew.pilot.baseStates[targetSector.id].life?.garrison.ready).toBe(2);
    expect(lowCrew.pilot.baseStates[targetSector.id].life?.fund).toBe(5000);
  });

  it('5. manual recruit with payer commander takes pilot.credits (plus switch off / support / supply / transfer checks)', () => {
    const targetSector = getMapNodes()[0];

    // Switches OFF -> all manual actions return switch_off
    expect(
      useGameStore.getState().recruitGarrison(targetSector.id, 'commander')
    ).toEqual({ ok: false, reason: 'switch_off' });
    expect(
      useGameStore.getState().transferCommanderToNation(100)
    ).toEqual({ ok: false, reason: 'switch_off' });

    const cfg = makeLifeCfg({
      life: true,
      garrison: true,
      economy: true,
      buildings: true,
    });
    const pilot = setOnlyAlliedBase(
      { ...createInitialPilot('ManualCmd'), credits: 5000, nationFund: 100 },
      targetSector.id,
      {
        life: {
          tier: 1, // garrisonCap = 4
          pop: 1000,
          supply: 60,
          score: 20,
          traits: [],
          fund: 500,
          garrison: { ready: 2, damagedUntil: [] },
          support: { ready: 0, damagedUntil: [] },
          buildings: [{ id: 'doanh_trai', level: 1, doneDay: null }],
          lastUpdateDay: 0,
        },
      }
    );

    useGameStore.setState({
      pilot,
      adminConfig: {
        ...useGameStore.getState().adminConfig,
        baseLife: cfg,
      },
    });

    // Commander pays 1500 CR to recruit garrison -> pilot.credits drops, base fund untouched
    const recRes = useGameStore
      .getState()
      .recruitGarrison(targetSector.id, 'commander');
    expect(recRes).toEqual({ ok: true, cost: 1500 });
    expect(useGameStore.getState().pilot.credits).toBe(3500);
    expect(
      useGameStore.getState().pilot.baseStates[targetSector.id].life?.fund
    ).toBe(500);
    expect(
      useGameStore.getState().pilot.baseStates[targetSector.id].life?.garrison
        .ready
    ).toBe(3);

    // Base cannot afford recruitCost 1500 with fund 500 -> not_enough_money
    expect(
      useGameStore.getState().recruitGarrison(targetSector.id, 'base')
    ).toEqual({ ok: false, reason: 'not_enough_money' });

    // Hire support paid by commander (1000 CR, barracks lv1 gives 2 support slots)
    const supRes = useGameStore
      .getState()
      .hireSupport(targetSector.id, 'commander');
    expect(supRes).toEqual({ ok: true, cost: 1000 });
    expect(useGameStore.getState().pilot.credits).toBe(2500);
    expect(
      useGameStore.getState().pilot.baseStates[targetSector.id].life?.support
        .ready
    ).toBe(1);

    // Buy supply (+10 for 300 CR) paid by base fund
    const supplyRes = useGameStore
      .getState()
      .buyBaseSupply(targetSector.id, 'base', 1);
    expect(supplyRes).toEqual({ ok: true, cost: 300 });
    expect(
      useGameStore.getState().pilot.baseStates[targetSector.id].life?.fund
    ).toBe(200);
    expect(
      useGameStore.getState().pilot.baseStates[targetSector.id].life?.supply
    ).toBe(70);

    // Transfer commander -> nationFund (one-way)
    const txRes = useGameStore.getState().transferCommanderToNation(500);
    expect(txRes).toEqual({ ok: true, cost: 500 });
    expect(useGameStore.getState().pilot.credits).toBe(2000);
    expect(useGameStore.getState().pilot.nationFund).toBe(600);
  });
});
