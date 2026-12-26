import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { BaseLifeState, PilotAccount, SectorDefinition } from '../../types/game';
import { computePopulationStep, initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { getBaseModifiers } from '../baseModifiers';
import { getHopsMapFrom } from '../frontline';
import { createFreshCampaignState } from '../migration';
import {
  computeResidentTravelDays,
  pickBestSameFactionBase,
  processResidentTransitArrivals,
  routeBaseLeaversForDay,
  runMonthlyRefugeePolicyTick,
  setRefugeePolicy,
} from '../residentMigration';
import { getLoyaltyPct } from '../residentMood';

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 10000,
    supply: 70,
    score: 15,
    traits: [],
    fund: 50000,
    garrison: { ready: 4, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    buildings: [{ id: 'mo_khai_thac', level: 5, doneDay: null }],
    lastUpdateDay: 0,
    happiness: 60,
    settled: 7000,
    cohorts: [3000],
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

describe('P2-5 — Free Movement of Residents, Transit, Refugees & Policy', () => {
  it('1) a base at 20% unemployment still receives arrivals, but fewer than at 0%; migration2 OFF keeps legacy behavior', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.migration2!.enabled = true;

    const common = {
      pop: 10000,
      popCarry: 0,
      maxPop: 50000,
      basePopCap: 50000,
      ownerScore: 10,
      supply: 70,
      days: 10,
      cfg,
      happiness: 60,
      attractionPct: 0,
      settled: 8000,
      reputationAttractionBonusPct: 0,
      isWarFront: false,
    };

    const at0 = computePopulationStep({ ...common, unemploymentPct: 0 });
    const at20 = computePopulationStep({ ...common, unemploymentPct: 20 });

    // 20% unemployment: still receives arrivals (no immigration gate), but pull is reduced (-15% for 15 pts above 5%)
    expect(at20.arrived).toBeGreaterThan(0);
    expect(at20.arrived).toBeLessThan(at0.arrived);
    expect(at20.pushJobs ?? 0).toBeGreaterThan(0);
    expect(at0.pushJobs ?? 0).toBe(0);

    // Hard limit: migration2 OFF -> identical regardless of unemploymentPct
    const offCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    offCfg.migration2!.enabled = false;
    const legacy0 = computePopulationStep({ ...common, cfg: offCfg, unemploymentPct: 0 });
    const legacy20 = computePopulationStep({ ...common, cfg: offCfg, unemploymentPct: 20 });
    expect(legacy20.arrived).toBe(legacy0.arrived);
    expect(legacy20.left).toBe(legacy0.left);
    expect(legacy20.pushJobs ?? 0).toBe(0);
  });

  it('2) unemployed residents leave to a base with jobs; capital is preferred at equal score', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.life = true;
    cfg.switches.buildings = true;
    const pilot = createInitializedPilot();
    const nodes = getMapNodes();

    const alliedCapital = nodes.find((n) => n.baseType === 'capital');
    expect(alliedCapital).toBeDefined();
    const capId = alliedCapital!.id;

    // Pick two non-capital sectors reachable from capital
    const hopsFromCap = getHopsMapFrom(capId);
    const nonCapCandidates = nodes.filter(
      (n) => n.id !== capId && n.baseType !== 'capital' && (hopsFromCap.get(n.id) ?? 999) < 999
    );
    const originNode = nonCapCandidates[0];
    const peerNode = nonCapCandidates[1];
    expect(originNode && peerNode).toBeTruthy();

    // Isolate origin, capital, and peer as the only operational allied bases
    const nextStates = { ...pilot.baseStates };
    for (const n of nodes) {
      if (n.id === originNode.id || n.id === capId || n.id === peerNode.id) continue;
      nextStates[n.id] = {
        ...nextStates[n.id],
        faction: 'neutral',
        status: 'operational',
        life: makeLife({ pop: 0 }),
      };
    }

    nextStates[originNode.id] = {
      ...nextStates[originNode.id],
      faction: 'allied',
      status: 'operational',
      life: makeLife({
        tier: 2,
        pop: 12000,
        buildings: [],
        happiness: 50,
      }),
    };

    // Equal 92% free housing, 0% unemployment, happiness 60, 0 traits; capital gets capitalBonusPct (+20%)
    // outpost maxPop = 100,000 -> pop 8,000 (workforce 4,800 vs 5,000 jobs = 96% staffed, 0% unemp)
    // capital maxPop = 100,000,000 -> pop 8,000,000 (workforce 4,800,000 vs 5,000,000 jobs = 96% staffed, 0% unemp)
    const testNodes: SectorDefinition[] = [
      { ...originNode, baseType: 'outpost' },
      { ...peerNode, baseType: 'outpost' },
      { ...alliedCapital!, baseType: 'capital' },
    ];
    nextStates[peerNode.id] = {
      ...nextStates[peerNode.id],
      faction: 'allied',
      status: 'operational',
      life: makeLife({
        tier: 1,
        pop: 8000,
        happiness: 60,
        traits: [],
        capitalScaled: false,
        buildings: [{ id: 'mo_khai_thac', level: 5, doneDay: null }],
      }),
    };
    nextStates[capId] = {
      ...nextStates[capId],
      faction: 'allied',
      status: 'operational',
      life: makeLife({
        tier: 1,
        pop: 8000,
        happiness: 60,
        traits: [],
        capitalScaled: false,
        buildings: [{ id: 'mo_khai_thac', level: 5, doneDay: null }],
      }),
    };

    const testPilot: PilotAccount = { ...pilot, baseStates: nextStates };

    // Verify unemployment generates jobs push living leavers
    const popStep = computePopulationStep({
      pop: 12000,
      popCarry: 0,
      maxPop: 20000,
      basePopCap: 20000,
      ownerScore: 10,
      supply: 70,
      days: 10,
      cfg,
      happiness: 50,
      unemploymentPct: 100,
      isWarFront: false,
    });
    const livingLeft = popStep.livingLeft ?? 0;
    expect(popStep.pushJobs ?? 0).toBeGreaterThan(0);
    expect(livingLeft).toBeGreaterThan(0);

    // Best same-faction base prefers capital over equal peer
    const best = pickBestSameFactionBase(testPilot, originNode.id, 'allied', cfg, {
      nodes: testNodes,
    });
    expect(best?.sectorId).toBe(capId);

    // Routing living leavers sends 100% as 'migrate' to capital
    const routed = routeBaseLeaversForDay({
      pilot: testPilot,
      originId: originNode.id,
      faction: 'allied',
      happiness: 50,
      originTransportSpeedPct: 0,
      livingLeft,
      warLeft: 0,
      day: 10,
      cfg,
      nodes: testNodes,
    });
    expect(routed.transitEntries).toHaveLength(1);
    expect(routed.transitEntries[0].kind).toBe('migrate');
    expect(routed.transitEntries[0].to).toBe(capId);
    expect(routed.transitEntries[0].count).toBe(livingLeft);
  });

  it('3) war leavers at happiness 75 split 90% staying in-faction and 10% as refugees to nearest neutral base', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.life = true;
    cfg.switches.buildings = true;
    const pilot = createInitializedPilot();
    const nodes = getMapNodes();

    const originNode = nodes[0];
    const hops = getHopsMapFrom(originNode.id);
    const sorted = nodes
      .filter((n) => n.id !== originNode.id && (hops.get(n.id) ?? 999) < 999)
      .sort((a, b) => (hops.get(a.id) ?? 999) - (hops.get(b.id) ?? 999));

    const safeAlly = sorted[0];
    const nearNeutral = sorted[1];
    const farNeutral = sorted[sorted.length - 1];
    expect(safeAlly && nearNeutral && farNeutral).toBeTruthy();

    const nextStates = { ...pilot.baseStates };
    for (const n of nodes) {
      nextStates[n.id] = {
        ...nextStates[n.id],
        faction: 'hostile',
        status: 'operational',
        life: makeLife({ tier: 2, pop: 1000 }),
      };
    }

    nextStates[originNode.id] = {
      ...nextStates[originNode.id],
      faction: 'allied',
      status: 'operational',
      underAttack: true,
      life: makeLife({ tier: 2, pop: 10000, happiness: 75 }),
    };
    nextStates[safeAlly.id] = {
      ...nextStates[safeAlly.id],
      faction: 'allied',
      status: 'operational',
      life: makeLife({
        tier: 1,
        pop: 8000,
        happiness: 70,
        buildings: [{ id: 'mo_khai_thac', level: 5, doneDay: null }],
      }),
    };
    nextStates[nearNeutral.id] = {
      ...nextStates[nearNeutral.id],
      faction: 'neutral',
      status: 'operational',
      life: makeLife({ tier: 2, pop: 1000 }),
    };
    nextStates[farNeutral.id] = {
      ...nextStates[farNeutral.id],
      faction: 'neutral',
      status: 'operational',
      life: makeLife({ tier: 2, pop: 1000 }),
    };

    const routed = routeBaseLeaversForDay({
      pilot: { ...pilot, baseStates: nextStates },
      originId: originNode.id,
      faction: 'allied',
      happiness: 75,
      originTransportSpeedPct: 0,
      livingLeft: 0,
      warLeft: 1000,
      day: 20,
      cfg,
    });

    const relocate = routed.transitEntries.find((e) => e.kind === 'relocate');
    const refugee = routed.transitEntries.find((e) => e.kind === 'refugee');
    expect(relocate?.to).toBe(safeAlly.id);
    expect(relocate?.count).toBe(900);
    expect(refugee?.to).toBe(nearNeutral.id);
    expect(refugee?.count).toBe(100);
  });

  it('4) dong_cua refuses refugees + reputation -1; nhan_dao accepts + reputation +1 (with loyalty delta)', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    const pilot = createInitializedPilot();
    const nodes = getMapNodes();
    const targetNode = nodes[0];
    const originNode = nodes[1];

    // Isolate targetNode as the only operational allied base so monthly rep count reflects its policy cleanly
    const baseStates = { ...pilot.baseStates };
    for (const n of nodes) {
      baseStates[n.id] = {
        ...baseStates[n.id],
        faction: 'neutral',
        status: 'operational',
        life: makeLife({ tier: 1, pop: 1000000 }), // full so no neutral redirect room
      };
    }
    baseStates[targetNode.id] = {
      ...baseStates[targetNode.id],
      faction: 'allied',
      status: 'operational',
      life: makeLife({
        tier: 2,
        pop: 2000,
        settled: 1000,
        cohorts: [1000],
        supply: 60,
        fund: 50000,
        happiness: 60,
      }),
    };

    // Case A: dong_cua refuses refugees -> leftMap, monthly tick -> reputation -1 + news
    let pDongCua: PilotAccount = {
      ...pilot,
      baseStates,
      residents: {
        transit: [
          {
            faction: 'allied',
            from: originNode.id,
            to: targetNode.id,
            count: 250,
            arriveDay: 10,
            kind: 'refugee',
          },
        ],
        reputation: { allied: 0, hostile: 0 },
      },
    };
    pDongCua = setRefugeePolicy(pDongCua, targetNode.id, 'dong_cua', cfg);
    const afterRefuse = processResidentTransitArrivals(pDongCua, 10, cfg);
    const lifeAfterRefuse = afterRefuse.baseStates[targetNode.id].life!;
    expect(lifeAfterRefuse.pop).toBe(2000);
    expect(lifeAfterRefuse.popMonth?.refugeesRefused).toBe(250);
    expect(afterRefuse.residents?.refusedMonth?.allied).toBe(250);

    const tickRefuse = runMonthlyRefugeePolicyTick(afterRefuse, 30, cfg);
    expect(tickRefuse.pilot.residents?.reputation.allied).toBe(-1);
    expect(
      tickRefuse.news.some((n) => n.kind === 'residents' && n.params?.type === 'refugees_lost')
    ).toBe(true);

    const loyaltyDongCua = getLoyaltyPct(
      tickRefuse.pilot.baseStates[targetNode.id].life!,
      targetNode.baseType,
      cfg
    );

    // Case B: nhan_dao accepts refugees, monthly tick -> reputation +1 & higher loyalty (+5 vs -5)
    let pNhanDao: PilotAccount = {
      ...pilot,
      baseStates,
      residents: {
        transit: [
          {
            faction: 'allied',
            from: originNode.id,
            to: targetNode.id,
            count: 250,
            arriveDay: 10,
            kind: 'refugee',
          },
        ],
        reputation: { allied: 0, hostile: 0 },
      },
    };
    pNhanDao = setRefugeePolicy(pNhanDao, targetNode.id, 'nhan_dao', cfg);
    const afterAccept = processResidentTransitArrivals(pNhanDao, 10, cfg);
    const lifeAfterAccept = afterAccept.baseStates[targetNode.id].life!;
    expect(lifeAfterAccept.pop).toBe(2250);
    expect(lifeAfterAccept.popMonth?.refugeesIn).toBe(250);
    expect(lifeAfterAccept.popMonth?.arrived).toBe(250);

    const tickAccept = runMonthlyRefugeePolicyTick(afterAccept, 30, cfg);
    expect(tickAccept.pilot.residents?.reputation.allied).toBe(1);
    expect(tickAccept.news).toHaveLength(0);

    const loyaltyNhanDao = getLoyaltyPct(
      tickAccept.pilot.baseStates[targetNode.id].life!,
      targetNode.baseType,
      cfg
    );
    expect(loyaltyNhanDao).toBeGreaterThan(loyaltyDongCua);
  });

  it('5) transit travel days are shorter with a Transport Hub (transportSpeedPct) and arrival enters cohorts[0] + arrived', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.buildings = true;
    const m2 = cfg.migration2!;

    // Compute real modifier from mega_transport_hub Lv 10 (atL1=5 + 9*5 = 50% transportSpeedPct)
    const noHubMods = getBaseModifiers(
      {
        baseType: 'outpost',
        tier: 5,
        traits: [],
        buildings: [],
        pop: 50000,
      },
      cfg
    );
    const withHubMods = getBaseModifiers(
      {
        baseType: 'outpost',
        tier: 5,
        traits: [],
        buildings: [{ id: 'mega_transport_hub', level: 10 }],
        pop: 50000,
      },
      cfg
    );

    const speedNoHub = noHubMods.extra.transportSpeedPct ?? 0;
    const speedWithHub = withHubMods.extra.transportSpeedPct ?? 0;
    expect(speedNoHub).toBe(0);
    expect(speedWithHub).toBeGreaterThan(0);

    const hops = 4; // 4 * 3 = 12 days without hub; with 50% hub -> ceil(12 * 0.5) = 6 days
    const daysNoHub = computeResidentTravelDays(hops, speedNoHub, m2);
    const daysWithHub = computeResidentTravelDays(hops, speedWithHub, m2);
    expect(daysNoHub).toBe(12);
    expect(daysWithHub).toBeLessThan(daysNoHub);
    expect(daysWithHub).toBe(
      Math.max(m2.minTravelDays, Math.ceil(hops * m2.daysPerHop * (1 - speedWithHub / 100)))
    );

    // End-to-end arrival lands into cohorts[0] and popMonth.arrived on arriveDay
    const pilot = createInitializedPilot();
    const nodes = getMapNodes();
    const destId = nodes[0].id;
    const fromId = nodes[1].id;
    const beforeLife = makeLife({
      tier: 2,
      pop: 4000,
      settled: 3500,
      cohorts: [500],
      settledV1Applied: true,
    });
    const transitPilot: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [destId]: {
          ...pilot.baseStates[destId],
          faction: 'allied',
          status: 'operational',
          life: beforeLife,
        },
      },
      residents: {
        transit: [
          {
            faction: 'allied',
            from: fromId,
            to: destId,
            count: 300,
            arriveDay: 10 + daysWithHub,
            kind: 'migrate',
          },
        ],
        reputation: { allied: 0, hostile: 0 },
      },
    };

    // Before arriveDay: still in transit
    const early = processResidentTransitArrivals(transitPilot, 10 + daysWithHub - 1, cfg);
    expect(early.baseStates[destId].life!.pop).toBe(4000);
    expect(early.residents!.transit).toHaveLength(1);

    // On arriveDay: arrives into cohorts[0] & popMonth.arrived
    const arrived = processResidentTransitArrivals(transitPilot, 10 + daysWithHub, cfg);
    const afterLife = arrived.baseStates[destId].life!;
    expect(afterLife.pop).toBe(4300);
    expect(afterLife.cohorts?.[0]).toBe(800);
    expect(afterLife.popMonth?.arrived).toBe(300);
    expect(afterLife.popMonth?.movedIn).toBe(300);
    expect(arrived.residents!.transit).toHaveLength(0);
  });
});
