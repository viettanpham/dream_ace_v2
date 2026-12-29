import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';
import { neighbours } from '../frontline';
import {
  applyFleetEventBattleOutcome,
  computeAllInAttackPlan,
  computeFleetEventPirateBattleSize,
  DEFAULT_PIRATE_SEASON_ROW,
  deleteFleetEventRow,
  duplicateFleetEventRow,
  findEligibleCentresForFleetEventRow,
  getFleetEventPirateSpawnMult,
  runFleetEventsForDay,
  spawnFleetEventFromRow,
} from '../fleetEvents';
import { computeConvoyDailyAmbushChancePct } from '../supplyConvoys';
import { computeMonthlyTradeRoutes } from '../tradeRoutes';
import { getTangVienStacks, recordTangVienBattleOutcome } from '../baseBuffs';
import { createInitialBattleState } from '../combatInit';
import { BOSS_STUN_RESIST_ID } from '../stunConfig';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeState, PilotAccount, SupplyConvoy } from '../../types/game';

function makeSeededRng(seed = 12345): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 100,
    supply: 80,
    security: 60000,
    score: 20,
    fund: 50000,
    garrison: { ready: 12, damagedUntil: [] },
    support: { ready: 4, damagedUntil: [] },
    traits: [],
    buildings: [],
    lastUpdateDay: 0,
    ...overrides,
  };
}

function makeFreshPilot(): { pilot: PilotAccount; adminConfig: ReturnType<typeof createDefaultAdminConfig> } {
  const fresh = createFreshCampaignState('Cmdr', 'striker');
  const nextStates: PilotAccount['baseStates'] = { ...fresh.pilot.baseStates };
  for (const node of getMapNodes()) {
    const prev = nextStates[node.id];
    if (!prev) continue;
    nextStates[node.id] = {
      ...prev,
      life: prev.life ?? makeLife(),
    };
  }
  return {
    pilot: { ...fresh.pilot, baseStates: nextStates },
    adminConfig: createDefaultAdminConfig(),
  };
}

describe('EVENT2-B1: Fleet Events & Pirate Season', () => {
  it('1) spawns Pirate Season on medium-or-worse base, enforces non-overlapping 2-hop areas, formats banner, and supports duplicate/delete rows', () => {
    const { pilot, adminConfig } = makeFreshPilot();
    const nodes = getMapNodes();
    const centreId = nodes[0].id;

    // Duplicate & delete admin rows
    const baseLen = adminConfig.fleetEvents!.rows.length;
    const duped = duplicateFleetEventRow(adminConfig.fleetEvents!.rows, 'mua_cuop_bien');
    expect(duped.length).toBe(baseLen + 1);
    const deleted = deleteFleetEventRow(duped, duped[duped.length - 1].id);
    expect(deleted.length).toBe(baseLen);

    // Set centre base security to dangerous (score 65 -> nguy_hiem), others safe (score 10)
    const nextStates = { ...pilot.baseStates };
    for (const n of nodes) {
      const st = nextStates[n.id];
      if (!st?.life) continue;
      nextStates[n.id] = {
        ...st,
        life: { ...st.life, score: n.id === centreId ? 65 : 10 },
      };
    }
    const p1: PilotAccount = { ...pilot, baseStates: nextStates };
    const eligible = findEligibleCentresForFleetEventRow(
      p1,
      DEFAULT_PIRATE_SEASON_ROW,
      adminConfig
    );
    expect(eligible).toContain(centreId);

    const spawn1 = spawnFleetEventFromRow(
      p1,
      DEFAULT_PIRATE_SEASON_ROW,
      centreId,
      10,
      adminConfig,
      makeSeededRng(7)
    );
    expect(spawn1.ok).toBe(true);
    expect(spawn1.event).toBeDefined();
    expect(spawn1.event!.areaIds).toContain(centreId);
    expect(spawn1.event!.endDay).toBe(55); // 10 + 45

    // Banner emitted to worldNews with formatted leader/fleet/count/bases
    const news = spawn1.pilot.worldNews?.find((w) => w.kind === 'fleet_event');
    expect(news).toBeDefined();
    expect(String(news?.params?.banner ?? '')).toContain(spawn1.event!.leaderName);
    expect(String(news?.params?.banner ?? '')).toContain(spawn1.event!.fleetName);

    // Attempting to spawn on an overlapping neighbour must fail
    const adj = neighbours(centreId)[0];
    if (adj) {
      const overlap = spawnFleetEventFromRow(
        spawn1.pilot,
        DEFAULT_PIRATE_SEASON_ROW,
        adj,
        11,
        adminConfig,
        makeSeededRng(9)
      );
      expect(overlap.ok).toBe(false);
      expect(overlap.reason).toBe('area_overlap');
    }
  });

  it('2) applies area effects: pirate spawn x2, battle size capped by base*2/pool/50, trade x50%, convoy ambush +20%, tangVien paused', () => {
    const { pilot, adminConfig } = makeFreshPilot();
    const nodes = getMapNodes();
    const hubA = nodes[0].id;
    const adjB = neighbours(hubA)[0];
    expect(adjB).toBeTruthy();

    // Make hubA & adjB allied operational with hubA as trade hub
    const nextStates = { ...pilot.baseStates };
    for (const id of [hubA, adjB]) {
      const st = nextStates[id];
      if (!st?.life) continue;
      nextStates[id] = {
        ...st,
        faction: 'allied',
        status: 'operational',
        life: {
          ...st.life,
          score: 50,
          buildings: [
            ...(st.life.buildings ?? []),
            { id: 'tram_thuong_mai', level: 1, doneDay: 0, prebuilt: false },
          ],
        },
        tangVien: { stacks: { hostile: 2 }, monthLog: [] },
      };
    }
    const basePilot: PilotAccount = { ...pilot, baseStates: nextStates };

    const tradeBefore = computeMonthlyTradeRoutes({
      preTickBaseStates: basePilot.baseStates,
      month: 2,
      baseLifeCfg: adminConfig.baseLife,
      fleetEvents: basePilot.fleetEvents,
      fleetEventsCfg: adminConfig.fleetEvents,
    });
    const spawned = spawnFleetEventFromRow(
      basePilot,
      DEFAULT_PIRATE_SEASON_ROW,
      hubA,
      5,
      adminConfig,
      makeSeededRng(3),
      { poolOverride: 15 }
    );
    expect(spawned.ok).toBe(true);
    const pEv = spawned.pilot;

    // Pirate spawn mult x2 in area
    expect(getFleetEventPirateSpawnMult(pEv, hubA, adminConfig.fleetEvents)).toBe(2);

    // Pirate battle size capped by cap*baseSize (baseSize=4 -> cap 8), pool (15), 50
    const bSize = computeFleetEventPirateBattleSize(
      pEv,
      hubA,
      4,
      adminConfig.fleetEvents,
      () => 0.99
    );
    expect(bSize).not.toBeNull();
    expect(bSize!.enemySize).toBe(8);

    // Convoy ambush chance gets +20% bonus inside event area
    const dummyConvoy: SupplyConvoy = {
      id: 'convoy_test_1',
      faction: 'allied',
      fromSectorId: hubA,
      toSectorId: adjB,
      path: [hubA, adjB],
      currentStepIndex: 0,
      startDay: 5,
      arrivalDay: 8,
      totalDays: 3,
      cargo: 40,
      cargoInitial: 40,
      cargoValueCr: 200,
      status: 'in_transit',
    };
    const ambushWithout = computeConvoyDailyAmbushChancePct(
      basePilot,
      dummyConvoy,
      adminConfig
    );
    const ambushWith = computeConvoyDailyAmbushChancePct(
      pEv,
      dummyConvoy,
      adminConfig
    );
    expect(ambushWith - ambushWithout).toBe(20);

    // Trade income multiplied by 50%
    const tradeAfter = computeMonthlyTradeRoutes({
      preTickBaseStates: pEv.baseStates,
      month: 2,
      baseLifeCfg: adminConfig.baseLife,
      fleetEvents: pEv.fleetEvents,
      fleetEventsCfg: adminConfig.fleetEvents,
    });
    if (tradeBefore.allied.totalCredits > 0) {
      expect(tradeAfter.allied.totalCredits).toBeLessThan(tradeBefore.allied.totalCredits);
      expect(tradeAfter.allied.totalCredits).toBe(
        Math.round(tradeBefore.allied.totalCredits * 0.5)
      );
    }

    // Tăng viện paused inside event area (getTangVienStacks returns 0 & recordTangVienBattleOutcome no-op)
    expect(getTangVienStacks(basePilot, hubA, 'hostile', adminConfig.baseBuffs, adminConfig.fleetEvents)).toBe(2);
    expect(getTangVienStacks(pEv, hubA, 'hostile', adminConfig.baseBuffs, adminConfig.fleetEvents)).toBe(0);
    const afterTvBattle = recordTangVienBattleOutcome(
      pEv,
      hubA,
      { winnerSide: 'hostile', loserSide: 'allied', source: 'player', day: 6 },
      adminConfig.baseBuffs,
      adminConfig.fleetEvents
    );
    expect(afterTvBattle.baseStates[hubA].tangVien?.stacks.hostile).toBe(2);
  });

  it('3) updates pool on win (-floor(killed*50%)) and loss (+floor(allyDestroyed*50%) capped at poolMax)', () => {
    const { pilot, adminConfig } = makeFreshPilot();
    const centreId = getMapNodes()[0].id;
    const spawned = spawnFleetEventFromRow(
      pilot,
      DEFAULT_PIRATE_SEASON_ROW,
      centreId,
      1,
      adminConfig,
      makeSeededRng(11),
      { poolOverride: 40 }
    );
    const evId = spawned.event!.id;
    expect(spawned.event!.poolMax).toBe(80);

    // Win with 11 killed -> floor(11 * 0.5) = 5 -> pool 35
    const afterWin = applyFleetEventBattleOutcome(
      spawned.pilot,
      evId,
      { won: true, enemyKilled: 11, allyDestroyed: 1 },
      2,
      adminConfig
    );
    expect(afterWin.updatedEvent?.pool).toBe(35);

    // Loss with 200 ally destroyed -> capped at poolMax (80)
    const afterLoss = applyFleetEventBattleOutcome(
      afterWin.pilot,
      evId,
      { won: false, enemyKilled: 0, allyDestroyed: 200 },
      3,
      adminConfig
    );
    expect(afterLoss.updatedEvent?.pool).toBe(80);
  });

  it('4) posts sao_huyet at pool <= 10 with boss (Lv+3, HP x2, 10 stun stacks), carries over HP, and ends on kill with x5 reward', () => {
    const { pilot, adminConfig } = makeFreshPilot();
    const centreId = getMapNodes()[0].id;
    const spawned = spawnFleetEventFromRow(
      pilot,
      DEFAULT_PIRATE_SEASON_ROW,
      centreId,
      1,
      adminConfig,
      makeSeededRng(21),
      { poolOverride: 14 }
    );
    const evId = spawned.event!.id;

    // Win killing 10 -> pool drops 14 - 5 = 9 <= 10 -> sao_huyet mission created
    const afterDrop = applyFleetEventBattleOutcome(
      spawned.pilot,
      evId,
      { won: true, enemyKilled: 10, allyDestroyed: 0 },
      2,
      adminConfig
    );
    const evNow = afterDrop.updatedEvent!;
    expect(evNow.pool).toBe(9);
    expect(evNow.finalMissionId).toBeTruthy();

    const mission = Object.values(afterDrop.pilot.baseStates)
      .flatMap((bs) => bs?.life?.missions ?? [])
      .find((m) => m.id === evNow.finalMissionId);
    expect(mission?.kind).toBe('sao_huyet');
    expect(mission?.rewardMult).toBe(5);

    // Start battle -> leader has isBoss, 10 stun stacks, HP 100%
    const b1 = createInitialBattleState(
      afterDrop.pilot,
      centreId,
      makeSeededRng(5),
      null,
      adminConfig,
      'mission',
      mission!.id,
      mission!.rewardMult
    );
    const leader1 = b1.units.find((u) => u.side === 'enemy' && u.fleetEventId === evId);
    expect(leader1).toBeDefined();
    expect(leader1!.isBoss).toBe(true);
    expect(
      leader1!.statuses.find((s) => s.registryId === BOSS_STUN_RESIST_ID)?.stacks
    ).toBe(10);

    // Partial fight (loss with leader at 62% HP) -> HP carried over
    const afterPartial = applyFleetEventBattleOutcome(
      afterDrop.pilot,
      evId,
      { won: false, enemyKilled: 2, allyDestroyed: 4, leaderHpPctAfter: 62, leaderKilled: false },
      3,
      adminConfig
    );
    expect(afterPartial.eventEnded).toBe(false);
    expect(afterPartial.updatedEvent?.leaderHpPct).toBe(62);

    const b2 = createInitialBattleState(
      afterPartial.pilot,
      centreId,
      makeSeededRng(5),
      null,
      adminConfig,
      'mission',
      mission!.id,
      mission!.rewardMult
    );
    const leader2 = b2.units.find((u) => u.side === 'enemy' && u.fleetEventId === evId)!;
    expect(Math.round((leader2.hp / leader2.derived.maxHp) * 100)).toBe(62);

    // Kill leader -> event ends, rewardMult = 5, mission removed
    const afterKill = applyFleetEventBattleOutcome(
      afterPartial.pilot,
      evId,
      { won: true, enemyKilled: 9, allyDestroyed: 0, leaderHpPctAfter: 0, leaderKilled: true },
      4,
      adminConfig
    );
    expect(afterKill.eventEnded).toBe(true);
    expect(afterKill.rewardMult).toBe(5);
    expect(afterKill.pilot.fleetEvents?.active.length).toBe(0);
    const missionLeft = Object.values(afterKill.pilot.baseStates)
      .flatMap((bs) => bs?.life?.missions ?? [])
      .find((m) => m.id === evNow.finalMissionId);
    expect(missionLeft).toBeUndefined();
  });

  it('5) expires Pirate Season when duration ends with no reward and clears its mission', () => {
    const { pilot, adminConfig } = makeFreshPilot();
    const centreId = getMapNodes()[0].id;
    const spawned = spawnFleetEventFromRow(
      pilot,
      DEFAULT_PIRATE_SEASON_ROW,
      centreId,
      10,
      adminConfig,
      makeSeededRng(33),
      { poolOverride: 8 }
    );
    expect(spawned.event!.finalMissionId).toBeTruthy();

    const expired = runFleetEventsForDay(
      spawned.pilot,
      55, // startDay 10 + durationDays 45
      adminConfig,
      () => 0.99
    );
    expect(expired.endedIds).toContain(spawned.event!.id);
    expect(expired.pilot.fleetEvents?.active.length).toBe(0);
    expect(expired.pilot.credits).toBe(spawned.pilot.credits);
    const missionLeft = Object.values(expired.pilot.baseStates)
      .flatMap((bs) => bs?.life?.missions ?? [])
      .find((m) => m.id === spawned.event!.finalMissionId);
    expect(missionLeft).toBeUndefined();
  });

  it('6) allInAttack gathers launching base ready GEAR + adjacent own assault rows up to 50 and defender answers min(pool, 50)', () => {
    const { pilot, adminConfig } = makeFreshPilot();
    const nodes = getMapNodes();
    const launchId = nodes[0].id;
    const adjList = neighbours(launchId);
    expect(adjList.length).toBeGreaterThan(0);
    const adjId = adjList[0];

    const nextStates = { ...pilot.baseStates };
    if (nextStates[launchId]?.life) {
      nextStates[launchId] = {
        ...nextStates[launchId],
        faction: 'allied',
        status: 'operational',
        life: {
          ...nextStates[launchId].life!,
          garrison: { ...nextStates[launchId].life!.garrison, ready: 35 },
        },
      };
    }
    if (nextStates[adjId]?.life) {
      nextStates[adjId] = {
        ...nextStates[adjId],
        faction: 'allied',
        status: 'operational',
        life: {
          ...nextStates[adjId].life!,
          garrison: { ...nextStates[adjId].life!.garrison, ready: 30 },
        },
      };
    }
    const pReady: PilotAccount = { ...pilot, baseStates: nextStates };
    const spawned = spawnFleetEventFromRow(
      pReady,
      DEFAULT_PIRATE_SEASON_ROW,
      launchId,
      1,
      adminConfig,
      makeSeededRng(42),
      { poolOverride: 75 }
    );
    const evId = spawned.event!.id;

    const plan = computeAllInAttackPlan(
      spawned.pilot,
      evId,
      launchId,
      adminConfig
    );
    expect(plan.ok).toBe(true);
    expect(plan.launchingReady).toBe(35);
    expect(plan.adjacentAssault).toBeGreaterThan(0);
    // 35 + adjacentAssault >= 50 -> capped at 50; defender answers min(75, 50) = 50
    expect(plan.allySize).toBeLessThanOrEqual(50);
    expect(plan.enemySize).toBe(50);

    // Verify store action allInAttack launches a real BattleState
    useGameStore.setState({
      pilot: spawned.pilot,
      adminConfig,
      battle: null,
      screen: 'HANGAR',
    });
    const res = useGameStore.getState().allInAttack(evId, launchId);
    expect(res.ok).toBe(true);
    const battle = useGameStore.getState().battle;
    expect(battle).not.toBeNull();
    expect(battle?.isAllIn).toBe(true);
    expect(battle?.fleetEventId).toBe(evId);
    expect(battle?.units.filter((u) => u.side === 'enemy').length).toBe(50);
  });
});
