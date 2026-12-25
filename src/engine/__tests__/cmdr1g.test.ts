import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type {
  AdminConfig,
  BaseLifeConfig,
  Fleet,
  PilotAccount,
} from '../../types/game';
import {
  ADMIRAL_CLASSES,
  computeBattleAdmiralPlan,
  createInitialPilotAdmiralsState,
  LEGENDARY_ADMIRALS,
  sanitizeAdmiralsConfig,
} from '../admirals';
import { initBaseLife } from '../baseLife';
import { cloneBaseLifeConfig, DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import {
  createInitialPilotFleets,
  DEFAULT_FLEET_MISSION_PCT,
  getCapitalSectorIdForFaction,
  getCommanderPickOptions,
  getEligibleFleetsForSector,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
  tickFleetsForDayWithEvents,
} from '../fleets';
import { planAutoClashFleetSupport } from '../fleetSupport';
import {
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import { createInboxItem } from '../nationInbox';
import {
  createTaskForce,
  formatDefaultTaskForceName,
  getBaseDispatchStatus,
  previewTaskForce,
  recallTaskForce,
  renameTaskForce,
} from '../taskForces';
import { computeRoute } from '../travel';

function makeCleanLifeCfg(): BaseLifeConfig {
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  cfg.switches.life = true;
  cfg.switches.clashes = true;
  cfg.switches.chiVien = false;
  cfg.clashes.skirmishesPerUpdate = 0;
  return cfg;
}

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
    reserve?: string[];
  }
): Fleet {
  return {
    id,
    name,
    faction: 'ally',
    kind: 'commander',
    maxGear: Math.max(20, ready),
    flagship: 'cruiser',
    role: opts?.role ?? 'reserve',
    status: opts?.status ?? 'at_base',
    locationId,
    pool: { ready, damagedUntil: [], restUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: false,
    admiralId: opts?.admiralId ?? null,
    ...(opts?.vices || opts?.officers || opts?.reserve
      ? {
          command: {
            vices: opts?.vices ?? [],
            officers: opts?.officers ?? [],
            reserve: opts?.reserve ?? [],
          },
        }
      : {}),
  };
}

function makeRecruit(id: string, classId: string, fleetId: string | null = null) {
  return {
    id,
    name: `Recruit ${id}`,
    faction: 'ally' as const,
    classId,
    fleetId,
  };
}

function buildCampaign() {
  const fresh = createFreshCampaignState();
  const baseLife = makeCleanLifeCfg();
  const fleetsCfg = sanitizeFleetsConfig({
    switchOn: true,
    commander: sanitizeCommanderFleetsConfig({
      switchOn: true,
      escortMin: 0,
    }),
  });
  const admiralsCfg = sanitizeAdmiralsConfig({ switchOn: true });
  const adminConfig: AdminConfig = {
    ...fresh.adminConfig,
    baseLife,
    fleets: fleetsCfg,
    admirals: admiralsCfg,
  };

  let pilot: PilotAccount = {
    ...fresh.pilot,
    worldClock: { ...fresh.pilot.worldClock, worldDay: 10 },
  };
  pilot = initBaseLife(pilot, baseLife, undefined, 'cmdr1g-seed', 0);

  const capitalId = getCapitalSectorIdForFaction(pilot, 'ally') ?? 'iron_citadel';
  const targetId = 'veridian_colony';
  const farAlliedId = 'border_outpost';
  const nodes = getMapNodes();

  const nextBaseStates = { ...pilot.baseStates };
  for (const allyId of [
    capitalId,
    targetId,
    farAlliedId,
    'aegis_relay',
    'vanguard_shipyard',
  ]) {
    if (nextBaseStates[allyId]) {
      nextBaseStates[allyId] = {
        ...nextBaseStates[allyId],
        faction: 'allied',
        underAttack: false,
      };
    }
  }
  pilot = { ...pilot, baseStates: nextBaseStates };

  const hostileId =
    nodes
      .map((n) => n.id)
      .find((id) => pilot.baseStates[id]?.faction === 'hostile') ??
    nodes.find((n) => n.id !== capitalId && n.id !== targetId)!.id;

  const capDays =
    computeRoute(pilot, 'ally', capitalId, targetId, undefined, adminConfig)
      ?.totalDays ?? 0;
  const bestFarDays =
    computeRoute(pilot, 'ally', farAlliedId, targetId, undefined, adminConfig)
      ?.totalDays ?? 0;

  // Ensure admirals state initialized
  const admirals = createInitialPilotAdmiralsState();
  const baseFleets = createInitialPilotFleets(pilot, fleetsCfg);

  pilot = {
    ...pilot,
    admirals,
    fleets: {
      ...baseFleets,
      ally: baseFleets.ally.filter((f) => f.kind !== 'commander'),
    },
  };

  return {
    pilot,
    adminConfig,
    capitalId,
    targetId,
    farAlliedId,
    hostileId,
    capDays,
    farDays: bestFarDays,
  };
}

describe('CMDR-1g — Commander Task Forces', () => {
  it('1) whole + partial member create a task force with the default name (and 4+ fleets uses 4Ham)', () => {
    const { pilot: basePilot, adminConfig, capitalId, targetId } = buildCampaign();
    expect(CURRENT_SAVE_VERSION).toBe(16);

    const leg1 = LEGENDARY_ADMIRALS[0];
    const recVice = makeRecruit('rec_vice_1', ADMIRAL_CLASSES[1].classId, 'cmdr_vega');
    const falcon = makeCmdrFleet('cmdr_falcon', 'Falcon', capitalId, 12, {
      status: 'capital',
      admiralId: leg1.id,
    });
    const vega = makeCmdrFleet('cmdr_vega', 'Vega', capitalId, 14, {
      status: 'capital',
      admiralId: LEGENDARY_ADMIRALS[1].id,
      vices: [recVice.id],
    });

    const pilot: PilotAccount = {
      ...basePilot,
      admirals: {
        ...basePilot.admirals!,
        recruits: [...basePilot.admirals!.recruits, recVice],
      },
      fleets: {
        ...basePilot.fleets!,
        ally: [...basePilot.fleets!.ally, falcon, vega],
      },
    };

    const preview = previewTaskForce(
      pilot,
      {
        members: [
          { fleetId: 'cmdr_falcon', gear: 12, whenBusy: 'now' },
          { fleetId: 'cmdr_vega', gear: 8, whenBusy: 'now' },
        ],
        targetSectorId: targetId,
        role: 'defend',
        days: 10,
      },
      { currentDay: 10, adminConfig }
    );
    expect(preview.ok).toBe(true);
    expect(preview.members[0].wholeFleet).toBe(true);
    expect(preview.members[1].wholeFleet).toBe(false);
    expect(preview.members[1].leaderId).toBe(recVice.id);
    expect(preview.leaderCandidates.map((c) => c.admiralId)).toEqual(
      expect.arrayContaining([leg1.id, recVice.id])
    );

    const expectedName = formatDefaultTaskForceName(targetId, ['Falcon', 'Vega'], 20);
    expect(expectedName).toMatch(/^[A-Z][a-z]{0,2}-FaVe-20$/);
    expect(
      formatDefaultTaskForceName(
        targetId,
        ['Falcon', 'Vega', 'Nova', 'Orion'],
        45
      )
    ).toMatch(/^[A-Z][a-z]{0,2}-4Ham-45$/);

    const res = createTaskForce(
      pilot,
      {
        members: [
          { fleetId: 'cmdr_falcon', gear: 12, whenBusy: 'now' },
          { fleetId: 'cmdr_vega', gear: 8, whenBusy: 'now' },
        ],
        targetSectorId: targetId,
        role: 'defend',
        days: 10,
        leaderId: leg1.id,
      },
      { currentDay: 10, adminConfig }
    );

    expect(res.ok).toBe(true);
    expect(res.taskForce).toBeDefined();
    expect(res.taskForce!.name).toBe(expectedName);
    expect(res.taskForce!.memberFleetIds).toHaveLength(2);
    expect(res.taskForce!.memberFleetIds[0]).toBe('cmdr_falcon');
    expect(res.taskForce!.engageEarly).toBe(false);

    // Whole fleet Falcon moved; Vega stayed with 6 remaining ready GEAR and spawned a detachment
    const nextVega = res.pilot.fleets!.ally.find((f) => f.id === 'cmdr_vega')!;
    expect(nextVega.pool.ready).toBe(6);
    expect(nextVega.taskForceId).toBeUndefined();
    const detId = res.taskForce!.memberFleetIds[1];
    const det = res.pilot.fleets!.ally.find((f) => f.id === detId)!;
    expect(det.detachedFrom?.fleetId).toBe('cmdr_vega');
    expect(det.pool.ready).toBe(8);
    expect(det.admiralId).toBe(recVice.id);
    expect(det.taskForceId).toBe(res.taskForce!.id);

    // Editable name & save-v16 migration preserves optional taskForces
    const renamed = renameTaskForce(res.pilot, res.taskForce!.id, 'Alpha-Strike');
    expect(renamed.ok).toBe(true);
    expect(renamed.taskForce!.name).toBe('Alpha-Strike');
    const migrated = migrateSaveData(
      {
        saveVersion: CURRENT_SAVE_VERSION,
        pilot: renamed.pilot,
        adminConfig,
      },
      CURRENT_SAVE_VERSION
    );
    expect(migrated.pilot.taskForces?.[0]?.name).toBe('Alpha-Strike');
    expect(
      migrated.pilot.fleets?.ally.find((f) => f.id === 'cmdr_falcon')?.taskForceId
    ).toBe(res.taskForce!.id);
  });

  it('2) early arrival waits and does NOT join battles/defence until the last member arrives', () => {
    const { pilot: basePilot, adminConfig, targetId, farAlliedId, farDays } =
      buildCampaign();
    expect(farDays).toBeGreaterThan(0);

    // Fleet A is already at targetId (0 days); Fleet B is at farAlliedId (farDays > 0)
    const fleetA = makeCmdrFleet('cmdr_early', 'Early', targetId, 10, {
      status: 'at_base',
      admiralId: LEGENDARY_ADMIRALS[0].id,
    });
    const fleetB = makeCmdrFleet('cmdr_late', 'Late', farAlliedId, 10, {
      status: 'at_base',
      admiralId: LEGENDARY_ADMIRALS[1].id,
    });
    // Control fleet without a task force at targetId must still behave normally
    const solo = makeCmdrFleet('cmdr_solo', 'Solo', targetId, 5, {
      status: 'at_base',
    });

    const pilot: PilotAccount = {
      ...basePilot,
      fleets: {
        ...basePilot.fleets!,
        ally: [...basePilot.fleets!.ally, fleetA, fleetB, solo],
      },
    };

    const created = createTaskForce(
      pilot,
      {
        members: [
          { fleetId: 'cmdr_early', gear: 10, whenBusy: 'now' },
          { fleetId: 'cmdr_late', gear: 10, whenBusy: 'now' },
        ],
        targetSectorId: targetId,
        role: 'defend',
        days: null,
        engageEarly: false,
      },
      { currentDay: 10, adminConfig }
    );
    expect(created.ok).toBe(true);
    expect(created.taskForce!.status).toBe('gathering');

    // Early fleet is physically at targetId, yet excluded from battles, picks, and auto defence
    const eligibleWhileGathering = getEligibleFleetsForSector(
      created.pilot,
      'ally',
      targetId,
      adminConfig.fleets
    );
    expect(eligibleWhileGathering.some((f) => f.id === 'cmdr_early')).toBe(false);
    expect(eligibleWhileGathering.some((f) => f.id === 'cmdr_solo')).toBe(true);

    const pickWhileGathering = getCommanderPickOptions(
      created.pilot,
      targetId,
      adminConfig
    );
    expect(pickWhileGathering.posted).toBe(5); // only solo

    const clashWhileGathering = planAutoClashFleetSupport(
      created.pilot,
      'ally',
      targetId,
      'defend',
      adminConfig
    );
    expect(
      clashWhileGathering.entries.some((e) => e.fleetId === 'cmdr_early')
    ).toBe(false);

    // Tick daily until fleetB arrives
    let cur = created.pilot;
    for (let d = 11; d <= 10 + farDays + 2; d++) {
      cur = tickFleetsForDayWithEvents(cur, d, adminConfig).pilot;
    }

    const tfAfter = cur.taskForces?.find((g) => g.id === created.taskForce!.id);
    expect(tfAfter?.status).toBe('active');

    const eligibleAfter = getEligibleFleetsForSector(
      cur,
      'ally',
      targetId,
      adminConfig.fleets
    );
    expect(eligibleAfter.some((f) => f.id === 'cmdr_early')).toBe(true);
    expect(eligibleAfter.some((f) => f.id === 'cmdr_late')).toBe(true);
    expect(getCommanderPickOptions(cur, targetId, adminConfig).posted).toBe(25);
  });

  it('3) engageEarly lets early arrival fight at once (and getBaseDispatchStatus respects intel/raid/help)', () => {
    const {
      pilot: basePilot,
      adminConfig,
      targetId,
      farAlliedId,
      hostileId,
    } = buildCampaign();

    const fleetA = makeCmdrFleet('cmdr_a', 'Alpha', targetId, 10, {
      status: 'at_base',
      admiralId: LEGENDARY_ADMIRALS[0].id,
    });
    const fleetB = makeCmdrFleet('cmdr_b', 'Bravo', farAlliedId, 10, {
      status: 'at_base',
      admiralId: LEGENDARY_ADMIRALS[1].id,
    });

    let pilot: PilotAccount = {
      ...basePilot,
      fleets: {
        ...basePilot.fleets!,
        ally: [...basePilot.fleets!.ally, fleetA, fleetB],
      },
    };

    const created = createTaskForce(
      pilot,
      {
        members: [
          { fleetId: 'cmdr_a', gear: 10, whenBusy: 'now' },
          { fleetId: 'cmdr_b', gear: 10, whenBusy: 'now' },
        ],
        targetSectorId: targetId,
        role: 'defend',
        days: null,
        engageEarly: true,
      },
      { currentDay: 10, adminConfig }
    );
    expect(created.ok).toBe(true);
    expect(created.taskForce!.status).toBe('gathering');
    expect(created.taskForce!.engageEarly).toBe(true);

    // Early arrival fights immediately because engageEarly === true
    const eligible = getEligibleFleetsForSector(
      created.pilot,
      'ally',
      targetId,
      adminConfig.fleets
    );
    expect(eligible.some((f) => f.id === 'cmdr_a')).toBe(true);
    expect(getCommanderPickOptions(created.pilot, targetId, adminConfig).posted).toBe(10);

    // Check getBaseDispatchStatus: normal -> request -> attack with raidDeadlineDay
    const calmPilot: PilotAccount = {
      ...created.pilot,
      baseStates: {
        ...created.pilot.baseStates,
        [targetId]: {
          ...created.pilot.baseStates[targetId],
          underAttack: false,
          raidDeadlineDay: undefined,
        },
      },
    };
    const normalSt = getBaseDispatchStatus(calmPilot, targetId, adminConfig);
    expect(normalSt.kind).toBe('normal');
    expect(normalSt.deadlineDays).toBeNull();
    expect(normalSt.requestedGear).toBeNull();
    expect(normalSt.hpPct).toBeGreaterThan(0);

    pilot = createInboxItem(
      calmPilot,
      {
        kind: 'cmdr_help',
        action: 'cmdr_help',
        sectorId: targetId,
        amount: 15,
        createdDay: 10,
        deadlineDay: 20,
        councilPick: 'reject',
        risk: 'danger',
        payload: { sectorId: targetId, gear: 15, enemyCount: 40 },
      },
      adminConfig.nation
    ).pilot;

    const reqSt = getBaseDispatchStatus(pilot, targetId, adminConfig);
    expect(reqSt.kind).toBe('request');
    expect(reqSt.requestedGear).toBe(15);
    expect(reqSt.deadlineDays).toBeNull();

    const attackedPilot: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [targetId]: {
          ...pilot.baseStates[targetId],
          underAttack: true,
          attackFromSectorId: hostileId,
          raidDeadlineDay: 16,
        },
      },
    };
    const atkSt = getBaseDispatchStatus(attackedPilot, targetId, adminConfig);
    expect(atkSt.kind).toBe('attack');
    expect(atkSt.deadlineDays).toBe(6);
  });

  it('4) leader buff 100% + other member captain 90%, same class counted once (no double-count), leader fallback works', () => {
    const { pilot: basePilot, adminConfig, targetId } = buildCampaign();

    // Find two admiral classes with always-active fleet/side combat effects
    const clsA = ADMIRAL_CLASSES.find((c) =>
      c.effects.some(
        (e) =>
          e.when === 'always' &&
          (e.scope === 'fleet' || e.scope === 'side') &&
          e.key === 'atkPct'
      )
    ) ?? ADMIRAL_CLASSES.find((c) =>
      c.effects.some(
        (e) => e.when === 'always' && (e.scope === 'fleet' || e.scope === 'side')
      )
    )!;
    const clsB = ADMIRAL_CLASSES.find(
      (c) =>
        c.classId !== clsA.classId &&
        c.effects.some(
          (e) =>
            e.when === 'always' &&
            (e.scope === 'fleet' || e.scope === 'side') &&
            e.key !== 'fleetGearLevelPlus' &&
            e.key !== 'creditRewardPct' &&
            e.key !== 'siegeDamagePct'
        )
    )!;

    // 3 recruits: rLeader (clsA), rSameClass (clsA — same class as leader), rOtherClass (clsB)
    const rLeader = makeRecruit('r_tf_leader', clsA.classId, 'cmdr_1');
    const rSameClass = makeRecruit('r_tf_same', clsA.classId, 'cmdr_2');
    const rOtherClass = makeRecruit('r_tf_other', clsB.classId, 'cmdr_3');

    const f1 = makeCmdrFleet('cmdr_1', 'One', targetId, 10, {
      status: 'at_base',
      admiralId: rLeader.id,
    });
    const f2 = makeCmdrFleet('cmdr_2', 'Two', targetId, 10, {
      status: 'at_base',
      admiralId: rSameClass.id,
    });
    const f3 = makeCmdrFleet('cmdr_3', 'Three', targetId, 10, {
      status: 'at_base',
      admiralId: rOtherClass.id,
    });

    const pilot: PilotAccount = {
      ...basePilot,
      admirals: {
        ...basePilot.admirals!,
        recruits: [...basePilot.admirals!.recruits, rLeader, rSameClass, rOtherClass],
      },
      fleets: {
        ...basePilot.fleets!,
        ally: [...basePilot.fleets!.ally, f1, f2, f3],
      },
    };

    const created = createTaskForce(
      pilot,
      {
        members: [
          { fleetId: 'cmdr_1', gear: 10, whenBusy: 'now' },
          { fleetId: 'cmdr_2', gear: 10, whenBusy: 'now' },
          { fleetId: 'cmdr_3', gear: 10, whenBusy: 'now' },
        ],
        targetSectorId: targetId,
        role: 'defend',
        days: null,
        leaderId: rLeader.id,
      },
      { currentDay: 10, adminConfig }
    );
    expect(created.ok).toBe(true);
    expect(created.taskForce!.status).toBe('active');

    const plan = computeBattleAdmiralPlan({
      pilot: created.pilot,
      sectorId: targetId,
      battleKind: 'defend',
      isPirateBattle: false,
      allyFleetIds: ['cmdr_1', 'cmdr_2', 'cmdr_3'],
      enemyFleetIds: [],
      adminConfig,
    });

    const recruitScale = (adminConfig.admirals?.recruitBuffPct ?? 50) / 100;
    const effA = clsA.effects.find(
      (e) =>
        e.when === 'always' &&
        (e.scope === 'fleet' || e.scope === 'side') &&
        e.key !== 'fleetGearLevelPlus' &&
        e.key !== 'creditRewardPct' &&
        e.key !== 'siegeDamagePct'
    )!;
    const effB = clsB.effects.find(
      (e) =>
        e.when === 'always' &&
        (e.scope === 'fleet' || e.scope === 'side') &&
        e.key !== 'fleetGearLevelPlus' &&
        e.key !== 'creditRewardPct' &&
        e.key !== 'siegeDamagePct'
    )!;

    const expectedA100 = Number((effA.value * recruitScale * 1.0).toFixed(4));
    const expectedB90 = Number((effB.value * recruitScale * 0.9).toFixed(4));

    const listForA =
      effA.scope === 'side' ? plan.allySideEffects : plan.allyFleetEffects.cmdr_1 ?? [];
    const matchingA = listForA.filter(
      (e) => e.classId === clsA.classId && e.key === effA.key
    );
    // Same class counted ONCE, keeping strongest (leader's 100%, not 100% + 90%)
    expect(matchingA).toHaveLength(1);
    expect(matchingA[0].value).toBeCloseTo(expectedA100, 3);
    expect(matchingA[0].sourceAdmiralId).toBe(rLeader.id);

    // Other member captain (clsB) scaled by vicePct (90%), NOT 100% from cmdr_3's own fleet rule!
    const listForB =
      effB.scope === 'side' ? plan.allySideEffects : plan.allyFleetEffects.cmdr_3 ?? [];
    const matchingB = listForB.filter(
      (e) => e.classId === clsB.classId && e.key === effB.key
    );
    expect(matchingB).toHaveLength(1);
    expect(matchingB[0].value).toBeCloseTo(expectedB90, 3);
    expect(matchingB[0].sourceAdmiralId).toBe(rOtherClass.id);

    // Leader gone -> next best member captain becomes 100% leader
    const pilotWithoutLeader: PilotAccount = {
      ...created.pilot,
      fleets: {
        ...created.pilot.fleets!,
        ally: created.pilot.fleets!.ally.filter((f) => f.id !== 'cmdr_1'),
      },
    };
    const ticked = tickFleetsForDayWithEvents(
      pilotWithoutLeader,
      11,
      adminConfig
    ).pilot;
    const tfFallback = ticked.taskForces?.find((g) => g.id === created.taskForce!.id);
    expect(tfFallback?.leaderId).not.toBe(rLeader.id);
    expect([rSameClass.id, rOtherClass.id]).toContain(tfFallback?.leaderId);
  });

  it('5) recallTaskForce restores whole fleet original station and returns & merges the detached part', () => {
    const { pilot: basePilot, adminConfig, capitalId, targetId, capDays } =
      buildCampaign();

    const recVice = makeRecruit('rec_ret_vice', ADMIRAL_CLASSES[0].classId, 'cmdr_b');
    const fleetA = makeCmdrFleet('cmdr_a', 'Falcon', capitalId, 10, {
      status: 'capital',
      role: 'reserve',
      admiralId: LEGENDARY_ADMIRALS[0].id,
    });
    const fleetB = makeCmdrFleet('cmdr_b', 'Vega', capitalId, 12, {
      status: 'capital',
      role: 'reserve',
      admiralId: LEGENDARY_ADMIRALS[1].id,
      vices: [recVice.id],
    });

    const pilot: PilotAccount = {
      ...basePilot,
      admirals: {
        ...basePilot.admirals!,
        recruits: [...basePilot.admirals!.recruits, recVice],
      },
      fleets: {
        ...basePilot.fleets!,
        ally: [...basePilot.fleets!.ally, fleetA, fleetB],
      },
    };

    const created = createTaskForce(
      pilot,
      {
        members: [
          { fleetId: 'cmdr_a', gear: 10, whenBusy: 'now' },
          { fleetId: 'cmdr_b', gear: 6, whenBusy: 'now' },
        ],
        targetSectorId: targetId,
        role: 'defend',
        days: 20,
      },
      { currentDay: 10, adminConfig }
    );
    expect(created.ok).toBe(true);
    const tfId = created.taskForce!.id;
    const detId = created.taskForce!.memberFleetIds[1];
    const etaA =
      created.pilot.fleets!.ally.find((f) => f.id === 'cmdr_a')?.etaDay ??
      10 + Math.max(1, capDays);

    // Advance until both arrive at targetId
    let cur = created.pilot;
    const arrivalDay = Math.max(11, etaA);
    for (let d = 11; d <= arrivalDay; d++) {
      cur = tickFleetsForDayWithEvents(cur, d, adminConfig).pilot;
    }
    expect(cur.taskForces?.find((g) => g.id === tfId)?.status).toBe('active');
    expect(cur.fleets!.ally.find((f) => f.id === 'cmdr_a')?.locationId).toBe(targetId);
    expect(cur.fleets!.ally.find((f) => f.id === 'cmdr_b')?.pool.ready).toBe(6);

    // Recall the task force
    const recalled = recallTaskForce(cur, tfId, {
      currentDay: arrivalDay,
      adminConfig,
    });
    expect(recalled.ok).toBe(true);
    expect(recalled.pilot.taskForces).toBeUndefined();
    expect(
      recalled.pilot.fleets!.ally.find((f) => f.id === 'cmdr_a')?.taskForceId
    ).toBeUndefined();

    // Advance until whole fleet returns to capital and detachment returns & merges
    cur = recalled.pilot;
    for (let d = arrivalDay + 1; d <= arrivalDay + Math.max(1, capDays) + 3; d++) {
      cur = tickFleetsForDayWithEvents(cur, d, adminConfig).pilot;
    }

    const finalA = cur.fleets!.ally.find((f) => f.id === 'cmdr_a')!;
    expect(finalA.locationId).toBe(capitalId);
    expect(finalA.status).toBe('capital');
    expect(finalA.role).toBe('reserve');

    // Detachment merged back into cmdr_b (ready restored to 12 and vice returned)
    expect(cur.fleets!.ally.find((f) => f.id === detId)).toBeUndefined();
    const finalB = cur.fleets!.ally.find((f) => f.id === 'cmdr_b')!;
    expect(finalB.pool.ready).toBe(12);
    expect(finalB.command?.vices).toContain(recVice.id);
  });

  it('6) one refused member changes nothing (atomic pre-check returns reason + fleetId)', () => {
    const { pilot: basePilot, adminConfig, capitalId, targetId } = buildCampaign();

    const validCmdr = makeCmdrFleet('cmdr_ok', 'Falcon', capitalId, 10, {
      status: 'capital',
      admiralId: LEGENDARY_ADMIRALS[0].id,
    });
    // Partial detachment to another base WITHOUT any vice/officer/reserve -> must refuse with leader_required!
    const noLeaderCmdr = makeCmdrFleet('cmdr_noleader', 'Vega', capitalId, 10, {
      status: 'capital',
      admiralId: LEGENDARY_ADMIRALS[1].id,
    });
    // Also a national fleet -> must refuse with commander_fleet_only
    const nationalFleet = basePilot.fleets!.ally.find((f) => f.kind !== 'commander');

    const pilot: PilotAccount = {
      ...basePilot,
      fleets: {
        ...basePilot.fleets!,
        ally: [...basePilot.fleets!.ally, validCmdr, noLeaderCmdr],
      },
    };
    const snapshotBefore = JSON.stringify(pilot);

    const res1 = createTaskForce(
      pilot,
      {
        members: [
          { fleetId: 'cmdr_ok', gear: 10, whenBusy: 'now' },
          { fleetId: 'cmdr_noleader', gear: 4, whenBusy: 'now' },
        ],
        targetSectorId: targetId,
        role: 'defend',
        days: null,
      },
      { currentDay: 10, adminConfig }
    );
    expect(res1.ok).toBe(false);
    expect(res1.reason).toBe('leader_required');
    expect(res1.fleetId).toBe('cmdr_noleader');
    expect(JSON.stringify(res1.pilot)).toBe(snapshotBefore);

    if (nationalFleet) {
      const res2 = createTaskForce(
        pilot,
        {
          members: [
            { fleetId: 'cmdr_ok', gear: 10, whenBusy: 'now' },
            { fleetId: nationalFleet.id, gear: 1, whenBusy: 'now' },
          ],
          targetSectorId: targetId,
          role: 'defend',
          days: null,
        },
        { currentDay: 10, adminConfig }
      );
      expect(res2.ok).toBe(false);
      expect(res2.reason).toBe('commander_fleet_only');
      expect(res2.fleetId).toBe(nationalFleet.id);
      expect(JSON.stringify(res2.pilot)).toBe(snapshotBefore);
    }
  });
});
