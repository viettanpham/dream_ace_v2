import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { AdminConfig, Fleet, PilotAccount } from '../../types/game';
import {
  assignFleetLeader,
  computeBattleAdmiralPlan,
  createInitialPilotAdmiralsState,
  LEGENDARY_ADMIRALS,
} from '../admirals';
import { createInitialBattleState } from '../combatInit';
import { initBaseLife } from '../baseLife';
import {
  DEFAULT_FLEET_MISSION_PCT,
  getCapitalSectorIdForFaction,
  orderMove,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
  tickFleetsForDayWithEvents,
} from '../fleets';
import { createFreshCampaignState, CURRENT_SAVE_VERSION } from '../migration';
import {
  appointSecretary,
  computeSecretaryTravelHours,
  DEFAULT_SECRETARIES_CONFIG,
  dismissSecretary,
  getHighestActiveSecretaryForFleet,
  getSecretaryLevelDef,
  setSecretaryPosting,
} from '../secretaries';
import { createTaskForce, previewTaskForce } from '../taskForces';
import { computeRoute } from '../travel';

function makeCmdrFleet(
  id: string,
  name: string,
  locationId: string,
  ready: number,
  opts?: {
    status?: Fleet['status'];
    role?: Fleet['role'];
    admiralId?: string | null;
    vices?: (string | null)[];
    officers?: (string | null)[];
  }
): Fleet {
  return {
    id,
    name,
    faction: 'ally',
    kind: 'commander',
    maxGear: Math.max(30, ready),
    flagship: 'cruiser',
    role: opts?.role ?? 'defend',
    status: opts?.status ?? 'at_base',
    locationId,
    pool: { ready, damagedUntil: [], restUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: false,
    admiralId: opts?.admiralId ?? null,
    command: {
      vices: opts?.vices ?? [null, null],
      officers: opts?.officers ?? [null, null],
      reserve: [],
    },
  };
}

function makeFixture(): {
  pilot: PilotAccount;
  admin: AdminConfig;
  capitalId: string;
  allyIds: string[];
} {
  const fresh = createFreshCampaignState();
  const fleetsCfg = sanitizeFleetsConfig({
    switchOn: true,
    commander: sanitizeCommanderFleetsConfig({
      switchOn: true,
      escortMin: 0,
    }),
  });
  const admin: AdminConfig = {
    ...fresh.adminConfig,
    fleets: fleetsCfg,
  };
  let pilot: PilotAccount = {
    ...fresh.pilot,
    worldClock: {
      ...(fresh.pilot.worldClock ?? {
        worldDay: 10,
        lastTickAt: null,
        speedMode: 'normal',
        secondsPerDay: 300,
        paused: false,
      }),
      worldDay: 10,
    },
  };
  pilot = initBaseLife(pilot, admin.baseLife, undefined, 'sec-test-seed', 0);

  const capitalId = getCapitalSectorIdForFaction(pilot, 'ally') ?? 'iron_citadel';
  const nextBaseStates = { ...pilot.baseStates };
  for (const sid of [
    capitalId,
    'veridian_colony',
    'border_outpost',
    'aegis_relay',
    'vanguard_shipyard',
  ]) {
    if (nextBaseStates[sid]) {
      nextBaseStates[sid] = {
        ...nextBaseStates[sid],
        faction: 'allied',
        underAttack: false,
      };
    }
  }
  pilot = { ...pilot, baseStates: nextBaseStates };
  const nodes = getMapNodes();
  const allyIds = nodes
    .filter((n) => pilot.baseStates?.[n.id]?.faction === 'allied' && n.id !== capitalId)
    .map((n) => n.id);

  // Pick legendary admirals that have straightforward always-on battle effects
  const capA = LEGENDARY_ADMIRALS[0].id;
  const viceA = LEGENDARY_ADMIRALS[1].id;
  const capB = LEGENDARY_ADMIRALS[2].id;
  const viceB = LEGENDARY_ADMIRALS[3].id;

  const admState = createInitialPilotAdmiralsState();
  admState.legendary[capA] = { fleetId: 'cmdr_a' };
  admState.legendary[viceA] = { fleetId: 'cmdr_a' };
  admState.legendary[capB] = { fleetId: 'cmdr_b' };
  admState.legendary[viceB] = { fleetId: 'cmdr_b' };
  admState.recruits.push({
    id: 'rec_off_1',
    name: 'Officer One',
    faction: 'ally',
    classId: LEGENDARY_ADMIRALS[0].classId,
    fleetId: 'cmdr_a',
  });

  const fleetA = makeCmdrFleet('cmdr_a', 'VSS Alpha', capitalId, 12, {
    status: 'capital',
    admiralId: capA,
    vices: [viceA, null],
    officers: ['rec_off_1', null],
  });
  const fleetB = makeCmdrFleet('cmdr_b', 'VSS Beta', capitalId, 12, {
    status: 'capital',
    admiralId: capB,
    vices: [viceB, null],
  });

  pilot = {
    ...pilot,
    admirals: admState,
    fleets: {
      ...pilot.fleets!,
      ally: [fleetA, fleetB],
    },
  };

  return { pilot, admin, capitalId, allyIds };
}

describe('SEC-ALL PART A — Secretaries engine', () => {
  it('1. trip examples 48h -> 30h, 24h -> 6h, 10h -> 1h for L3 and fractional arrival in fleets', () => {
    expect(CURRENT_SAVE_VERSION).toBe(16);
    const l3 = getSecretaryLevelDef('L3', DEFAULT_SECRETARIES_CONFIG);
    expect(l3.nameVi).toBe('Thư ký Commander');

    const t48 = computeSecretaryTravelHours(48, l3);
    expect(t48.finalHours).toBe(30);
    expect(t48.savedHours).toBe(18);

    const t24 = computeSecretaryTravelHours(24, l3);
    expect(t24.finalHours).toBe(6);
    expect(t24.savedHours).toBe(18);

    const t10 = computeSecretaryTravelHours(10, l3);
    expect(t10.finalHours).toBe(1);
    expect(t10.savedHours).toBe(9);

    // Real fleet move: find an allied base with route >= 2 days (48h)
    const { pilot, admin, capitalId, allyIds } = makeFixture();
    const fleetA = pilot.fleets!.ally[0];
    const target2d =
      allyIds.find((sid) => {
        const r = computeRoute(pilot, 'ally', capitalId, sid, fleetA, admin);
        return r && r.totalDays === 2;
      }) ??
      allyIds.find((sid) => {
        const r = computeRoute(pilot, 'ally', capitalId, sid, fleetA, admin);
        return r && r.totalDays >= 1;
      });
    expect(target2d).toBeTruthy();

    const routeBase = computeRoute(
      pilot,
      'ally',
      capitalId,
      target2d!,
      fleetA,
      admin
    )!;
    const baseHours = routeBase.totalDays * 24;
    const expectedCalc = computeSecretaryTravelHours(baseHours, l3);

    // Without secretary: trip uses integer days, no etaWorldDay
    const movePlain = orderMove(
      pilot,
      'cmdr_a',
      target2d!,
      'defend',
      10,
      admin.fleets,
      { adminConfig: admin }
    );
    expect(movePlain.ok).toBe(true);
    expect(movePlain.fleet?.etaWorldDay).toBeUndefined();
    expect(movePlain.fleet?.etaDay).toBe(10 + routeBase.totalDays);

    // With L3 secretary: trip uses hours and arrives at exact etaWorldDay
    const app = appointSecretary(pilot, fleetA.admiralId!, 'L3', admin, 10);
    expect(app.ok).toBe(true);
    const moveSec = orderMove(
      app.pilot,
      'cmdr_a',
      target2d!,
      'defend',
      10,
      admin.fleets,
      { adminConfig: admin }
    );
    expect(moveSec.ok).toBe(true);
    expect(moveSec.fleet?.travelTotalHours).toBe(expectedCalc.finalHours);
    expect(moveSec.fleet?.travelSavedHours).toBe(expectedCalc.savedHours);
    expect(moveSec.fleet?.etaWorldDay).toBeCloseTo(
      10 + expectedCalc.finalHours / 24,
      6
    );

    // Still moving 1 hour before ETA, arrives at exact ETA
    const beforeEta = tickFleetsForDayWithEvents(
      moveSec.pilot,
      10 + (expectedCalc.finalHours - 0.5) / 24,
      admin
    ).pilot;
    expect(
      beforeEta.fleets!.ally.find((f) => f.id === 'cmdr_a')?.status
    ).toBe('moving');

    const atEta = tickFleetsForDayWithEvents(
      beforeEta,
      10 + expectedCalc.finalHours / 24,
      admin
    ).pilot;
    const arrivedFleet = atEta.fleets!.ally.find((f) => f.id === 'cmdr_a')!;
    expect(arrivedFleet.status).toBe('at_base');
    expect(arrivedFleet.locationId).toBe(target2d);
    expect(arrivedFleet.etaWorldDay).toBeUndefined();
  });

  it('2. highest secretary only counts in the same fleet and the same task force', () => {
    const { pilot, admin, capitalId, allyIds } = makeFixture();
    const fleetA = pilot.fleets!.ally[0];
    const fleetB = pilot.fleets!.ally[1];
    const capA = fleetA.admiralId!;
    const viceA = fleetA.command!.vices[0]!;
    const capB = fleetB.admiralId!;

    // Appoint L3 on captain of fleetA and L2 on vice of fleetA
    let cur = appointSecretary(pilot, capA, 'L3', admin, 10).pilot;
    cur = appointSecretary(cur, viceA, 'L2', admin, 10).pilot;

    const highestFleet = getHighestActiveSecretaryForFleet(
      cur,
      cur.fleets!.ally[0],
      admin,
      10
    );
    expect(highestFleet?.levelDef.id).toBe('L3');

    // Compare battle plan with L3 only vs L3 + L2 in same fleet: must be identical
    const planL3Only = computeBattleAdmiralPlan({
      pilot: appointSecretary(pilot, capA, 'L3', admin, 10).pilot,
      sectorId: capitalId,
      battleKind: 'defend',
      isPirateBattle: false,
      allyFleetIds: ['cmdr_a'],
      enemyFleetIds: [],
      adminConfig: admin,
    });
    const planL3AndL2 = computeBattleAdmiralPlan({
      pilot: cur,
      sectorId: capitalId,
      battleKind: 'defend',
      isPirateBattle: false,
      allyFleetIds: ['cmdr_a'],
      enemyFleetIds: [],
      adminConfig: admin,
    });
    expect(planL3AndL2.allyFleetEffects.cmdr_a).toEqual(
      planL3Only.allyFleetEffects.cmdr_a
    );

    // Same task force: fleetA has L3, fleetB has L2 -> previewTaskForce uses only L3
    const targetId = allyIds[0];
    let tfPilot = appointSecretary(pilot, capA, 'L3', admin, 10).pilot;
    tfPilot = appointSecretary(tfPilot, capB, 'L2', admin, 10).pilot;
    const prev = previewTaskForce(
      tfPilot,
      {
        members: [
          { fleetId: 'cmdr_a', gear: 12, whenBusy: 'now' },
          { fleetId: 'cmdr_b', gear: 12, whenBusy: 'now' },
        ],
        targetSectorId: targetId,
        role: 'defend',
        days: null,
      },
      { currentDay: 10, adminConfig: admin }
    );
    expect(prev.ok).toBe(true);
    expect(prev.secretaryLevel?.id).toBe('L3');
    // Both fleets in TF receive L3 travel savings (not L3 + L2)
    const baseRoute = computeRoute(
      tfPilot,
      'ally',
      capitalId,
      targetId,
      fleetB,
      admin
    )!;
    const expectedL3 = computeSecretaryTravelHours(
      baseRoute.totalDays * 24,
      getSecretaryLevelDef('L3', admin.secretaries)
    );
    expect(prev.members[1].travelHours).toBe(expectedL3.finalHours);
    expect(prev.members[1].savedHours).toBe(expectedL3.savedHours);
  });

  it('3. statPct multiplies all final combat stats of HER OWN GEAR only', () => {
    const { pilot, admin, capitalId } = makeFixture();
    const fleetA = pilot.fleets!.ally[0];
    const capA = fleetA.admiralId!;

    // Put fleetA at capital and run deterministic combat (seed RNG) without vs with L3 secretary
    const makeDetRng = () => {
      let s = 42;
      return () => {
        s = (s * 1664525 + 1013904223) % 4294967296;
        return s / 4294967296;
      };
    };

    const secAdmin: AdminConfig = {
      ...admin,
      forceCommit: {
        ...admin.forceCommit!,
        switchOn: true,
      },
      // Disable buffEffectPct for this test so fleet buff stays identical and isolates statPct
      secretaries: {
        switchOn: true,
        levels: DEFAULT_SECRETARIES_CONFIG.levels.map((l) => ({
          ...l,
          buffEffectPct: 0,
        })),
      },
    };

    const pilotWithFleetAtBase: PilotAccount = {
      ...pilot,
      fleets: {
        ...pilot.fleets!,
        ally: [
          {
            ...fleetA,
            status: 'escort',
            role: 'defend',
            locationId: '',
            missionPct: { defend: 100, assault: 100, patrol: 100, pirate: 100 },
          },
        ],
      },
      cmdrEscortOrder: ['cmdr_a'],
    };

    const battleBase = createInitialBattleState(
      pilotWithFleetAtBase,
      capitalId,
      makeDetRng(),
      null,
      secAdmin,
      'defend',
      null,
      undefined,
      undefined,
      true,
      null,
      null,
      4
    );
    const pilotWithSec = appointSecretary(
      pilotWithFleetAtBase,
      capA,
      'L3',
      secAdmin,
      10
    ).pilot;
    const battleSec = createInitialBattleState(
      pilotWithSec,
      capitalId,
      makeDetRng(),
      null,
      secAdmin,
      'defend',
      null,
      undefined,
      undefined,
      true,
      null,
      null,
      4
    );

    const fleetUnitsBase = battleBase.units.filter(
      (u) => u.side === 'ally' && u.fleetId === 'cmdr_a'
    );
    const fleetUnitsSec = battleSec.units.filter(
      (u) => u.side === 'ally' && u.fleetId === 'cmdr_a'
    );
    expect(fleetUnitsSec.length).toBeGreaterThanOrEqual(2);

    const secOwnUnit = fleetUnitsSec.find((u) => u.officerAdmiralId === capA)!;
    const baseOwnUnit = fleetUnitsBase.find((u) => u.officerAdmiralId === capA)!;
    expect(secOwnUnit).toBeTruthy();
    expect(baseOwnUnit).toBeTruthy();
    expect(secOwnUnit.secretaryStatPct).toBe(30);

    // HER OWN GEAR has all final stats multiplied by 1.30x
    expect(secOwnUnit.derived.maxHp).toBe(Math.round(baseOwnUnit.derived.maxHp * 1.3));
    expect(secOwnUnit.derived.attackPower).toBe(
      Math.round(baseOwnUnit.derived.attackPower * 1.3)
    );
    expect(secOwnUnit.derived.defenseRating).toBe(
      Math.round(baseOwnUnit.derived.defenseRating * 1.3)
    );
    expect(secOwnUnit.derived.speed).toBe(Math.round(baseOwnUnit.derived.speed * 1.3));
    expect(secOwnUnit.derived.skillPower).toBe(
      Math.round(baseOwnUnit.derived.skillPower * 1.3)
    );

    // Another GEAR in the SAME fleet is completely unchanged
    const otherSecUnit = fleetUnitsSec.find((u) => u.officerAdmiralId !== capA)!;
    const otherBaseUnit = fleetUnitsBase.find((u) => u.id === otherSecUnit.id)!;
    expect(otherSecUnit).toBeTruthy();
    expect(otherSecUnit.secretaryStatPct).toBeUndefined();
    expect(otherSecUnit.derived.maxHp).toBe(otherBaseUnit.derived.maxHp);
    expect(otherSecUnit.derived.attackPower).toBe(otherBaseUnit.derived.attackPower);
    expect(otherSecUnit.derived.defenseRating).toBe(otherBaseUnit.derived.defenseRating);
  });

  it('4. buffEffectPct raises officer buff strength of her fleet / task force', () => {
    const { pilot, admin, capitalId } = makeFixture();
    const capA = pilot.fleets!.ally[0].admiralId!;

    const planBase = computeBattleAdmiralPlan({
      pilot,
      sectorId: capitalId,
      battleKind: 'defend',
      isPirateBattle: false,
      allyFleetIds: ['cmdr_a'],
      enemyFleetIds: [],
      adminConfig: admin,
    });
    const baseEffs = [
      ...(planBase.allyFleetEffects.cmdr_a ?? []),
      ...planBase.allySideEffects,
    ].filter((e) => e.value !== 0);
    expect(baseEffs.length).toBeGreaterThan(0);

    const pilotWithL3 = appointSecretary(pilot, capA, 'L3', admin, 10).pilot;
    const planSec = computeBattleAdmiralPlan({
      pilot: pilotWithL3,
      sectorId: capitalId,
      battleKind: 'defend',
      isPirateBattle: false,
      allyFleetIds: ['cmdr_a'],
      enemyFleetIds: [],
      adminConfig: admin,
    });
    const secEffs = [
      ...(planSec.allyFleetEffects.cmdr_a ?? []),
      ...planSec.allySideEffects,
    ].filter((e) => e.value !== 0);

    expect(secEffs.length).toBe(baseEffs.length);
    for (let i = 0; i < baseEffs.length; i += 1) {
      expect(secEffs[i].value).toBeCloseTo(baseEffs[i].value * 1.2, 3);
    }
  });

  it('5. at_hq removes fleet buff; with_commander removes fleet buff while her own GEAR fights beside chi huy with statPct', () => {
    const { pilot, admin, capitalId } = makeFixture();
    const capA = pilot.fleets!.ally[0].admiralId!;

    const planBase = computeBattleAdmiralPlan({
      pilot,
      sectorId: capitalId,
      battleKind: 'defend',
      isPirateBattle: false,
      allyFleetIds: ['cmdr_a'],
      enemyFleetIds: [],
      adminConfig: admin,
    });

    const app = appointSecretary(pilot, capA, 'L3', admin, 10);
    const atHq = setSecretaryPosting(app.pilot, capA, 'at_hq', admin);
    expect(atHq.ok).toBe(true);

    // Seat is kept, but fleet loses secretary buff
    expect(atHq.pilot.fleets!.ally[0].admiralId).toBe(capA);
    expect(
      getHighestActiveSecretaryForFleet(
        atHq.pilot,
        atHq.pilot.fleets!.ally[0],
        admin,
        10
      )
    ).toBeNull();
    const planAtHq = computeBattleAdmiralPlan({
      pilot: atHq.pilot,
      sectorId: capitalId,
      battleKind: 'defend',
      isPirateBattle: false,
      allyFleetIds: ['cmdr_a'],
      enemyFleetIds: [],
      adminConfig: admin,
    });
    expect(planAtHq.allyFleetEffects.cmdr_a).toEqual(
      planBase.allyFleetEffects.cmdr_a
    );
    expect(planAtHq.allySideEffects).toEqual(planBase.allySideEffects);

    // Posting 'with_commander': fleet still has NO secretary buff, AND her own GEAR fights beside chỉ huy with statPct
    const withCmd = setSecretaryPosting(atHq.pilot, capA, 'with_commander', admin);
    expect(withCmd.ok).toBe(true);
    expect(
      getHighestActiveSecretaryForFleet(
        withCmd.pilot,
        withCmd.pilot.fleets!.ally[0],
        admin,
        10
      )
    ).toBeNull();

    const battle = createInitialBattleState(
      withCmd.pilot,
      capitalId,
      () => 0.5,
      null,
      admin,
      'patrol'
    );
    const secGear = battle.units.find(
      (u) =>
        u.side === 'ally' &&
        u.officerAdmiralId === capA &&
        u.secretaryWithCommander === true
    );
    expect(secGear).toBeTruthy();
    expect(secGear?.secretaryStatPct).toBe(30);
    expect(secGear?.secretaryLevelId).toBe('L3');
  });

  it('6. leader priority (secretary higher level first > captain > vice > officer; manual choice wins) and cleanup on seat removal / fleet loss', () => {
    const { pilot, admin, allyIds } = makeFixture();
    const fleetA = pilot.fleets!.ally[0];
    const fleetB = pilot.fleets!.ally[1];
    const capA = fleetA.admiralId!;
    const viceA = fleetA.command!.vices[0]!;
    const capB = fleetB.admiralId!;

    // Appoint viceA as L3 secretary and capB as L1 secretary (capA is non-secretary captain)
    let cur = appointSecretary(pilot, viceA, 'L3', admin, 10).pilot;
    cur = appointSecretary(cur, capB, 'L1', admin, 10).pilot;

    // Auto leader in createTaskForce picks L3 secretary (viceA) over L1 secretary (capB) and non-secretary captain (capA)
    const tfAuto = createTaskForce(
      cur,
      {
        members: [
          { fleetId: 'cmdr_a', gear: 12, whenBusy: 'now' },
          { fleetId: 'cmdr_b', gear: 12, whenBusy: 'now' },
        ],
        targetSectorId: allyIds[0],
        role: 'defend',
        days: null,
      },
      { currentDay: 10, adminConfig: admin }
    );
    expect(tfAuto.ok).toBe(true);
    expect(tfAuto.taskForce?.leaderId).toBe(viceA);

    // Player manual choice (capA) still wins
    const tfManual = createTaskForce(
      cur,
      {
        members: [
          { fleetId: 'cmdr_a', gear: 12, whenBusy: 'now' },
          { fleetId: 'cmdr_b', gear: 12, whenBusy: 'now' },
        ],
        targetSectorId: allyIds[0],
        role: 'defend',
        days: null,
        leaderId: capA,
      },
      { currentDay: 10, adminConfig: admin }
    );
    expect(tfManual.ok).toBe(true);
    expect(tfManual.taskForce?.leaderId).toBe(capA);

    // A7: Removing viceA from her seat ends her secretary role
    const unseat = assignFleetLeader(cur, 'cmdr_a', 'vice', 0, null, admin);
    expect(unseat.ok).toBe(true);
    expect(
      (unseat.pilot.secretaries ?? []).some((s) => s.admiralId === viceA)
    ).toBe(false);
    // capB on cmdr_b is still a secretary
    expect(
      (unseat.pilot.secretaries ?? []).some((s) => s.admiralId === capB)
    ).toBe(true);

    // A7: Losing cmdr_b ends capB's secretary role on fleet tick
    const fleetLostPilot: PilotAccount = {
      ...unseat.pilot,
      fleets: {
        ...unseat.pilot.fleets!,
        ally: unseat.pilot.fleets!.ally.filter((f) => f.id !== 'cmdr_b'),
      },
    };
    const afterTick = tickFleetsForDayWithEvents(fleetLostPilot, 11, admin).pilot;
    expect(
      (afterTick.secretaries ?? []).some((s) => s.admiralId === capB)
    ).toBe(false);

    // Dismiss helper sanity
    const reApp = appointSecretary(cur, capA, 'L2', admin, 10);
    expect(reApp.ok).toBe(true);
    const dis = dismissSecretary(reApp.pilot, capA);
    expect(dis.ok).toBe(true);
    expect(
      (dis.pilot.secretaries ?? []).some((s) => s.admiralId === capA)
    ).toBe(false);
  });
});
