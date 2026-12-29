import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { getSectorFaction, neighbours } from '../frontline';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';
import { getBaseSiege } from '../baseSiege';
import {
  computeConvoyDailyAmbushChancePct,
  getActiveSupplyConvoys,
  resolveConvoyAmbushResult,
  resolveConvoyInterceptWin,
  runSupplyConvoysForDay,
  spawnSupplyConvoyForBase,
} from '../supplyConvoys';
import { isTradeHub } from '../tradeRoutes';
import {
  DEFAULT_STORYTELLER_CONFIG,
  launchWorldOpForFaction,
  resolveCounterAttackMissionWin,
  runStorytellerForDay,
  triggerCounterAttackReaction,
} from '../worldOps';
import type { BaseLifeState, PilotAccount } from '../../types/game';

const DEFAULT_ADMIN_CONFIG = createDefaultAdminConfig();

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 100,
    supply: 80,
    security: 60000,
    score: 40,
    fund: 50000,
    garrison: { ready: 12, damagedUntil: [] },
    support: { ready: 4, damagedUntil: [] },
    traits: [],
    buildings: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

function findFrontierPair(pilot: PilotAccount): { alliedId: string; hostileId: string } {
  for (const node of getMapNodes()) {
    if (getSectorFaction(pilot, node.id) !== 'allied') continue;
    for (const nb of neighbours(node.id)) {
      if (getSectorFaction(pilot, nb) === 'hostile') {
        return { alliedId: node.id, hostileId: nb };
      }
    }
  }
  throw new Error('No frontier pair found');
}

function makeBasePilot(): PilotAccount {
  const base = createFreshCampaignState('Pilot', 'striker').pilot;
  const nextBaseStates = { ...base.baseStates };
  for (const node of getMapNodes()) {
    const st = nextBaseStates[node.id];
    if (!st) continue;
    nextBaseStates[node.id] = {
      ...st,
      status: 'operational',
      life: makeLife(st.life ?? {}),
    };
  }
  return {
    ...base,
    baseStates: nextBaseStates,
  };
}

describe('EVENT2-A: Counter-attack (phan_cong) and Supply Convoys (doan_tiep_te)', () => {
  it('1. phan_cong reaction triggers at 40% on repelled raid, creates VSS board mission (3d, x1.5) and mirrors hostile raid with forceCount', () => {
    const pilot = makeBasePilot();
    const { alliedId, hostileId } = findFrontierPair(pilot);

    // High roll (0.9 >= 0.4) -> no reaction
    const missed = triggerCounterAttackReaction(
      pilot,
      'allied',
      alliedId,
      hostileId,
      10,
      DEFAULT_ADMIN_CONFIG,
      () => 0.9
    );
    expect(missed.ok).toBe(false);

    // Low roll (0.1 < 0.4) -> VSS counter-attack op against hostileId
    const hit = triggerCounterAttackReaction(
      pilot,
      'allied',
      alliedId,
      hostileId,
      10,
      DEFAULT_ADMIN_CONFIG,
      () => 0.1
    );
    expect(hit.ok).toBe(true);
    expect(hit.op?.kind).toBe('phan_cong');
    expect(hit.op?.targetId).toBe(hostileId);
    expect(hit.op?.endDay).toBe(13); // 3 days
    expect((hit.op?.forceCount ?? 0)).toBeGreaterThan(0);

    const missionBaseId = hit.op?.counterBaseId ?? alliedId;
    const mission = hit.pilot.baseStates[missionBaseId]?.life?.missions?.find(
      (m) => m.kind === 'phan_cong' && m.opId === hit.op?.id
    );
    expect(mission).toBeDefined();
    expect(mission?.expiresDay).toBe(13);
    expect(mission?.rewardMult).toBe(1.5);
    expect(mission?.forceCount).toBe(hit.op?.forceCount);

    // Hostile mirrors with a raid on our base showing raidForceCount
    const enemyCounter = triggerCounterAttackReaction(
      pilot,
      'hostile',
      hostileId,
      alliedId,
      10,
      DEFAULT_ADMIN_CONFIG,
      () => 0.1
    );
    expect(enemyCounter.ok).toBe(true);
    const raidedAllied = enemyCounter.pilot.baseStates[alliedId];
    expect(raidedAllied.underAttack).toBe(true);
    expect(raidedAllied.raidFromWorldOp).toBe(true);
    expect((raidedAllied.raidForceCount ?? 0)).toBeGreaterThan(0);
  });

  it('2. phan_cong victory deals 25% of target max siege HP (shield first), and expiry auto-resolves by force comparison', () => {
    const pilot = makeBasePilot();
    const { alliedId, hostileId } = findFrontierPair(pilot);
    const targetNode = getMapNodes().find((n) => n.id === hostileId)!;

    // Seed target with partial shield so 25% maxHp damage hits shield first then overflows into HP
    const initSiege = getBaseSiege(
      pilot.baseStates[hostileId],
      targetNode.baseType,
      DEFAULT_ADMIN_CONFIG.baseSiege,
      DEFAULT_ADMIN_CONFIG.baseLife,
      DEFAULT_ADMIN_CONFIG.baseTypes,
      targetNode.baseTypeVariant
    );
    const expectedDmg = Math.round(initSiege.maxHp * 0.25);
    const partialShield = Math.max(1, Math.floor(expectedDmg * 0.4));
    const seededPilot: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [hostileId]: {
          ...pilot.baseStates[hostileId],
          siegeShield: partialShield,
          siegeHp: initSiege.maxHp,
          life: makeLife({ garrison: { ready: 2, damagedUntil: [] } }),
        },
        [alliedId]: {
          ...pilot.baseStates[alliedId],
          life: makeLife({ garrison: { ready: 30, damagedUntil: [] } }),
        },
      },
    };

    const launched = launchWorldOpForFaction(
      seededPilot,
      'allied',
      'phan_cong',
      hostileId,
      20,
      DEFAULT_ADMIN_CONFIG,
      () => 0.1,
      { free: true, skipQuietCheck: true }
    );
    expect(launched.ok).toBe(true);
    const opId = launched.op!.id;

    // Path A: Direct victory resolution
    const winRes = resolveCounterAttackMissionWin(
      launched.pilot,
      opId,
      21,
      DEFAULT_ADMIN_CONFIG
    );
    expect(winRes.applied).toBe(true);
    expect(winRes.siegeResult?.shieldAfter).toBe(0);
    expect(winRes.siegeResult?.hpAfter).toBe(
      Math.max(1, initSiege.maxHp - (expectedDmg - partialShield))
    );

    // Path B: Unanswered expiry on day 23 auto-resolves and damages target
    const afterExpiry = runStorytellerForDay(
      launched.pilot,
      23,
      DEFAULT_ADMIN_CONFIG,
      () => 0.99
    );
    expect(afterExpiry.pilot.baseStates[hostileId].siegeShield).toBe(0);
    expect(afterExpiry.pilot.baseStates[hostileId].siegeHp).toBe(
      Math.max(1, initSiege.maxHp - (expectedDmg - partialShield))
    );
  });

  it('3. doan_tiep_te spawns from nearest hub when supply < 40, receiver pays what it can, travels hops x 3 days, and delivers supply + news', () => {
    let pilot = makeBasePilot();
    const lifeCfg = DEFAULT_ADMIN_CONFIG.baseLife!;

    // Pick two connected allied bases: designate one as trade hub (tram_thuong_mai) and one as low-supply receiver
    const alliedNodes = getMapNodes().filter(
      (n) => getSectorFaction(pilot, n.id) === 'allied'
    );
    const hubNode =
      alliedNodes.find((n) =>
        isTradeHub({ baseType: n.baseType, life: pilot.baseStates?.[n.id]?.life }, lifeCfg.trade)
      ) ?? alliedNodes[0];
    expect(hubNode).toBeDefined();
    const targetId = neighbours(hubNode.id)[0];
    expect(targetId).toBeDefined();
    pilot = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [hubNode.id]: {
          ...pilot.baseStates[hubNode.id],
          faction: 'allied',
          status: 'operational',
          life: makeLife({
            supply: 80,
            score: 5,
            buildings: [{ id: 'tram_thuong_mai', level: 1, doneDay: null }],
          }),
        },
        [targetId]: {
          ...pilot.baseStates[targetId],
          faction: 'allied',
          status: 'operational',
          life: makeLife({ supply: 20, fund: 50000, score: 5 }),
        },
      },
    };
    const fundBefore = 50000;
    pilot = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [targetId]: {
          ...pilot.baseStates[targetId],
          life: makeLife({ supply: 20, fund: fundBefore, score: 5 }), // very safe -> 0% ambush
        },
      },
    };
    // Make all allied bases very safe so convoy arrives cleanly without ambush
    for (const n of getMapNodes()) {
      if (getSectorFaction(pilot, n.id) === 'allied' && n.id !== targetId) {
        pilot.baseStates[n.id] = {
          ...pilot.baseStates[n.id],
          life: makeLife({
            ...(pilot.baseStates[n.id]?.life ?? {}),
            supply: 80,
            score: 5,
          }),
        };
      }
    }

    const spawned = spawnSupplyConvoyForBase(pilot, targetId, 1, DEFAULT_ADMIN_CONFIG);
    expect(spawned.convoy).toBeDefined();
    const convoy = spawned.convoy!;
    expect(convoy.cargo).toBe(60); // 80 - 20
    expect(convoy.totalDays).toBe((convoy.path.length - 1) * 3);
    expect(convoy.arrivalDay).toBe(1 + convoy.totalDays);
    expect(spawned.pilot.baseStates[targetId].life!.fund).toBeLessThan(fundBefore);

    // Advance to arrival day -> supply delivered + news emitted
    const arrived = runSupplyConvoysForDay(
      spawned.pilot,
      convoy.arrivalDay,
      DEFAULT_ADMIN_CONFIG,
      () => 0.99
    );
    expect(arrived.pilot.baseStates[targetId].life!.supply).toBe(80);
    expect(
      arrived.news.some(
        (n) => n.kind === 'convoy' && n.params?.phase === 'arrived' && n.sectorId === targetId
      )
    ).toBe(true);
  });

  it('4. Daily ambush scales by security band + pirate bonus, chan_doan_tiep_te (cost 80) forces ambush -> ho_tong mission (2d), loss cuts cargo 50%', () => {
    let pilot = makeBasePilot();
    const alliedNodes = getMapNodes().filter(
      (n) => getSectorFaction(pilot, n.id) === 'allied'
    );
    const hubNode = alliedNodes[0];
    const lowBaseId = neighbours(hubNode.id)[0];
    pilot = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [hubNode.id]: {
          ...pilot.baseStates[hubNode.id],
          faction: 'allied',
          status: 'operational',
          life: makeLife({
            supply: 80,
            score: 65,
            buildings: [{ id: 'tram_thuong_mai', level: 1, doneDay: null }],
          }),
        },
        [lowBaseId]: {
          ...pilot.baseStates[lowBaseId],
          faction: 'allied',
          status: 'operational',
          life: makeLife({ supply: 20, fund: 50000, score: 65 }), // dangerous = 15%
        },
      },
    };
    const spawned = spawnSupplyConvoyForBase(pilot, lowBaseId, 5, DEFAULT_ADMIN_CONFIG);
    const convoy = spawned.convoy!;
    const curSector = convoy.path[0];
    let p2: PilotAccount = {
      ...spawned.pilot,
      baseStates: {
        ...spawned.pilot.baseStates,
        [curSector]: {
          ...spawned.pilot.baseStates[curSector],
          life: makeLife({ score: 65 }), // dangerous -> 15%
        },
      },
    };

    expect(computeConvoyDailyAmbushChancePct(p2, convoy, DEFAULT_ADMIN_CONFIG)).toBe(15);

    // Add active pirate incident on curSector -> +20% = 35%
    p2 = {
      ...p2,
      pirateIncidents: [
        {
          id: 'pir_test_1',
          nodeId: curSector,
          size: 4,
          createdMonth: 1,
          expiresMonth: 3,
        },
      ],
    };
    expect(computeConvoyDailyAmbushChancePct(p2, convoy, DEFAULT_ADMIN_CONFIG)).toBe(35);

    // Enemy storyteller op chan_doan_tiep_te (cost 80) forces ambush on allied convoy
    const row = DEFAULT_STORYTELLER_CONFIG.ops.find((o) => o.id === 'chan_doan_tiep_te');
    expect(row?.cost).toBe(80);

    const forced = launchWorldOpForFaction(
      p2,
      'hostile',
      'chan_doan_tiep_te',
      convoy.id,
      6,
      DEFAULT_ADMIN_CONFIG,
      () => 0.5,
      { free: true, skipQuietCheck: true }
    );
    expect(forced.ok).toBe(true);
    const ambushed = getActiveSupplyConvoys(forced.pilot, 'allied').find(
      (c) => c.id === convoy.id
    );
    expect(ambushed?.status).toBe('ambushed');
    expect(ambushed?.ambushExpiresDay).toBe(8); // 6 + 2 days
    const ambushBase = ambushed!.ambushBaseId!;
    const hoTongMission = forced.pilot.baseStates[ambushBase]?.life?.missions?.find(
      (m) => m.kind === 'ho_tong' && m.convoyId === convoy.id
    );
    expect(hoTongMission).toBeDefined();
    expect(hoTongMission?.expiresDay).toBe(8);

    // Losing ambush cuts cargo by 50%
    const lostRes = resolveConvoyAmbushResult(
      forced.pilot,
      convoy.id,
      false,
      7,
      DEFAULT_ADMIN_CONFIG
    );
    expect(lostRes.resolved).toBe(true);
    expect(lostRes.convoy?.cargo).toBe(30); // 60 * 0.5
    expect(lostRes.convoy?.status).toBe('in_transit');
  });

  it('5. Enemy convoy passing next to our base with intel >= 1 spawns chan_doan_dich; win cuts enemy cargo 50% and grants 30% value in CR', () => {
    let pilot = makeBasePilot();
    const { alliedId, hostileId } = findFrontierPair(pilot);
    const lifeCfg = DEFAULT_ADMIN_CONFIG.baseLife!;

    // Make sure hostile has a trade hub reachable to hostileId
    const hostileHub = getMapNodes().find(
      (n) =>
        n.id !== hostileId &&
        getSectorFaction(pilot, n.id) === 'hostile' &&
        isTradeHub({ baseType: n.baseType, life: pilot.baseStates?.[n.id]?.life }, lifeCfg.trade)
    );
    expect(hostileHub).toBeDefined();

    pilot = {
      ...pilot,
      credits: 1000,
      baseStates: {
        ...pilot.baseStates,
        [hostileId]: {
          ...pilot.baseStates[hostileId],
          life: makeLife({ supply: 20, fund: 50000, intelUntil: 50 }),
        },
      },
    };
    const spawned = spawnSupplyConvoyForBase(pilot, hostileId, 1, DEFAULT_ADMIN_CONFIG);
    expect(spawned.convoy).toBeDefined();
    const enemyConvoy = spawned.convoy!;
    // Place enemy convoy at hostileId (which is adjacent to alliedId and has intel >= 1)
    const atFrontier: PilotAccount = {
      ...spawned.pilot,
      supplyConvoys: (spawned.pilot.supplyConvoys ?? []).map((c) =>
        c.id === enemyConvoy.id
          ? {
              ...c,
              path: [hostileId, enemyConvoy.fromSectorId],
              currentStepIndex: 0,
              startDay: 1,
              arrivalDay: 10,
              totalDays: 9,
            }
          : c
      ),
    };

    const ticked = runSupplyConvoysForDay(
      atFrontier,
      2,
      DEFAULT_ADMIN_CONFIG,
      () => 0.99
    );

    // Adjacent allied base receives chan_doan_dich mission
    let interceptMissionId: string | undefined;
    for (const nb of neighbours(hostileId)) {
      if (getSectorFaction(ticked.pilot, nb) !== 'allied') continue;
      const found = ticked.pilot.baseStates[nb]?.life?.missions?.find(
        (m) => m.kind === 'chan_doan_dich' && m.convoyId === enemyConvoy.id
      );
      if (found) {
        interceptMissionId = found.id;
        break;
      }
    }
    expect(interceptMissionId).toBeDefined();
    void alliedId;

    const creditsBefore = ticked.pilot.credits;
    const expectedLoot = Math.round(enemyConvoy.cargoValueCr * 0.3);
    const interceptWin = resolveConvoyInterceptWin(
      ticked.pilot,
      enemyConvoy.id,
      interceptMissionId,
      2,
      DEFAULT_ADMIN_CONFIG
    );
    expect(interceptWin.intercepted).toBe(true);
    expect(interceptWin.creditLoot).toBe(expectedLoot);
    expect(interceptWin.pilot.credits).toBe(creditsBefore + expectedLoot);
    expect(interceptWin.convoy?.cargo).toBe(enemyConvoy.cargo * 0.5);
  });
});
