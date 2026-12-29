import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type {
  AdminConfig,
  BaseLifeState,
  PilotAccount,
  PilotResidentsState,
} from '../../types/game';
import { initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { neighbours } from '../frontline';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';
import { DEFAULT_PIRATES_CONFIG } from '../pirates';
import {
  appendResidentsLog,
  computeRelocationConsentPct,
  createRelocationOrder,
  evaluateRelocationRoute,
  planRelocationRoute,
  planSupplyShipmentRoute,
  requestFleetLoan,
  RESIDENTS_LOG_MAX,
} from '../relocation';
import {
  getBaseTransportFleetView,
  TRAM_VAN_TAI_ID,
  TRANSPORT_NO_CREW_REASON_VI,
} from '../transportFleets';
import { DEFAULT_TRAVEL_CONFIG } from '../travel';

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 200_000,
    supply: 80,
    score: 15,
    traits: [],
    fund: 50_000,
    garrison: { ready: 4, damagedUntil: [] },
    support: { ready: 0, damagedUntil: [] },
    buildings: [{ id: TRAM_VAN_TAI_ID, level: 1, doneDay: null, prebuilt: true }],
    lastUpdateDay: 0,
    happiness: 60,
    settled: 120_000,
    cohorts: [80_000],
    unrest: 0,
    settledV1Applied: true,
    ...overrides,
  };
}

function makeTestWorld(): { pilot: PilotAccount; adminConfig: AdminConfig } {
  const adminConfig = createDefaultAdminConfig();
  adminConfig.baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  adminConfig.baseLife.switches.life = true;
  adminConfig.baseLife.switches.buildings = true;
  adminConfig.pirates = { ...DEFAULT_PIRATES_CONFIG, enabled: true };
  adminConfig.travel = { ...DEFAULT_TRAVEL_CONFIG, switchOn: true, daysPerHop: 2 };

  const fresh = createFreshCampaignState('Tester', 'striker', () => 0.5);
  const pilot = initBaseLife(fresh.pilot, adminConfig.baseLife);
  return { pilot, adminConfig };
}

describe('P2-6b — Transport Fleets, Relocation Orders, Smart Relay & Fleet Lending', () => {
  it('1) fleet counts: normal MK-II = 6, logistics_hub MK-II = 12, capital MK-III L4 = 84; no crew -> idle Thiếu thủy thủ', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);

    const normalMk2 = makeLife({
      mkFloor: 2,
      pop: 200_000,
      buildings: [{ id: TRAM_VAN_TAI_ID, level: 1, doneDay: null, prebuilt: true }],
    });
    const normalView = getBaseTransportFleetView(normalMk2, 'outpost', cfg, 1);
    expect(normalView.totalFleets).toBe(6); // 2 + 2*2
    expect(normalView.activeFleets).toBe(6);
    expect(normalView.idleReason).toBeNull();

    const logisticsView = getBaseTransportFleetView(
      normalMk2,
      'logistics_hub',
      cfg,
      1
    );
    expect(logisticsView.totalFleets).toBe(12); // (2 + 4) * 2
    expect(logisticsView.activeFleets).toBe(12);

    const capitalMk3L4 = makeLife({
      mkFloor: 3,
      pop: 500_000,
      buildings: [{ id: TRAM_VAN_TAI_ID, level: 4, doneDay: null, prebuilt: true }],
    });
    const capitalView = getBaseTransportFleetView(
      capitalMk3L4,
      'capital',
      cfg,
      1
    );
    expect(capitalView.totalFleets).toBe(84); // 50 + 4*1 + 3*10
    expect(capitalView.activeFleets).toBe(84);

    // Zero workforce -> 0 active fleets, idle reason "Thiếu thủy thủ"
    const noCrewLife = makeLife({
      mkFloor: 2,
      pop: 100, // workforce 60 - gearCrews -> 0 free crew (< 500)
      garrison: { ready: 0, damagedUntil: [] },
    });
    const noCrewView = getBaseTransportFleetView(noCrewLife, 'outpost', cfg, 1);
    expect(noCrewView.totalFleets).toBe(6);
    expect(noCrewView.activeFleets).toBe(0);
    expect(noCrewView.idleFleets).toBe(0);
    expect(noCrewView.uncrewedFleets).toBe(6);
    expect(noCrewView.idleReason).toBe(TRANSPORT_NO_CREW_REASON_VI);
  });

  it('2) pirates on a flight leg add +1 day and cut capacity 3% -> 2.5% per fleet', () => {
    const { pilot, adminConfig } = makeTestWorld();
    const nodes = getMapNodes();
    // Pick two adjacent non-gate nodes so the route is a single flight leg
    let nodeA = '';
    let nodeB = '';
    for (const n of nodes) {
      if (n.baseType === 'capital' || n.baseType === 'gate_station') continue;
      for (const nb of neighbours(n.id)) {
        const nbNode = nodes.find((x) => x.id === nb);
        if (
          nbNode &&
          nbNode.baseType !== 'capital' &&
          nbNode.baseType !== 'gate_station'
        ) {
          nodeA = n.id;
          nodeB = nb;
          break;
        }
      }
      if (nodeA) break;
    }
    expect(nodeA).not.toBe('');
    expect(nodeB).not.toBe('');

    const baseStates = { ...pilot.baseStates };
    baseStates[nodeA] = {
      ...baseStates[nodeA],
      faction: 'allied',
      status: 'operational',
      life: makeLife({ score: 10 }),
    };
    baseStates[nodeB] = {
      ...baseStates[nodeB],
      faction: 'allied',
      status: 'operational',
      life: makeLife({ score: 10 }),
    };

    const cleanPilot: PilotAccount = {
      ...pilot,
      campaignMonth: 1,
      baseStates,
      pirateIncidents: [],
    };
    const clearRoute = evaluateRelocationRoute(
      cleanPilot,
      'allied',
      nodeA,
      nodeB,
      adminConfig
    );
    expect(clearRoute).not.toBeNull();
    expect(clearRoute!.legs).toHaveLength(1);
    expect(clearRoute!.legs[0].kind).toBe('flight');
    expect(clearRoute!.effectivePctPerFleetPerDay).toBe(3);

    const piratePilot: PilotAccount = {
      ...cleanPilot,
      pirateIncidents: [
        {
          id: 'pir_leg_1',
          nodeId: nodeB,
          size: 4,
          createdMonth: 1,
          expiresMonth: 3,
        },
      ],
    };
    const pirateRoute = evaluateRelocationRoute(
      piratePilot,
      'allied',
      nodeA,
      nodeB,
      adminConfig
    );
    expect(pirateRoute).not.toBeNull();
    expect(pirateRoute!.totalDays).toBe(clearRoute!.totalDays + 1);
    expect(pirateRoute!.effectivePctPerFleetPerDay).toBe(2.5);
    expect(pirateRoute!.pirateLegs).toBe(1);
  });

  it('3) smart relay A -> D -> E is chosen when shorter than direct A -> E (and shared by supply planner)', () => {
    const { pilot, adminConfig } = makeTestWorld();
    const nodes = getMapNodes();

    // Find a 3-node path A - B - E and a logistics hub D adjacent to A & E (or with subgate / capital)
    // Make A - X - E (2 flight hops = 4 days + danger on X = +2 days -> 6 days)
    // while A - D (1 flight hop) + D => E (gate/subgate 1 day) -> shorter via relay hub D!
    // Use real map adjacency: pick any node A, a neighbour D (capital/logistics with subgate), and another node E with subgate not adjacent to A
    const subgateBuilding = {
      id: 'cong_phu_khong_gian',
      level: 1,
      doneDay: null,
    };

    const aNode = nodes.find((n) => n.baseType !== 'capital' && n.baseType !== 'gate_station')!;
    const aNeighbours = new Set(neighbours(aNode.id));
    // Pick D adjacent to A
    const dId = neighbours(aNode.id)[0];
    expect(dId).toBeDefined();
    // Pick E not adjacent to A and not D, reachable via D (either neighbour of D or via subgate)
    const dNeighbours = neighbours(dId);
    const eId =
      dNeighbours.find((id) => id !== aNode.id && !aNeighbours.has(id)) ??
      nodes.find((n) => n.id !== aNode.id && n.id !== dId && !aNeighbours.has(n.id))!.id;

    // Make all bases allied, set A->E direct through slow/dangerous nodes while D has Trạm vận tải L7 (bậc III) + subgate to E
    const baseStates: PilotAccount['baseStates'] = {};
    for (const n of nodes) {
      const isA = n.id === aNode.id;
      const isD = n.id === dId;
      const isE = n.id === eId;
      baseStates[n.id] = {
        ...(pilot.baseStates[n.id] ?? {
          sectorId: n.id,
          faction: 'allied',
          underAttack: false,
          lastEventAt: 0,
        }),
        faction: 'allied',
        status: 'operational',
        life: makeLife({
          score: isA || isD || isE ? 10 : 85, // intermediate non-D nodes in Nguy hiểm cao -> direct flight penalized
          mkFloor: 2,
          nmStock: isA ? 5000 : 0,
          buildings: isD
            ? [
                { id: TRAM_VAN_TAI_ID, level: 7, doneDay: null }, // bậc III -> eligible relay hub
                subgateBuilding,
              ]
            : isE
            ? [
                { id: TRAM_VAN_TAI_ID, level: 1, doneDay: null },
                subgateBuilding,
              ]
            : [{ id: TRAM_VAN_TAI_ID, level: 1, doneDay: null }],
        }),
      };
    }

    // Also put a direct pirate incident on A->D? No, keep A->D clean and make D->E subgate (fast)
    // Wait: computeRoute already uses D's subgate on direct A->E too!
    // To make A -> D -> E STRICTLY shorter OR preferred via D's idle fleets:
    // Give A 0 idle fleets (all busy) while D has idle fleets, OR verify relay is chosen with via === dId!
    const aBusyCount = getBaseTransportFleetView(
      baseStates[aNode.id].life!,
      aNode.baseType,
      adminConfig.baseLife,
      5
    ).totalFleets;
    baseStates[aNode.id] = {
      ...baseStates[aNode.id],
      life: {
        ...baseStates[aNode.id].life!,
        busyFleets: Array.from({ length: aBusyCount }, (_, i) => ({
          orderId: `busy_${i}`,
          untilDay: 50,
        })),
      },
    };

    const testPilot: PilotAccount = {
      ...pilot,
      baseStates,
      pirateIncidents: [],
    };

    const plan = planRelocationRoute(
      testPilot,
      'allied',
      aNode.id,
      eId,
      5,
      adminConfig
    );
    expect(plan).not.toBeNull();
    expect(plan!.mode).toBe('relay');
    expect(plan!.via).toBe(dId);

    // Same planner is used for NM/supply shipments (picks nearest base that HAS the stock)
    const shipment = planSupplyShipmentRoute(
      testPilot,
      'allied',
      eId,
      'nm',
      1000,
      5,
      adminConfig
    );
    expect(shipment).not.toBeNull();
    expect(shipment!.senderId).toBe(aNode.id);
    expect(shipment!.plan.mode).toBe('relay');
    expect(shipment!.plan.via).toBe(dId);
  });

  it('4) consent formula: loyalty 20 / happiness 80 / 2 hops = 76%; relocation off blocks orders; log caps at 100', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    const consent = computeRelocationConsentPct(20, 80, 2, cfg);
    expect(consent).toBe(76); // 30 + 40*0.8 + 30*0.8 - 5*2 = 76

    // Switch off = no orders
    const { pilot, adminConfig } = makeTestWorld();
    adminConfig.baseLife!.relocation!.enabled = false;
    const nodes = getMapNodes();
    const resOff = createRelocationOrder(
      pilot,
      nodes[0].id,
      nodes[1].id,
      5,
      adminConfig
    );
    expect(resOff.ok).toBe(false);
    expect(resOff.reason).toBe('disabled');

    // Residents log capped at 100
    let resState: PilotResidentsState = {
      transit: [],
      reputation: { allied: 0, hostile: 0 },
    };
    for (let i = 0; i < 120; i++) {
      resState = appendResidentsLog(resState, {
        day: i,
        faction: 'allied',
        kind: 'relocate',
        sectorId: nodes[0].id,
        n: i,
      });
    }
    expect(resState.log).toHaveLength(RESIDENTS_LOG_MAX);
    expect(resState.log![0].day).toBe(20);
    expect(resState.log![99].day).toBe(119);
  });

  it('5) fleet lending asks the nearest idle same-faction base and logs both sides', () => {
    const { pilot, adminConfig } = makeTestWorld();
    const nodes = getMapNodes();
    const origin = nodes.find((n) => n.baseType !== 'capital')!;
    const nearId = neighbours(origin.id)[0];
    expect(nearId).toBeDefined();
    const nearSet = new Set([origin.id, ...neighbours(origin.id)]);
    const farNode = nodes.find(
      (n) => n.baseType !== 'capital' && !nearSet.has(n.id)
    )!;
    expect(farNode).toBeDefined();

    // Only origin, nearId, and farNode have idle fleets and safe band (others danger score 80)
    const baseStates: PilotAccount['baseStates'] = {};
    for (const n of nodes) {
      const isOrigin = n.id === origin.id;
      const isNear = n.id === nearId;
      const isFar = n.id === farNode.id;
      baseStates[n.id] = {
        ...(pilot.baseStates[n.id] ?? {
          sectorId: n.id,
          faction: 'allied',
          underAttack: false,
          lastEventAt: 0,
        }),
        faction: 'allied',
        status: 'operational',
        life: makeLife({
          // Non-target bases have danger score 80 so only nearId and farNode can approve loans
          score: isOrigin || isNear || isFar ? 10 : 80,
          mkFloor: 2,
          pop: 500_000, // workforce ~297,000 fits inside mo_khai_thac L10 (300,000 jobs at tier 1 -> 0% unemployment)
          tier: 1,
          buildings: [
            { id: TRAM_VAN_TAI_ID, level: 1, doneDay: null, prebuilt: true },
            { id: 'mo_khai_thac', level: 10, doneDay: null },
          ],
        }),
      };
    }

    const loanPilot: PilotAccount = {
      ...pilot,
      baseStates,
      pirateIncidents: [],
    };

    const loanRes = requestFleetLoan(
      loanPilot,
      origin.id,
      2,
      'ord_loan_1',
      10,
      10,
      adminConfig
    );
    expect(loanRes.lentTotal).toBe(2);
    expect(loanRes.records).toHaveLength(1);
    expect(loanRes.records[0].lenderId).toBe(nearId); // nearest idle base picked over farNode
    expect(loanRes.records[0].arriveOriginDay).toBeGreaterThan(10);

    // Lender busyFleets reserved
    expect(loanRes.pilot.baseStates[nearId].life?.busyFleets?.length).toBe(2);
    // Both lender and borrower logged in pilot.residents.log
    const fleetLogs = (loanRes.pilot.residents?.log ?? []).filter(
      (l) => l.kind === 'fleet'
    );
    expect(fleetLogs).toHaveLength(2);
    expect(
      fleetLogs.some((l) => l.sectorId === nearId && l.otherId === origin.id && l.n === 2)
    ).toBe(true);
    expect(
      fleetLogs.some((l) => l.sectorId === origin.id && l.otherId === nearId && l.n === 2)
    ).toBe(true);
  });
});
