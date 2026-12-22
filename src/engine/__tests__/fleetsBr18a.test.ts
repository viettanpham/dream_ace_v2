import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { ALLY_PILOT_POOL } from '../../data/pilots';
import type { PilotAccount } from '../../types/game';
import { initBaseLife } from '../baseLife';
import { withoutCapitalScaleConfig } from './testCapitalScaleHelper';
import { createInitialBattleState } from '../combatInit';
import {
  changeFlagship,
  getCapitalPoolView,
  getCapitalSectorIdForFaction,
  getEligibleFleetsForSector,
  getNationalFleets,
  markFleetsInBattle,
  orderMove,
  renameFleet,
  setMissionPct,
  settlePostBattleFleetLosses,
  syncCapitalFleetPoolForCapGrowth,
  tickFleetsForDay,
} from '../fleets';
import { planBattleForceCommit } from '../forceCommit';
import { neighbours } from '../frontline';
import { createDefaultAdminConfig, createFreshCampaignState } from '../migration';

function makeSeededRng(seed = 1337): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function findThreeHopPathFrom(startId: string): string[] {
  const queue: Array<{ id: string; path: string[] }> = [
    { id: startId, path: [startId] },
  ];
  const visited = new Set<string>([startId]);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.path.length === 4) {
      return cur.path;
    }
    for (const nb of neighbours(cur.id)) {
      if (visited.has(nb)) continue;
      visited.add(nb);
      queue.push({ id: nb, path: [...cur.path, nb] });
    }
  }
  throw new Error(`No 3-hop path found from ${startId}`);
}

describe('BR-18a: VSS regular fleets', () => {
  it('(a) new game -> 5 fleets x 20 at each capital, unique names, reserve 0 at MK-0; capital MK-I -> reserve +20', () => {
    const rng = makeSeededRng(42);
    const fresh = createFreshCampaignState('Commander', 'striker', rng);
    const pilot = fresh.pilot;
    const admin = fresh.adminConfig;

    const allyCapital = getCapitalSectorIdForFaction(pilot, 'ally');
    const enemyCapital = getCapitalSectorIdForFaction(pilot, 'enemy');
    expect(allyCapital).toBeTruthy();
    expect(enemyCapital).toBeTruthy();

    const allyNational = getNationalFleets(pilot.fleets?.ally);
    expect(allyNational).toHaveLength(10);
    expect(pilot.fleets?.enemy).toHaveLength(10);

    const allyNames = new Set(allyNational.map((f) => f.name));
    const enemyNames = new Set(pilot.fleets!.enemy.map((f) => f.name));
    expect(allyNames.size).toBe(10);
    expect(enemyNames.size).toBe(10);

    for (const f of allyNational) {
      expect(f.pool.ready).toBe(20);
      expect(f.status).toBe('capital');
      expect(f.locationId).toBe(allyCapital);
      expect(f.name.startsWith('VSS-')).toBe(true);
    }
    for (const f of pilot.fleets!.enemy) {
      expect(f.pool.ready).toBe(20);
      expect(f.status).toBe('capital');
      expect(f.locationId).toBe(enemyCapital);
      expect(f.name.startsWith('Void-')).toBe(true);
    }

    const allyPoolMk0 = getCapitalPoolView(pilot, 'ally', admin);
    expect(allyPoolMk0).toMatchObject({ cap: 100, inFleets: 200, reserve: 0, capitalMk: 0 });
    const enemyPoolMk0 = getCapitalPoolView(pilot, 'enemy', admin);
    expect(enemyPoolMk0).toMatchObject({ cap: 100, inFleets: 200, reserve: 0, capitalMk: 0 });

    // Upgrade allied capital to MK-I (baseLevel >= 10 and mo_rong level >= 1)
    const pilotWithLife = initBaseLife(pilot, withoutCapitalScaleConfig());
    const capState = pilotWithLife.baseStates[allyCapital!];
    const mk1Pilot: PilotAccount = {
      ...pilotWithLife,
      baseStates: {
        ...pilotWithLife.baseStates,
        [allyCapital!]: {
          ...capState,
          faction: 'allied',
          life: {
            ...capState.life!,
            buildings: [
              { id: 'mo_rong', level: 1, doneDay: null },
              { id: 'xuong_sua', level: 9, doneDay: null },
            ],
          },
        },
      },
    };
    const synced = syncCapitalFleetPoolForCapGrowth(mk1Pilot, admin.fleets);
    const allyPoolMk1 = getCapitalPoolView(synced, 'ally', admin);
    expect(allyPoolMk1).toMatchObject({ cap: 120, inFleets: 200, reserve: 0, capitalMk: 1 });
  });

  it('(b) orderMove 3 hops -> moving, eta +9 days (battleship +3 more), arrives at_base with role', () => {
    const fresh = createFreshCampaignState('Commander', 'striker', makeSeededRng(7));
    const admin = {
      ...fresh.adminConfig,
      fleets: {
        ...fresh.adminConfig.fleets!,
        speedMult: { base: 1, national: 1, commander: 1 },
      },
    };
    const allyCapital = getCapitalSectorIdForFaction(fresh.pilot, 'ally')!;
    const path = findThreeHopPathFrom(allyCapital);
    const targetSectorId = path[3];

    // Ensure every node along the 3-hop path is allied (not captured by enemy)
    const nextBaseStates = { ...fresh.pilot.baseStates };
    for (const id of path) {
      nextBaseStates[id] = {
        ...(nextBaseStates[id] ?? {
          sectorId: id,
          faction: 'allied',
          hp: 100,
          maxHp: 100,
          level: 1,
          garrison: 20,
          unlocked: true,
        }),
        faction: 'allied',
      };
    }
    let pilot: PilotAccount = {
      ...fresh.pilot,
      baseStates: nextBaseStates,
      worldClock: { ...fresh.pilot.worldClock, worldDay: 10 },
    };

    const cruiserFleet = pilot.fleets!.ally[0];
    const moveRes = orderMove(pilot, cruiserFleet.id, targetSectorId, 'patrol', 10, admin.fleets);
    expect(moveRes.ok).toBe(true);
    expect(moveRes.fleet?.status).toBe('moving');
    expect(moveRes.fleet?.etaDay).toBe(19); // 10 + 3 * 3
    expect(moveRes.fleet?.targetId).toBe(targetSectorId);
    pilot = moveRes.pilot;

    // Moving fleets cannot fight
    expect(
      getEligibleFleetsForSector(pilot, 'ally', allyCapital, admin.fleets).some(
        (f) => f.id === cruiserFleet.id
      )
    ).toBe(false);
    expect(
      getEligibleFleetsForSector(pilot, 'ally', targetSectorId, admin.fleets).some(
        (f) => f.id === cruiserFleet.id
      )
    ).toBe(false);

    // Day 18: still moving; Day 19: arrives at_base with role 'patrol'
    const day18 = tickFleetsForDay(pilot, 18, admin);
    expect(day18.fleets!.ally.find((f) => f.id === cruiserFleet.id)?.status).toBe('moving');
    const day19 = tickFleetsForDay(day18, 19, admin);
    const arrived = day19.fleets!.ally.find((f) => f.id === cruiserFleet.id)!;
    expect(arrived.status).toBe('at_base');
    expect(arrived.locationId).toBe(targetSectorId);
    expect(arrived.role).toBe('patrol');
    expect(arrived.etaDay).toBeUndefined();

    // Battleship takes +1 extra day per hop -> +3 more days (12 days total for 3 hops)
    const bsFleet = day19.fleets!.ally[1];
    const withBattleship: PilotAccount = {
      ...day19,
      fleets: {
        ...day19.fleets!,
        ally: day19.fleets!.ally.map((f) =>
          f.id === bsFleet.id ? { ...f, flagship: 'battleship' } : f
        ),
      },
    };
    const bsMove = orderMove(
      withBattleship,
      bsFleet.id,
      targetSectorId,
      'defend',
      20,
      admin.fleets
    );
    expect(bsMove.ok).toBe(true);
    expect(bsMove.fleet?.etaDay).toBe(32); // 20 + 3 * (3 + 1) = 32 (+12 days = +9 +3)
  });

  it('(c) defend battle at a base with posted fleet (20 ready, defend 100%) adds 20 fleet units within ceiling (local > fleet); own missionPct overrides base layer', () => {
    const fresh = createFreshCampaignState('Commander', 'striker', makeSeededRng(11));
    const admin = createDefaultAdminConfig();
    admin.maxUnitsPerSide = 35;
    if (admin.fleets?.commander) {
      admin.fleets.commander = { ...admin.fleets.commander, switchOn: false };
    }

    const allyCapital = getCapitalSectorIdForFaction(fresh.pilot, 'ally')!;
    const targetBaseId =
      getMapNodes().find((n) => n.id !== allyCapital && n.baseType !== 'capital')?.id ??
      neighbours(allyCapital)[0];

    const withLife = initBaseLife(fresh.pilot);
    const baseLife = withLife.baseStates[targetBaseId].life!;
    const fleetId = withLife.fleets!.ally[0].id;
    let pilot: PilotAccount = {
      ...withLife,
      baseStates: {
        ...withLife.baseStates,
        [targetBaseId]: {
          ...withLife.baseStates[targetBaseId],
          faction: 'allied',
          life: {
            ...baseLife,
            localSquad: { ready: 10, damagedUntil: [], restUntil: [] },
            garrison: { ready: 15, damagedUntil: [], restUntil: [] },
            support: { ready: 0, damagedUntil: [], restUntil: [] },
            patrolSquad: { ready: 0, damagedUntil: [], restUntil: [] },
          },
        },
      },
      fleets: {
        ...withLife.fleets!,
        ally: withLife.fleets!.ally.map((f) =>
          f.id === fleetId
            ? {
                ...f,
                status: 'at_base',
                locationId: targetBaseId,
                role: 'defend',
                pool: { ready: 20, damagedUntil: [], restUntil: [] },
                missionPct: { defend: 100, assault: 30, patrol: 30, pirate: 20 },
              }
            : f
        ),
      },
    };

    const plan1 = planBattleForceCommit({
      pilot,
      sectorId: targetBaseId,
      kind: 'defend',
      allyNonBaseCount: 1,
      adminConfig: admin,
      rng: makeSeededRng(99),
    });

    const localRow = plan1.ally.rows.find((r) => r.group === 'local');
    const fleetRow = plan1.ally.rows.find((r) => r.group === 'fleet' && r.fleetId === fleetId);
    const garrisonRow = plan1.ally.rows.find((r) => r.group === 'garrison');
    expect(localRow?.count).toBe(10);
    expect(fleetRow?.count).toBe(20);
    expect(fleetRow?.layer).toBe('fleet');
    // Ceiling 35 - 1 commander = 34 slots -> 10 local + 20 fleet + 4 garrison
    expect(garrisonRow?.count).toBe(4);
    expect(plan1.ally.rows.indexOf(localRow!)).toBeLessThan(
      plan1.ally.rows.indexOf(fleetRow!)
    );

    // Base layer override on 'fleet' defend = 10%, while fleet's own missionPct.defend = 50%
    pilot = setMissionPct(pilot, fleetId, { defend: 50 }).pilot;
    pilot = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [targetBaseId]: {
          ...pilot.baseStates[targetBaseId],
          forceCommit: {
            rows: {
              fleet: { defend: 10, assault: 10, patrol: 10, pirate: 10 },
            },
          },
        },
      },
    };
    const plan2 = planBattleForceCommit({
      pilot,
      sectorId: targetBaseId,
      kind: 'defend',
      allyNonBaseCount: 1,
      adminConfig: admin,
      rng: makeSeededRng(100),
    });
    const fleetRow2 = plan2.ally.rows.find((r) => r.group === 'fleet' && r.fleetId === fleetId);
    expect(fleetRow2?.layer).toBe('fleet');
    expect(fleetRow2?.count).toBe(10); // ceil(50% * 20) = 10, NOT 2 from base layer 10%
  });

  it('(d) fleet unit names "Phoenix_<pilot>", losses go to that fleet pool', () => {
    const fresh = createFreshCampaignState('Commander', 'striker', makeSeededRng(21));
    const admin = createDefaultAdminConfig();
    admin.maxUnitsPerSide = 30;
    if (admin.fleets?.commander) {
      admin.fleets.commander = { ...admin.fleets.commander, switchOn: false };
    }
    const allyCapital = getCapitalSectorIdForFaction(fresh.pilot, 'ally')!;
    const targetBaseId =
      getMapNodes().find((n) => n.id !== allyCapital && n.baseType !== 'capital')?.id ??
      neighbours(allyCapital)[0];

    const withLife = initBaseLife(fresh.pilot);
    const baseLife = withLife.baseStates[targetBaseId].life!;
    const fleetId = withLife.fleets!.ally[0].id;
    let pilot = renameFleet(withLife, fleetId, 'VSS-Phoenix').pilot;
    pilot = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [targetBaseId]: {
          ...pilot.baseStates[targetBaseId],
          faction: 'allied',
          life: {
            ...baseLife,
            localSquad: { ready: 0, damagedUntil: [], restUntil: [] },
            garrison: { ready: 5, damagedUntil: [], restUntil: [] },
            support: { ready: 0, damagedUntil: [], restUntil: [] },
            patrolSquad: { ready: 0, damagedUntil: [], restUntil: [] },
          },
        },
      },
      fleets: {
        ...pilot.fleets!,
        ally: pilot.fleets!.ally.map((f) =>
          f.id === fleetId
            ? {
                ...f,
                status: 'at_base',
                locationId: targetBaseId,
                role: 'defend',
                pool: { ready: 20, damagedUntil: [], restUntil: [] },
                missionPct: { defend: 100, assault: 30, patrol: 30, pirate: 20 },
              }
            : f
        ),
      },
    };

    const battle = createInitialBattleState(
      pilot,
      targetBaseId,
      makeSeededRng(55),
      null,
      admin,
      'defend'
    );

    const fleetUnits = battle.units.filter(
      (u) => u.side === 'ally' && u.forceGroup === 'fleet' && u.fleetId === fleetId
    );
    expect(fleetUnits.length).toBe(20);
    const validPilotNames = new Set(ALLY_PILOT_POOL.firstNames);
    for (const u of fleetUnits) {
      expect(u.name.startsWith('Phoenix_')).toBe(true);
      expect(validPilotNames.has(u.name.slice('Phoenix_'.length))).toBe(true);
      expect(u.garrisonFrom).toBeUndefined();
    }

    // Mark in_battle, kill 4 fleet units, settle losses -> fleet pool loses 4 to repair queue
    const inBattlePilot = markFleetsInBattle(pilot, [fleetId]);
    expect(inBattlePilot.fleets!.ally.find((f) => f.id === fleetId)?.status).toBe('in_battle');

    const killedIds = new Set(fleetUnits.slice(0, 4).map((u) => u.id));
    const endUnits = battle.units.map((u) =>
      killedIds.has(u.id) ? { ...u, alive: false, hp: 0 } : u
    );
    const settled = settlePostBattleFleetLosses(inBattlePilot, endUnits, 10, admin, [fleetId]);
    const settledFleet = settled.pilot.fleets!.ally.find((f) => f.id === fleetId)!;
    expect(settled.damagedByFleetId[fleetId]).toBe(4);
    expect(settledFleet.status).toBe('at_base');
    expect(settledFleet.pool.ready).toBe(16);
    expect(settledFleet.pool.damagedUntil).toHaveLength(4);
    // Base garrison pool was untouched by fleet losses
    expect(settled.pilot.baseStates[targetBaseId].life!.garrison.ready).toBe(5);
  });

  it('(e) changeFlagship only at the capital, 5 days', () => {
    const fresh = createFreshCampaignState('Commander', 'striker', makeSeededRng(33));
    const admin = fresh.adminConfig;
    const allyCapital = getCapitalSectorIdForFaction(fresh.pilot, 'ally')!;
    const otherBaseId =
      getMapNodes().find((n) => n.id !== allyCapital && n.baseType !== 'capital')?.id ??
      neighbours(allyCapital)[0];

    const fleetId = fresh.pilot.fleets!.ally[0].id;

    // Away from capital -> rejected
    const awayPilot: PilotAccount = {
      ...fresh.pilot,
      fleets: {
        ...fresh.pilot.fleets!,
        ally: fresh.pilot.fleets!.ally.map((f) =>
          f.id === fleetId ? { ...f, status: 'at_base', locationId: otherBaseId } : f
        ),
      },
    };
    const awayAttempt = changeFlagship(awayPilot, fleetId, 'battleship', 10, admin.fleets);
    expect(awayAttempt.ok).toBe(false);
    expect(awayAttempt.reason).toBe('must_be_at_capital');

    // At capital -> accepted, takes 5 days, fleet stays at capital meanwhile
    const startChange = changeFlagship(fresh.pilot, fleetId, 'battleship', 10, admin.fleets);
    expect(startChange.ok).toBe(true);
    expect(startChange.fleet?.status).toBe('capital');
    expect(startChange.fleet?.flagship).toBe('cruiser');
    expect(startChange.fleet?.pendingFlagship).toBe('battleship');
    expect(startChange.fleet?.flagshipChangeUntil).toBe(15);

    // Cannot move out while changing flagship
    const blockedMove = orderMove(startChange.pilot, fleetId, otherBaseId, 'defend', 11, admin.fleets);
    expect(blockedMove.ok).toBe(false);
    expect(blockedMove.reason).toBe('changing_flagship');

    // Day 14: still cruiser; Day 15: completed -> battleship
    const day14 = tickFleetsForDay(startChange.pilot, 14, admin);
    expect(day14.fleets!.ally.find((f) => f.id === fleetId)?.flagship).toBe('cruiser');
    const day15 = tickFleetsForDay(day14, 15, admin);
    const doneFleet = day15.fleets!.ally.find((f) => f.id === fleetId)!;
    expect(doneFleet.flagship).toBe('battleship');
    expect(doneFleet.flagshipChangeUntil).toBeUndefined();
    expect(doneFleet.pendingFlagship).toBeUndefined();
  });
});
