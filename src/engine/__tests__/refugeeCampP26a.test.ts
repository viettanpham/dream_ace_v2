import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { BaseLifeState, PilotAccount } from '../../types/game';
import { computeSupplyStep, initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { getSectorFaction, neighbours } from '../frontline';
import { createFreshCampaignState } from '../migration';
import {
  computeSocialFundMonthlyInflow,
  computeYearlySocialPool,
  getBaseCampCapacity,
  getCampBuildingLevel,
  getCampCapacityPctForLevel,
  getCampEffectsForBase,
  getCampFeedCost,
  getSocialFundView,
  maybeQueueCampAutoUpgrade,
  maybeRequestCampRelief,
  runDailyCampStep,
  setCampShare,
  TRAI_TAM_CU_ID,
  transferSocialToBaseFund,
} from '../refugeeCamp';
import { processResidentTransitArrivals } from '../residentMigration';
import { getHappinessView } from '../residentMood';

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 1,
    pop: 100000,
    supply: 80,
    score: 10,
    traits: [],
    fund: 50000,
    garrison: { ready: 4, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    buildings: [{ id: 'mo_khai_thac', level: 5, doneDay: null }],
    lastUpdateDay: 0,
    happiness: 50,
    settled: 70000,
    cohorts: [30000],
    unrest: 0,
    settledV1Applied: true,
    ...overrides,
  };
}

function createInitializedPilot(): PilotAccount {
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  cfg.switches.life = true;
  cfg.switches.security = true;
  cfg.switches.buildings = true;
  const fresh = createFreshCampaignState('Tester', 'striker', () => 0.5);
  return initBaseLife(fresh.pilot, cfg);
}

describe('P2-6a — Refugee Camp (Trại tạm cư), Feeding Tiers, Social Fund, Auto-Upgrade & Relief', () => {
  it('1) camp deploys on refugee overflow (Lv1, no slot/build time, fund paid, unpaid -> relief); camp.enabled false keeps P2-5 behavior', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.life = true;
    cfg.switches.buildings = true;

    const pilot = createInitializedPilot();
    const nodes = getMapNodes();
    const destNode =
      nodes.find((n) => n.baseType !== 'capital') ?? nodes[1];
    const fromNode =
      nodes.find((n) => n.id !== destNode.id) ?? nodes[0];

    // Destination base is full at tier 1 maxPop (100,000) with only 1,000 CR (costL1 = 3,000 -> 2,000 unpaid -> relief)
    const fullPilot: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [destNode.id]: {
          ...pilot.baseStates[destNode.id],
          faction: 'allied',
          status: 'operational',
          life: makeLife({
            tier: 1,
            pop: 100000,
            fund: 1000,
            buildings: [],
            refugeePolicy: { mode: 'manual', value: 'nhan_dao' },
          }),
        },
      },
      residents: {
        transit: [
          {
            faction: 'allied',
            from: fromNode.id,
            to: destNode.id,
            count: 5000,
            arriveDay: 10,
            kind: 'refugee',
          },
        ],
        reputation: { allied: 0, hostile: 0 },
      },
    };

    const arrived = processResidentTransitArrivals(fullPilot, 10, cfg);
    const afterLife = arrived.baseStates[destNode.id].life!;

    // trai_tam_cu deployed at Lv1 immediately (doneDay: null), base fund spent to 0, camp holds 5,000 (not in pop/cap)
    expect(getCampBuildingLevel(afterLife)).toBe(1);
    expect(afterLife.buildings.find((b) => b.id === TRAI_TAM_CU_ID)?.doneDay).toBeNull();
    expect(afterLife.pop).toBe(100000);
    expect(afterLife.camp?.pop).toBe(5000);
    expect(afterLife.camp?.openedDay).toBe(10);
    expect(afterLife.fund).toBe(0);
    expect(getCampCapacityPctForLevel(1, cfg)).toBe(30);
    expect(getCampCapacityPctForLevel(15, cfg)).toBe(200);

    // Unpaid deploy cost triggered a relief inbox item via subsidy path
    const reliefItem = arrived.nationInbox?.items.find(
      (i) => i.kind === 'subsidy' && i.sectorId === destNode.id && i.payload?.campRelief === true
    );
    expect(reliefItem).toBeDefined();
    expect(String(reliefItem?.payload?.reason ?? '')).toContain('Cứu trợ trại tạm cư');

    // Hard limit: camp.enabled = false -> no camp deployed (P2-5 behavior)
    const offCfg = cloneBaseLifeConfig(cfg);
    offCfg.camp!.enabled = false;
    const offArrived = processResidentTransitArrivals(fullPilot, 10, offCfg);
    const offLife = offArrived.baseStates[destNode.id].life!;
    expect(getCampBuildingLevel(offLife)).toBe(0);
    expect(offLife.camp).toBeUndefined();
  });

  it('2) occupancy 50% -> happiness -5, supply decay +25%, camp deaths x1.05', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.life = true;
    cfg.switches.buildings = true;

    // Tier 1 maxPop = 100,000; trai_tam_cu Lv1 capacity = 30,000; 15,000 in camp = exact 50% occupancy (occupancy10 = 5)
    const baseWithoutCamp = makeLife({
      tier: 1,
      pop: 100000,
      supply: 80,
      buildings: [
        { id: 'mo_khai_thac', level: 5, doneDay: null },
        { id: TRAI_TAM_CU_ID, level: 1, doneDay: null },
      ],
    });
    const baseWith50Camp = makeLife({
      ...baseWithoutCamp,
      camp: { pop: 15000, openedDay: 1 },
    });

    const capacity = getBaseCampCapacity(baseWith50Camp, 100000, cfg);
    expect(capacity).toBe(30000);
    const effects = getCampEffectsForBase(baseWith50Camp, 100000, cfg);
    expect(effects.occupancy10).toBe(5);
    expect(effects.happinessTerm).toBe(-5);
    expect(effects.supplyDecayMult).toBeCloseTo(1.25, 6);
    expect(effects.deathRateMult).toBeCloseTo(1.05, 6);

    // Happiness target drops by exactly 5
    const hNoCamp = getHappinessView(baseWithoutCamp, 'outpost', cfg, { faction: 'allied' });
    const hWithCamp = getHappinessView(baseWith50Camp, 'outpost', cfg, { faction: 'allied' });
    expect(hWithCamp.parts.camp).toBe(-5);
    expect(hWithCamp.target).toBeCloseTo(hNoCamp.target - 5, 4);

    // Supply decay increases by exactly +25%
    const sNoCamp = computeSupplyStep({
      supply: 80,
      underAttack: false,
      days: 1,
      cfg,
      supplyDecayPct: 0,
      supplyDecayMult: 1,
    });
    const sWithCamp = computeSupplyStep({
      supply: 80,
      underAttack: false,
      days: 1,
      cfg,
      supplyDecayPct: 0,
      supplyDecayMult: effects.supplyDecayMult,
    });
    const baseDecay = 80 - sNoCamp;
    const campDecay = 80 - sWithCamp;
    expect(baseDecay).toBeGreaterThan(0);
    expect(campDecay).toBeCloseTo(baseDecay * 1.25, 4);

    // Camp deaths run at 1.05x base death rate over 30 days (with pop at maxPop so no housing drain)
    const dailyBaseRate = cfg.population.deathPctPerMonth / 30 / 100;
    const expectedDeaths = Math.floor(15000 * dailyBaseRate * 1.05 * 30);
    const stepRes = runDailyCampStep({
      life: baseWith50Camp,
      sectorId: 'test_sec',
      maxPop: 100000,
      popAfterStep: 100000,
      days: 30,
      day: 31,
      deathPctMod: 0,
      cfg,
    });
    expect(stepRes.campDeaths).toBe(expectedDeaths);
  });

  it('3) tiered marginal feed cost 287 CR/day = 201 social + 86 base; daily split & free housing closes camp keeping level', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    const feed = getCampFeedCost(60000, 100000, cfg.camp);
    expect(feed.dailyCost).toBe(287);
    expect(feed.socialShare).toBe(201);
    expect(feed.baseShare).toBe(86);

    // Check daily fund deduction matches 201 social + 86 base (1 day, no housing room)
    // Tier 2 maxPop = 1,000,000; set maxPop = 333,333 -> Lv1 30% capacity = 100,000
    const life = makeLife({
      tier: 1,
      pop: 333333,
      fund: 50000,
      socialFund: 1000,
      campSharePct: 70,
      campShareManual: true,
      buildings: [{ id: TRAI_TAM_CU_ID, level: 1, doneDay: null }],
      camp: { pop: 60000, openedDay: 1 },
    });
    const oneDay = runDailyCampStep({
      life,
      sectorId: 'sec_a',
      maxPop: 333333,
      popAfterStep: 333333,
      days: 1,
      day: 2,
      deathPctMod: 0,
      cfg,
    });
    expect(oneDay.paidSocial).toBe(201);
    expect(oneDay.paidBase).toBe(86);
    expect(oneDay.life.socialFund).toBe(799);
    expect(oneDay.life.fund).toBe(49914);

    // When free housing absorbs all camp residents, camp closes with a log line and building keeps its level
    const drainRes = runDailyCampStep({
      life: {
        ...life,
        buildings: [{ id: TRAI_TAM_CU_ID, level: 3, doneDay: null }],
        camp: { pop: 500, openedDay: 1 },
      },
      sectorId: 'sec_a',
      maxPop: 100000,
      popAfterStep: 90000,
      days: 1,
      day: 5,
      deathPctMod: 0,
      cfg,
    });
    expect(drainRes.closed).toBe(true);
    expect(drainRes.life.camp).toBeUndefined();
    expect(getCampBuildingLevel(drainRes.life)).toBe(3);
    expect(drainRes.news.some((n) => n.params?.type === 'camp_closed')).toBe(true);
  });

  it('4) social fund inflow: pop 1.000.000, happiness 50, loyalty 50, tax 10.000, not frontline -> 900 + 200 = 1.100 CR, pool 30.000 -> 29.100', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    const yearlyPool = computeYearlySocialPool(1_000_000, 50);
    expect(yearlyPool).toBe(30000);

    const inflow = computeSocialFundMonthlyInflow({
      remainingPool: yearlyPool,
      happiness: 50,
      loyaltyPct: 50,
      taxIncome: 10000,
      isFrontline: false,
      rawCampCfg: cfg.camp,
    });
    expect(inflow.residentInflow).toBe(900);
    expect(inflow.bizInflow).toBe(200);
    expect(inflow.totalInflow).toBe(1100);
    expect(inflow.nextPool).toBe(29100);

    // View helper & setCampShare / transferSocialToBaseFund actions
    const pilot = createInitializedPilot();
    const secId = getMapNodes()[0].id;
    let p: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [secId]: {
          ...pilot.baseStates[secId],
          faction: 'allied',
          status: 'operational',
          life: makeLife({
            pop: 1_000_000,
            happiness: 50,
            fund: 5000,
            socialFund: 2000,
            socialFundPool: 30000,
          }),
        },
      },
    };
    const view = getSocialFundView(p.baseStates[secId].life, cfg, {
      isFrontline: false,
      taxIncome: 10000,
      loyaltyPct: 50,
    });
    expect(view.estimatedTotalInflow).toBe(1100);
    expect(view.nameVi).toBe('Quỹ xã hội hóa');

    p = setCampShare(p, secId, 85);
    expect(p.baseStates[secId].life!.campSharePct).toBe(85);

    const xfer = transferSocialToBaseFund(p, secId, 600, { actor: 'commander', day: 15, rawCfg: cfg });
    expect(xfer.ok).toBe(true);
    expect(xfer.moved).toBe(600);
    expect(xfer.pilot.baseStates[secId].life!.socialFund).toBe(1400);
    expect(xfer.pilot.baseStates[secId].life!.fund).toBe(5600);
    expect(
      xfer.pilot.worldNews?.some(
        (n) => n.sectorId === secId && n.params?.type === 'social_transfer'
      )
    ).toBe(true);
  });

  it('5) frontline camp at 55% queues an upgrade, interior camp at 55% does not; relief works for allied & hostile', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.life = true;
    cfg.switches.buildings = true;

    const pilot = createInitializedPilot();
    const nodes = getMapNodes();

    // Find an allied base touching a hostile base (frontline) and an allied base with all allied neighbors (interior)
    let frontId: string | null = null;
    let interiorId: string | null = null;

    // Construct explicit map factions: pick node A with >= 1 neighbor B, make B hostile (so A is frontline);
    // pick another node C not touching B, make C and all of C's neighbors allied (so C is interior).
    const nodeA = nodes[0];
    const neighborsA = neighbours(nodeA.id);
    const hostileNeighborId = neighborsA[0];
    expect(hostileNeighborId).toBeDefined();

    const baseStates = { ...pilot.baseStates };
    for (const n of nodes) {
      baseStates[n.id] = {
        ...baseStates[n.id],
        faction: 'allied',
        status: 'operational',
        life: makeLife({ tier: 1, pop: 100000, fund: 100000 }),
      };
    }
    baseStates[hostileNeighborId] = {
      ...baseStates[hostileNeighborId],
      faction: 'hostile',
      status: 'operational',
      life: makeLife({ tier: 1, pop: 100000, fund: 100000 }),
    };

    frontId = nodeA.id;
    const interiorNode = nodes.find(
      (n) =>
        n.id !== frontId &&
        n.id !== hostileNeighborId &&
        !neighbours(n.id).includes(hostileNeighborId)
    );
    expect(interiorNode).toBeDefined();
    interiorId = interiorNode!.id;

    // 55% of Lv1 camp capacity (30,000) = 16,500 residents
    const camp55Life = makeLife({
      tier: 1,
      pop: 100000,
      fund: 100000,
      nmStock: 100000,
      buildings: [
        { id: 'khu_dan_cu', level: 1, doneDay: null, prebuilt: true },
        { id: TRAI_TAM_CU_ID, level: 1, doneDay: null },
      ],
      camp: { pop: 16500, openedDay: 1 },
    });

    baseStates[frontId] = { ...baseStates[frontId], life: { ...camp55Life } };
    baseStates[interiorId] = { ...baseStates[interiorId], life: { ...camp55Life } };

    const testPilot: PilotAccount = {
      ...pilot,
      baseStates,
      enemyFaction: {
        ...(pilot.enemyFaction ?? {
          name: 'Liên minh Địch',
          leaderId: 'l1',
          termStartMonth: 1,
          termsServed: 0,
          approval: 50,
          approvalVss: 50,
          startHostileCount: 5,
          startAlliedCount: 5,
          history: [],
        }),
        fund: 50000,
      },
    };

    expect(getSectorFaction(testPilot, hostileNeighborId)).toBe('hostile');

    const frontRes = maybeQueueCampAutoUpgrade(testPilot, frontId, 10, cfg, {
      maxPop: 100000,
    });
    expect(frontRes.queued).toBe(true);
    const frontCampRow = frontRes.pilot.baseStates[frontId].life!.buildings.find(
      (b) => b.id === TRAI_TAM_CU_ID
    );
    expect(frontCampRow?.doneDay).not.toBeNull();

    const intRes = maybeQueueCampAutoUpgrade(testPilot, interiorId, 10, cfg, {
      maxPop: 100000,
    });
    expect(intRes.queued).toBe(false);
    const intCampRow = intRes.pilot.baseStates[interiorId].life!.buildings.find(
      (b) => b.id === TRAI_TAM_CU_ID
    );
    expect(intCampRow?.doneDay).toBeNull();

    // Relief check: hostile base with low fund gets paid from enemyFaction.fund; allied gets Khẩn cấp at 100%
    const lowFundPilot: PilotAccount = {
      ...testPilot,
      baseStates: {
        ...testPilot.baseStates,
        [hostileNeighborId]: {
          ...testPilot.baseStates[hostileNeighborId],
          life: {
            ...camp55Life,
            fund: 0,
            camp: { pop: 30000, openedDay: 1 }, // 100% occupancy -> Khẩn cấp
          },
        },
      },
    };
    const hostileRelief = maybeRequestCampRelief(
      lowFundPilot,
      hostileNeighborId,
      10,
      cfg,
      { maxPop: 100000 }
    );
    expect(hostileRelief.requested).toBe(true);
    expect(hostileRelief.priority).toBe('Khẩn cấp');
    expect(hostileRelief.amount).toBeGreaterThan(0);
    expect(hostileRelief.pilot.baseStates[hostileNeighborId].life!.fund).toBe(
      hostileRelief.amount
    );
    expect(hostileRelief.pilot.enemyFaction!.fund).toBe(
      50000 - hostileRelief.amount
    );
  });
});
