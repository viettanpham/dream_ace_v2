import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type {
  AdminConfig,
  Fleet,
  PilotAccount,
} from '../../types/game';
import { initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { runMissionTaskForcesForDay } from '../commanderSmartAuto';
import {
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  DEFAULT_FLEETS_CONFIG,
  sanitizeCommanderOpenRoadConfig,
  sanitizeTaskForces,
} from '../fleets';
import { checkCommanderHelpRequestsForDay } from '../fleetSupport';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
} from '../migration';
import { DEFAULT_NATION_CONFIG } from '../nationConfig';
import {
  createTaskForce,
  getTaskForcesView,
  getTaskForceView,
  tickTaskForcesForDay,
} from '../taskForces';

function makeCmdrFleet(
  id: string,
  name: string,
  sectorId: string,
  overrides: Partial<Fleet> = {}
): Fleet {
  return {
    id,
    name,
    faction: 'ally',
    kind: 'commander',
    maxGear: 100,
    flagship: DEFAULT_FLEETS_CONFIG.flagships[0].id,
    role: 'reserve',
    status: 'at_base',
    locationId: sectorId,
    pool: { ready: 30, damagedUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: false,
    admiralId: null,
    ...overrides,
  };
}

/**
 * Deterministic topology on the 6-node map:
 * - Safe interior allied bases: `aegis_relay`, `veridian_colony`
 * - 3 connected allied border bases: `border_outpost`, `vanguard_shipyard`, `iron_citadel`
 * - Hostile neighbour touching all 3 border bases: `debris_belt`
 */
function pickBorderGraph(count: number): {
  capitalId: string;
  alliedIds: string[];
  borderIds: string[];
  hostileByBorder: Record<string, string>;
} {
  const capitalId = 'aegis_relay';
  const allBorders = ['border_outpost', 'vanguard_shipyard', 'iron_citadel'];
  const hostileByBorder: Record<string, string> = {
    border_outpost: 'debris_belt',
    vanguard_shipyard: 'debris_belt',
    iron_citadel: 'debris_belt',
  };
  return {
    capitalId,
    alliedIds: [
      'aegis_relay',
      'veridian_colony',
      'border_outpost',
      'vanguard_shipyard',
      'iron_citadel',
    ],
    borderIds: allBorders.slice(0, count),
    hostileByBorder,
  };
}

function makeWorld(opts: {
  alliedIds: string[];
  hostileIds: string[];
  fleets?: Fleet[];
  enemyFleets?: Fleet[];
  worldDay?: number;
  minWinPct?: number;
}) {
  const adminConfig: AdminConfig = createDefaultAdminConfig();
  adminConfig.baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  adminConfig.baseLife.switches.life = true;
  adminConfig.baseLife.switches.economy = true;
  adminConfig.baseLife.switches.security = true;
  adminConfig.nation = {
    ...DEFAULT_NATION_CONFIG,
    switches: { ...DEFAULT_NATION_CONFIG.switches, battleFund: true },
  };
  adminConfig.fleets = {
    ...DEFAULT_FLEETS_CONFIG,
    switchOn: true,
    commander: {
      ...DEFAULT_COMMANDER_FLEETS_CONFIG,
      switchOn: true,
      baseKeepHomePct: 0,
      helpMode: 'ask',
      helpDeadlineDays: 3,
      helpRetryDays: 30,
      selfFight: { enabled: true, minReadyPct: 30 },
      openRoad: sanitizeCommanderOpenRoadConfig({
        ...DEFAULT_COMMANDER_FLEETS_CONFIG.openRoad,
        on: true,
        minWinPct: opts.minWinPct ?? 40,
      }),
    },
  };

  const fresh = createFreshCampaignState('Auto2Cmdr', 'striker', () => 0.5);
  let pilot = initBaseLife(fresh.pilot, adminConfig.baseLife);
  const alliedSet = new Set(opts.alliedIds);
  const hostileSet = new Set(opts.hostileIds);
  const nextBaseStates: PilotAccount['baseStates'] = {};

  for (const n of getMapNodes()) {
    const prev = pilot.baseStates[n.id];
    const faction = hostileSet.has(n.id)
      ? 'hostile'
      : alliedSet.has(n.id)
        ? 'allied'
        : 'neutral';
    nextBaseStates[n.id] = {
      ...(prev ?? {
        faction,
        battleCount: 0,
        lastBattleMonth: 0,
        underAttack: false,
      }),
      faction,
      underAttack: false,
      attackCountdownMonths: 0,
      siegeHp: undefined,
      siegeShield: undefined,
      raidDeadlineDay: undefined,
      attackFromSectorId: null,
      cmdrHelp: undefined,
      cmdrHelpRetryAfterDay: undefined,
      life: prev?.life
        ? {
            ...prev.life,
            score: 10,
            security: 10,
            garrison: { ready: 2, damagedUntil: [], restUntil: [] },
            localSquad: { ready: 0, damagedUntil: [], restUntil: [] },
            patrolSquad: { ready: 0, damagedUntil: [], restUntil: [] },
            missions: undefined,
          }
        : prev?.life,
    };
  }

  pilot = {
    ...pilot,
    worldClock: { ...pilot.worldClock, worldDay: opts.worldDay ?? 10 },
    campaignMonth: 1,
    baseStates: nextBaseStates,
    pirateIncidents: [],
    autoRuns: [],
    nationInbox: { items: [] },
    taskForces: undefined,
    fleetLog: [],
    fleets: {
      ally: opts.fleets ?? [],
      enemy: opts.enemyFleets ?? [],
      reserve: { ally: 0, enemy: 0 },
    },
  };

  return { pilot, adminConfig };
}

function effectiveSector(f: Fleet): string {
  return f.status === 'moving' && f.targetId ? f.targetId : f.locationId;
}

describe('CMDR-AUTO-2 — Mission task forces, assignment lists & auto border help team', () => {
  it('1. empty list uses smart-auto targets of that mission and exposes UI views + save v16 sanitization', () => {
    expect(CURRENT_SAVE_VERSION).toBe(16);
    const graph = pickBorderGraph(3);
    const [b1, b2] = graph.borderIds;
    const hostileIds = graph.borderIds.map((b) => graph.hostileByBorder[b]);

    const fBorder = makeCmdrFleet('fl_b1', 'VSS Border 1', graph.capitalId, {
      pool: { ready: 35, damagedUntil: [] },
    });
    const fTrade = makeCmdrFleet('fl_t1', 'VSS Trade 1', graph.capitalId, {
      pool: { ready: 35, damagedUntil: [] },
    });

    const { pilot: basePilot, adminConfig } = makeWorld({
      alliedIds: graph.alliedIds,
      hostileIds,
      fleets: [fBorder, fTrade],
      worldDay: 10,
    });

    // b1 is under attack (border mission top target); route veridian_colony -> b2 is blocked by raid (trade mission top target)
    let pilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [b1]: { ...basePilot.baseStates[b1], underAttack: true, raidDeadlineDay: 15 },
        [b2]: {
          ...basePilot.baseStates[b2],
          life: basePilot.baseStates[b2]?.life
            ? { ...basePilot.baseStates[b2].life!, score: 60 }
            : basePilot.baseStates[b2]?.life,
        },
      },
      tradeRoutes: {
        month: 1,
        routes: [
          {
            a: 'veridian_colony',
            b: b2,
            faction: 'allied',
            path: ['veridian_colony', b2],
            status: 'blocked',
            reason: 'raid',
            value: 100,
          },
        ],
      },
    };

    const resBorder = createTaskForce(
      pilot,
      {
        members: [{ fleetId: fBorder.id, gear: 35, whenBusy: 'now' }],
        mission: 'border',
        days: 5,
      },
      { currentDay: 10, adminConfig }
    );
    expect(resBorder.ok).toBe(true);
    expect(resBorder.taskForce?.targetSectorId).toBe('');
    expect(resBorder.taskForce?.mission).toBe('border');
    expect(resBorder.taskForce?.status).toBe('active');
    pilot = resBorder.pilot;

    const resTrade = createTaskForce(
      pilot,
      {
        members: [{ fleetId: fTrade.id, gear: 35, whenBusy: 'now' }],
        mission: 'trade',
        days: null,
      },
      { currentDay: 10, adminConfig }
    );
    expect(resTrade.ok).toBe(true);
    expect(resTrade.taskForce?.mission).toBe('trade');
    pilot = resTrade.pilot;

    // Sanitizer round-trip keeps empty-target mission task forces
    const sanitized = sanitizeTaskForces(pilot.taskForces, pilot.fleets?.ally);
    expect(sanitized).toHaveLength(2);
    expect(sanitized?.[0].mission).toBe('border');
    expect(sanitized?.[1].mission).toBe('trade');

    const logCountAfterAssign = pilot.fleetLog?.length ?? 0;
    expect(logCountAfterAssign).toBe(2); // 1 log line per assign

    const ran = runMissionTaskForcesForDay(pilot, 10, adminConfig);
    expect(ran.changed).toBe(true);
    pilot = ran.pilot;

    const fbAfter = pilot.fleets!.ally.find((f) => f.id === fBorder.id)!;
    const ftAfter = pilot.fleets!.ally.find((f) => f.id === fTrade.id)!;
    expect(effectiveSector(fbAfter)).toBe(b1);
    expect(effectiveSector(ftAfter)).toBe(b2);
    // Exactly 1 move log line per moved fleet
    expect((pilot.fleetLog?.length ?? 0) - logCountAfterAssign).toBe(2);

    // ITEM 5: UI read views expose mission, list, member place, daysLeft, assignedBy
    const views = getTaskForcesView(pilot, adminConfig);
    expect(views).toHaveLength(2);
    const borderView = getTaskForceView(pilot, resBorder.taskForce!.id, adminConfig)!;
    expect(borderView.mission).toBe('border');
    expect(borderView.list).toEqual([]);
    expect(borderView.daysLeft).toBe(5);
    expect(borderView.assignedBy).toBe('commander');
    expect(borderView.members[0].fleetId).toBe(fBorder.id);
    expect(borderView.members[0].targetSectorId).toBe(b1);
  });

  it('2. listed team never leaves its list, logs lost listed base once without retaking, and rests/returns on low ready', () => {
    const graph = pickBorderGraph(3);
    const [b1, bLost, bOutside] = graph.borderIds;
    // Mark bLost as hostile (captured) and bOutside as allied + under attack (outside list)
    const alliedIds = graph.alliedIds.filter((id) => id !== bLost);
    const hostileIds = [
      ...graph.borderIds.map((b) => graph.hostileByBorder[b]),
      bLost,
    ];

    const f1 = makeCmdrFleet('fl_list_1', 'VSS Guard 1', b1, {
      pool: { ready: 40, damagedUntil: [] },
    });
    const { pilot: basePilot, adminConfig } = makeWorld({
      alliedIds,
      hostileIds,
      fleets: [f1],
      worldDay: 10,
    });

    let pilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [bOutside]: {
          ...basePilot.baseStates[bOutside],
          underAttack: true,
          raidDeadlineDay: 14,
        },
      },
    };

    const created = createTaskForce(
      pilot,
      {
        members: [{ fleetId: f1.id, gear: 40, whenBusy: 'now' }],
        mission: 'border',
        assignedBases: [b1, bLost],
        days: null,
      },
      { currentDay: 10, adminConfig }
    );
    expect(created.ok).toBe(true);
    pilot = created.pilot;

    // Day 10: even though bOutside is under attack, listed team stays on b1 and NEVER moves to bOutside or bLost
    const run1 = runMissionTaskForcesForDay(pilot, 10, adminConfig);
    pilot = run1.pilot;
    const fAfter1 = pilot.fleets!.ally.find((f) => f.id === f1.id)!;
    expect(effectiveSector(fAfter1)).toBe(b1);
    const lostLogs1 = (pilot.fleetLog ?? []).filter(
      (e) => e.params?.lostListedKey === bLost
    );
    expect(lostLogs1).toHaveLength(1);

    // Day 11: lost listed base is NOT logged twice
    pilot = runMissionTaskForcesForDay(pilot, 11, adminConfig).pilot;
    const lostLogs2 = (pilot.fleetLog ?? []).filter(
      (e) => e.params?.lostListedKey === bLost
    );
    expect(lostLogs2).toHaveLength(1);

    // Low ready GEAR (< 30% of flagship cap) -> rests at nearest safe base, then returns to b1 on recovery
    pilot = {
      ...pilot,
      fleets: {
        ...pilot.fleets!,
        ally: pilot.fleets!.ally.map((f) =>
          f.id === f1.id
            ? { ...f, pool: { ready: 2, damagedUntil: [15, 15, 15] } }
            : f
        ),
      },
    };
    pilot = runMissionTaskForcesForDay(pilot, 12, adminConfig).pilot;
    const fResting = pilot.fleets!.ally.find((f) => f.id === f1.id)!;
    expect(fResting.smartAuto?.resting).toBe(true);
    const restTarget = effectiveSector(fResting);
    expect(restTarget).not.toBe(bOutside);
    expect(restTarget).not.toBe(bLost);

    // Arrive at safe base & recover GEAR -> returns to listed base b1
    pilot = {
      ...pilot,
      fleets: {
        ...pilot.fleets!,
        ally: pilot.fleets!.ally.map((f) =>
          f.id === f1.id
            ? {
                ...f,
                status: restTarget === graph.capitalId ? 'capital' : 'at_base',
                locationId: restTarget,
                targetId: undefined,
                etaDay: undefined,
                route: undefined,
                pool: { ready: 50, damagedUntil: [] },
              }
            : f
        ),
      },
    };
    pilot = runMissionTaskForcesForDay(pilot, 13, adminConfig).pilot;
    const fReturned = pilot.fleets!.ally.find((f) => f.id === f1.id)!;
    expect(effectiveSector(fReturned)).toBe(b1);
  });

  it('3. five fleets and three bases spread 1-each with extras on the attacked base; weak fleets stay together instead of splitting', () => {
    const graph = pickBorderGraph(3);
    const [b1, b2, b3] = graph.borderIds;
    const hostileIds = graph.borderIds.map((b) => graph.hostileByBorder[b]);

    // Part A: 5 strong fleets (30 GEAR each) on 3 border bases, with b1 under attack
    const fiveFleets = [1, 2, 3, 4, 5].map((i) =>
      makeCmdrFleet(`fl_sp_${i}`, `VSS Spread ${i}`, graph.capitalId, {
        pool: { ready: 30, damagedUntil: [] },
      })
    );
    const { pilot: basePilotA, adminConfig } = makeWorld({
      alliedIds: graph.alliedIds,
      hostileIds,
      fleets: fiveFleets,
      worldDay: 10,
    });
    let pilotA: PilotAccount = {
      ...basePilotA,
      baseStates: {
        ...basePilotA.baseStates,
        [b1]: {
          ...basePilotA.baseStates[b1],
          underAttack: true,
          raidDeadlineDay: 15,
        },
      },
    };

    const tfA = createTaskForce(
      pilotA,
      {
        members: fiveFleets.map((f) => ({
          fleetId: f.id,
          gear: 30,
          whenBusy: 'now',
        })),
        mission: 'border',
        assignedBases: [b1, b2, b3],
        days: null,
      },
      { currentDay: 10, adminConfig }
    );
    expect(tfA.ok).toBe(true);
    pilotA = runMissionTaskForcesForDay(tfA.pilot, 10, adminConfig).pilot;

    const countsByBase = new Map<string, number>();
    for (const f of pilotA.fleets!.ally) {
      const dest = effectiveSector(f);
      countsByBase.set(dest, (countsByBase.get(dest) ?? 0) + 1);
    }
    expect(countsByBase.get(b1)).toBe(3); // 1 base + 2 extras on attacked base
    expect(countsByBase.get(b2)).toBe(1);
    expect(countsByBase.get(b3)).toBe(1);

    // Part B: 2 weak fleets (4 GEAR each) + 2 bases with heavy hostile enemy fleets (30 GEAR)
    // Neither fleet alone meets minWinPct (40%), so they must stay together at the most urgent base (b1).
    const weakFleets = [1, 2].map((i) =>
      makeCmdrFleet(`fl_wk_${i}`, `VSS Weak ${i}`, graph.capitalId, {
        maxGear: 10,
        pool: { ready: 4, damagedUntil: [] },
      })
    );
    const heavyEnemies: Fleet[] = [b1, b2].map((b, idx) => ({
      id: `fl_en_${idx}`,
      name: `Enemy Heavy ${idx}`,
      faction: 'enemy',
      kind: 'national',
      maxGear: 50,
      flagship: DEFAULT_FLEETS_CONFIG.flagships[0].id,
      role: 'defend',
      status: 'at_base',
      locationId: graph.hostileByBorder[b],
      pool: { ready: 30, damagedUntil: [] },
      missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
      autoOrders: false,
      admiralId: null,
    }));
    const { pilot: basePilotB, adminConfig: adminB } = makeWorld({
      alliedIds: graph.alliedIds,
      hostileIds,
      fleets: weakFleets,
      enemyFleets: heavyEnemies,
      worldDay: 10,
      minWinPct: 40,
    });
    let pilotB: PilotAccount = {
      ...basePilotB,
      baseStates: {
        ...basePilotB.baseStates,
        [b1]: {
          ...basePilotB.baseStates[b1],
          underAttack: true,
          raidDeadlineDay: 15,
        },
      },
    };
    const tfB = createTaskForce(
      pilotB,
      {
        members: weakFleets.map((f) => ({
          fleetId: f.id,
          gear: 4,
          whenBusy: 'now',
        })),
        mission: 'border',
        assignedBases: [b1, b2],
        days: null,
      },
      { currentDay: 10, adminConfig: adminB }
    );
    expect(tfB.ok).toBe(true);
    pilotB = runMissionTaskForcesForDay(tfB.pilot, 10, adminB).pilot;

    const weakDests = pilotB.fleets!.ally.map((f) => effectiveSector(f));
    expect(weakDests).toEqual([b1, b1]);
  });

  it('4. days end returns mission members to smart auto and defers expiry while a member is in battle', () => {
    const graph = pickBorderGraph(2);
    const [b1, b2] = graph.borderIds;
    const hostileIds = graph.borderIds.map((b) => graph.hostileByBorder[b]);

    const f1 = makeCmdrFleet('fl_exp_1', 'VSS Expire 1', b1, {
      pool: { ready: 30, damagedUntil: [] },
      selfFight: { off: true, mode: 'here' },
    });
    const { pilot: basePilot, adminConfig } = makeWorld({
      alliedIds: graph.alliedIds,
      hostileIds,
      fleets: [f1],
      worldDay: 10,
    });

    const created = createTaskForce(
      basePilot,
      {
        members: [{ fleetId: f1.id, gear: 30, whenBusy: 'now' }],
        mission: 'border',
        assignedBases: [b1, b2],
        days: 2,
      },
      { currentDay: 10, adminConfig }
    );
    expect(created.ok).toBe(true);
    let pilot = created.pilot;

    // On day 12 (days elapsed), fleet is in battle -> must finish battle first!
    pilot = {
      ...pilot,
      fleets: {
        ...pilot.fleets!,
        ally: pilot.fleets!.ally.map((f) =>
          f.id === f1.id ? { ...f, status: 'in_battle' } : f
        ),
      },
    };
    pilot = tickTaskForcesForDay(pilot, 12, adminConfig);
    expect(pilot.taskForces).toHaveLength(1);

    // Battle ends -> on day 13 task force disbands and member returns to smart auto with 1 release log
    const logsBeforeRelease = pilot.fleetLog?.length ?? 0;
    pilot = {
      ...pilot,
      fleets: {
        ...pilot.fleets!,
        ally: pilot.fleets!.ally.map((f) =>
          f.id === f1.id ? { ...f, status: 'at_base' } : f
        ),
      },
    };
    pilot = tickTaskForcesForDay(pilot, 13, adminConfig);
    expect(pilot.taskForces).toBeUndefined();

    const released = pilot.fleets!.ally.find((f) => f.id === f1.id)!;
    expect(released.taskForceId).toBeUndefined();
    expect(released.selfFight?.mode).toBe('smart');
    expect(released.selfFight?.off).not.toBe(true);
    expect(released.currentOrder?.kind).toBe('wait');
    expect((pilot.fleetLog?.length ?? 0) - logsBeforeRelease).toBe(1);
  });

  it('5. border help call builds one auto team with list [base], dispatches at once, attaches team data, and never builds a second', () => {
    const graph = pickBorderGraph(2);
    const [b1] = graph.borderIds;
    const enemySrc = graph.hostileByBorder[b1];
    const hostileIds = graph.borderIds.map((b) => graph.hostileByBorder[b]);

    const freeSmart = makeCmdrFleet('fl_help_1', 'VSS Rapid 1', graph.capitalId, {
      pool: { ready: 25, damagedUntil: [] },
      selfFight: { mode: 'smart' },
    });
    const { pilot: basePilot, adminConfig } = makeWorld({
      alliedIds: graph.alliedIds,
      hostileIds,
      fleets: [freeSmart],
      worldDay: 10,
    });

    const pilotWithRaid: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [b1]: {
          ...basePilot.baseStates[b1],
          underAttack: true,
          raidDeadlineDay: 15,
          attackFromSectorId: enemySrc,
        },
        [enemySrc]: {
          ...basePilot.baseStates[enemySrc],
          life: basePilot.baseStates[enemySrc]?.life
            ? {
                ...basePilot.baseStates[enemySrc].life!,
                garrison: { ready: 14, damagedUntil: [], restUntil: [] },
              }
            : basePilot.baseStates[enemySrc]?.life,
        },
      },
    };

    const res1 = checkCommanderHelpRequestsForDay(pilotWithRaid, 10, adminConfig);
    expect(res1.createdIds).toHaveLength(1);
    expect(res1.pilot.taskForces).toHaveLength(1);

    const autoTf = res1.pilot.taskForces![0];
    expect(autoTf.mission).toBe('border');
    expect(autoTf.assignedBases).toEqual([b1]);
    expect(autoTf.days).toBeNull();
    expect(autoTf.assignedBy).toBe('auto');

    // Dispatched at once toward b1
    const dispatchedFleet = res1.pilot.fleets!.ally.find(
      (f) => f.id === freeSmart.id
    )!;
    expect(dispatchedFleet.taskForceId).toBe(autoTf.id);
    expect(effectiveSector(dispatchedFleet)).toBe(b1);

    // Team data attached to cmdr_help inbox item
    const inboxItem = res1.pilot.nationInbox!.items[0];
    expect(inboxItem.kind).toBe('cmdr_help');
    const payload = inboxItem.payload as Record<string, unknown>;
    expect(payload.noFreeFleet).toBe(false);
    const info = payload.autoTaskForce as {
      taskForceId: string;
      mission: string;
      assignedBy: string;
      list: string[];
      totalGear: number;
      fleets: Array<{ fleetId: string; gear: number }>;
    };
    expect(info.taskForceId).toBe(autoTf.id);
    expect(info.mission).toBe('border');
    expect(info.assignedBy).toBe('auto');
    expect(info.list).toEqual([b1]);
    expect(info.totalGear).toBe(25);
    expect(info.fleets[0].fleetId).toBe(freeSmart.id);

    // Even if inbox is cleared and another free fleet exists, NEVER build a second auto team for b1
    const extraFree = makeCmdrFleet('fl_help_2', 'VSS Rapid 2', graph.capitalId, {
      pool: { ready: 25, damagedUntil: [] },
      selfFight: { mode: 'smart' },
    });
    const pilotForSecondCheck: PilotAccount = {
      ...res1.pilot,
      nationInbox: { items: [] },
      fleets: {
        ...res1.pilot.fleets!,
        ally: [...res1.pilot.fleets!.ally, extraFree],
      },
    };
    const res2 = checkCommanderHelpRequestsForDay(
      pilotForSecondCheck,
      11,
      adminConfig
    );
    expect(res2.pilot.taskForces).toHaveLength(1);
  });

  it('6. border help call with no free smart-auto fleet creates no task force and marks inbox item as no free fleet', () => {
    const graph = pickBorderGraph(2);
    const [b1] = graph.borderIds;
    const enemySrc = graph.hostileByBorder[b1];
    const hostileIds = graph.borderIds.map((b) => graph.hostileByBorder[b]);

    // Fleet 1 has selfFight off; Fleet 2 is on escort -> neither is a free smart-auto fleet
    const busyOff = makeCmdrFleet('fl_off', 'VSS Manual', graph.capitalId, {
      pool: { ready: 20, damagedUntil: [] },
      selfFight: { off: true, mode: 'here' },
    });
    const escortFleet = makeCmdrFleet('fl_esc', 'VSS Escort', graph.capitalId, {
      status: 'escort',
      pool: { ready: 20, damagedUntil: [] },
      selfFight: { mode: 'smart' },
    });
    const { pilot: basePilot, adminConfig } = makeWorld({
      alliedIds: graph.alliedIds,
      hostileIds,
      fleets: [busyOff, escortFleet],
      worldDay: 10,
    });

    const pilotWithRaid: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [b1]: {
          ...basePilot.baseStates[b1],
          underAttack: true,
          raidDeadlineDay: 15,
          attackFromSectorId: enemySrc,
        },
        [enemySrc]: {
          ...basePilot.baseStates[enemySrc],
          life: basePilot.baseStates[enemySrc]?.life
            ? {
                ...basePilot.baseStates[enemySrc].life!,
                garrison: { ready: 14, damagedUntil: [], restUntil: [] },
              }
            : basePilot.baseStates[enemySrc]?.life,
        },
      },
    };

    const res = checkCommanderHelpRequestsForDay(pilotWithRaid, 10, adminConfig);
    expect(res.pilot.taskForces ?? []).toHaveLength(0);
    expect(res.createdIds).toHaveLength(1);

    const item = res.pilot.nationInbox!.items[0];
    const payload = item.payload as Record<string, unknown>;
    expect(payload.noFreeFleet).toBe(true);
    expect(payload.autoTaskForceStatus).toBe('no_free_fleet');
    expect(payload.autoTaskForce).toBeNull();
    expect(String(payload.textVi).toLowerCase()).toContain('không có hạm đội');
    expect(String(payload.textEn).toLowerCase()).toContain('no free');
  });
});
