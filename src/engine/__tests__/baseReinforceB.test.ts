import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { getBaseGarrisonCap } from '../baseEconomy';
import { initBaseLife } from '../baseLife';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import {
  applyStationedReinforcementLosses,
  getBaseReinforcementsView,
  getMapHopDistance,
  tickBaseReinforcementsForDay,
} from '../baseReinforce';
import { getChiVienKeepThreshold } from '../chiVien';
import { getSectorFaction, neighbours } from '../frontline';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';
import { expireInbox } from '../nationInbox';
import { sanitizeNationConfig } from '../nationConfig';
import type { AdminConfig, PilotAccount } from '../../types/game';

function makeFreshPilot(day = 10): {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
} {
  const fresh = createFreshCampaignState('Commander');
  const adminConfig = createDefaultAdminConfig();
  const basePilot = initBaseLife(fresh.pilot);
  return {
    pilot: {
      ...basePilot,
      worldClock: {
        ...basePilot.worldClock,
        worldDay: day,
      },
    },
    adminConfig,
  };
}

function findAlliedPairWithinHops(pilot: PilotAccount, maxHops = 2): {
  targetId: string;
  neighbourId: string;
  hops: number;
} {
  const nodes = getMapNodes().filter(
    (n) => getSectorFaction(pilot, n.id) === 'allied' && n.baseType !== 'capital'
  );
  for (const t of nodes) {
    for (const n of nodes) {
      if (t.id === n.id) continue;
      const hops = getMapHopDistance(n.id, t.id);
      if (hops >= 1 && hops <= maxHops) {
        return { targetId: t.id, neighbourId: n.id, hops };
      }
    }
  }
  // Fallback: any allied base + its allied neighbour
  const allAllied = getMapNodes().filter(
    (n) => getSectorFaction(pilot, n.id) === 'allied'
  );
  const t = allAllied[allAllied.length - 1];
  const nId = neighbours(t.id).find((id) => getSectorFaction(pilot, id) === 'allied') ?? allAllied[0].id;
  return {
    targetId: t.id,
    neighbourId: nId,
    hops: Math.max(1, getMapHopDistance(nId, t.id)),
  };
}

function makeAllBasesCalmAndFull(
  pilot: PilotAccount,
  alliedIds: string[] = ['aegis_relay', 'border_outpost', 'veridian_colony']
): PilotAccount {
  const alliedSet = new Set(alliedIds);
  const nextBaseStates = { ...pilot.baseStates };
  for (const node of getMapNodes()) {
    const bs = nextBaseStates[node.id];
    if (!bs?.life) continue;
    const cap = getBaseGarrisonCap(bs.life, node.baseType, DEFAULT_BASE_LIFE_CONFIG);
    nextBaseStates[node.id] = {
      ...bs,
      faction: alliedSet.has(node.id) ? 'allied' : 'hostile',
      underAttack: false,
      life: {
        ...bs.life,
        security: 10,
        garrison: {
          ...bs.life.garrison,
          ready: Math.max(cap, 10),
        },
      },
    };
  }
  return { ...pilot, baseStates: nextBaseStates };
}

describe('TASK FX-CV-FREE-ALL PART B — Base Reinforcement Requests', () => {
  it('1) tense base (under raid / Nguy hiểm / low ready) asks and receives reinforcement from calm neighbour with log', () => {
    const { pilot: raw, adminConfig } = makeFreshPilot(10);
    let pilot = makeAllBasesCalmAndFull(raw);
    const { targetId, neighbourId, hops } = findAlliedPairWithinHops(pilot, 2);

    // Put target under raid with low garrison
    const targetBs = pilot.baseStates[targetId];
    pilot = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [targetId]: {
          ...targetBs,
          underAttack: true,
          life: {
            ...targetBs.life!,
            garrison: {
              ...targetBs.life!.garrison,
              ready: 1,
            },
          },
        },
      },
    };

    const res = tickBaseReinforcementsForDay(pilot, 10, adminConfig);
    expect(res.dispatched.length).toBeGreaterThan(0);
    const lot = res.dispatched.find((l) => l.toSectorId === targetId);
    expect(lot).toBeDefined();
    expect(lot!.status).toBe('in_transit');
    expect(lot!.arriveDay).toBeGreaterThanOrEqual(10 + Math.min(1, hops));
    expect(
      res.news.some(
        (n) => n.kind === 'base_reinforce' && n.sectorId === targetId
      )
    ).toBe(true);
    void neighbourId;
  });

  it('2) neighbour gives ONLY spare above chiVien keep reserve, and tense neighbour refuses', () => {
    const { pilot: raw, adminConfig } = makeFreshPilot(15);
    let pilot = makeAllBasesCalmAndFull(raw);
    const { targetId, neighbourId } = findAlliedPairWithinHops(pilot, 2);
    const nNode = getMapNodes().find((n) => n.id === neighbourId)!;

    // Make EVERY other allied base tense/empty EXCEPT neighbourId which has keep + 2 spare
    const nextStates = { ...pilot.baseStates };
    for (const node of getMapNodes()) {
      const bs = nextStates[node.id];
      if (!bs?.life) continue;
      if (node.id === targetId) {
        nextStates[node.id] = {
          ...bs,
          underAttack: true,
          life: {
            ...bs.life,
            garrison: { ...bs.life.garrison, ready: 0 },
          },
        };
      } else if (node.id === neighbourId) {
        const keep = getChiVienKeepThreshold(
          bs.life,
          nNode.baseType,
          DEFAULT_BASE_LIFE_CONFIG
        );
        const exactStart = Math.ceil(keep) + 2;
        nextStates[node.id] = {
          ...bs,
          underAttack: false,
          life: {
            ...bs.life,
            security: 10,
            garrison: { ...bs.life.garrison, ready: exactStart },
          },
        };
      } else if (getSectorFaction(pilot, node.id) === 'allied') {
        // Tense -> must refuse
        nextStates[node.id] = {
          ...bs,
          underAttack: false,
          life: {
            ...bs.life,
            security: 85, // Nguy hiểm cao -> tense!
            garrison: { ...bs.life.garrison, ready: 20 },
          },
        };
      }
    }
    pilot = { ...pilot, baseStates: nextStates };

    const keepBefore = getChiVienKeepThreshold(
      pilot.baseStates[neighbourId].life!,
      nNode.baseType,
      DEFAULT_BASE_LIFE_CONFIG
    );
    const startReady = pilot.baseStates[neighbourId].life!.garrison.ready;
    const expectedMaxSpare = Math.max(0, Math.floor(startReady - keepBefore));

    const res = tickBaseReinforcementsForDay(pilot, 15, adminConfig);
    const lotsToTarget = res.dispatched.filter((l) => l.toSectorId === targetId);
    // Only neighbourId should have sent (all other allied bases are tense)
    expect(lotsToTarget.every((l) => l.fromSectorId === neighbourId)).toBe(true);
    const sentFromNeighbour = lotsToTarget.reduce((s, l) => s + l.count, 0);
    expect(sentFromNeighbour).toBeLessThanOrEqual(expectedMaxSpare);
    expect(sentFromNeighbour).toBeGreaterThan(0);
    expect(
      res.pilot.baseStates[neighbourId].life!.garrison.ready
    ).toBeGreaterThanOrEqual(Math.floor(keepBefore));
  });

  it('3) when still short, allied base creates nation inbox reinforce_request and council auto-approves on timeout', () => {
    const { pilot: raw, adminConfig } = makeFreshPilot(20);
    let pilot = makeAllBasesCalmAndFull(raw, ['aegis_relay', 'border_outpost', 'iron_citadel']);
    const capitalNode = getMapNodes().find(
      (n) => n.baseType === 'capital' && getSectorFaction(pilot, n.id) === 'allied'
    )!;
    // Pick a non-capital allied base
    const targetNode = getMapNodes().find(
      (n) => n.id !== capitalNode.id && getSectorFaction(pilot, n.id) === 'allied'
    )!;

    // Make all non-capital allied bases empty/tense except target needs help; give capital plenty of spare GEAR
    // Set maxHops: 0 so neighbours cannot cover it -> escalates to capital inbox!
    const cfg: AdminConfig = {
      ...adminConfig,
      baseReinforce: {
        ...adminConfig.baseReinforce!,
        enabled: true,
        maxHops: 0,
      },
    };
    const nextStates = { ...pilot.baseStates };
    nextStates[targetNode.id] = {
      ...nextStates[targetNode.id],
      underAttack: true,
      life: {
        ...nextStates[targetNode.id].life!,
        garrison: { ...nextStates[targetNode.id].life!.garrison, ready: 0 },
      },
    };
    nextStates[capitalNode.id] = {
      ...nextStates[capitalNode.id],
      underAttack: false,
      life: {
        ...nextStates[capitalNode.id].life!,
        security: 5,
        garrison: { ...nextStates[capitalNode.id].life!.garrison, ready: 50 },
      },
    };
    pilot = { ...pilot, baseStates: nextStates };

    const tickRes = tickBaseReinforcementsForDay(pilot, 20, cfg);
    expect(tickRes.inboxCreated).toBeGreaterThanOrEqual(1);
    const reqItem = (tickRes.pilot.nationInbox?.items ?? []).find(
      (i) => i.kind === 'reinforce_request' && i.sectorId === targetNode.id
    );
    expect(reqItem).toBeDefined();
    expect(reqItem!.status).toBe('open');
    expect(reqItem!.councilPick).toBe('approve');

    const capReadyBefore = tickRes.pilot.baseStates[capitalNode.id].life!.garrison.ready;
    // Advance past deadline -> expireInbox auto-approves via council
    const expRes = expireInbox(
      tickRes.pilot,
      reqItem!.deadlineDay + 1,
      sanitizeNationConfig(cfg.nation),
      DEFAULT_BASE_LIFE_CONFIG
    );
    expect(expRes.resolvedIds).toContain(reqItem!.id);
    expect(expRes.pilot.baseStates[capitalNode.id].life!.garrison.ready).toBeLessThan(
      capReadyBefore
    );
    const rfView = getBaseReinforcementsView(expRes.pilot, targetNode.id, 'allied');
    expect(rfView.incomingTotal).toBeGreaterThan(0);
  });

  it('4) stationed GEAR return to source after stayDays and battle losses persist by source', () => {
    const { pilot: raw, adminConfig } = makeFreshPilot(30);
    let pilot = makeAllBasesCalmAndFull(raw);
    const { targetId, neighbourId } = findAlliedPairWithinHops(pilot, 2);

    // Seed a 5-GEAR reinforcement lot from neighbourId -> targetId (arrive day 32, depart day 42)
    const startNeighbourReady = 10;
    pilot = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [neighbourId]: {
          ...pilot.baseStates[neighbourId],
          life: {
            ...pilot.baseStates[neighbourId].life!,
            garrison: {
              ...pilot.baseStates[neighbourId].life!.garrison,
              ready: startNeighbourReady,
            },
          },
        },
      },
      baseReinforcements: [
        {
          id: 'brf_test_1',
          fromSectorId: neighbourId,
          toSectorId: targetId,
          faction: 'allied',
          sourceKind: 'base',
          count: 5,
          originalCount: 5,
          sentDay: 30,
          arriveDay: 32,
          departDay: 42,
          status: 'in_transit',
        },
      ],
    };

    const disabledNewReqCfg: AdminConfig = {
      ...adminConfig,
      baseReinforce: { ...adminConfig.baseReinforce!, enabled: false },
    };

    // Day 32: arrives -> stationed
    const arrived = tickBaseReinforcementsForDay(pilot, 32, disabledNewReqCfg);
    const viewAt32 = getBaseReinforcementsView(arrived.pilot, targetId, 'allied');
    expect(viewAt32.stationedTotal).toBe(5);
    expect(viewAt32.incomingTotal).toBe(0);

    // Battle causes 2 losses on stationed reinforcements
    const afterBattle = applyStationedReinforcementLosses(
      arrived.pilot,
      targetId,
      'allied',
      2
    );
    expect(afterBattle.absorbedLosses).toBe(2);
    expect(
      getBaseReinforcementsView(afterBattle.pilot, targetId, 'allied').stationedTotal
    ).toBe(3);

    // Day 42 (after stayDays = 10): only surviving 3 GEAR return to neighbourId!
    const returned = tickBaseReinforcementsForDay(
      afterBattle.pilot,
      42,
      disabledNewReqCfg
    );
    expect(returned.returned.length).toBe(1);
    expect(returned.returned[0].count).toBe(3);
    expect(
      returned.pilot.baseStates[neighbourId].life!.garrison.ready
    ).toBe(startNeighbourReady + 3);
    expect(
      getBaseReinforcementsView(returned.pilot, targetId, 'allied').stationedTotal
    ).toBe(0);
  });
});
