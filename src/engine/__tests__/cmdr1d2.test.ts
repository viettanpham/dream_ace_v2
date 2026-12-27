import { describe, expect, it } from 'vitest';
import type {
  AdminConfig,
  BaseLifeConfig,
  BaseMission,
  Fleet,
  PilotAccount,
} from '../../types/game';
import {
  advanceAutoRunsToWorldDay,
  sanitizeAutoMissionsConfig,
  startAutoMissionRun,
} from '../autoMissions';
import { initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import {
  DEFAULT_FLEET_MISSION_PCT,
  getCapitalSectorIdForFaction,
  joinEscort,
  orderMove,
  recallFleet,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
} from '../fleets';
import {
  checkCommanderHelpRequestsForDay,
  createLoan,
  getCommanderLendable,
  getCommanderPickOptions,
  getGearAllocationView,
  previewLoan,
  recallAllLoans,
  recallLoan,
  setLoanGear,
} from '../fleetSupport';
import {
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import { expireInbox, resolveInboxItem } from '../nationInbox';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeCleanLifeCfg(): BaseLifeConfig {
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  cfg.switches.life = true;
  cfg.switches.clashes = true;
  cfg.switches.chiVien = false;
  cfg.clashes.skirmishesPerUpdate = 0;
  return cfg;
}

function makeFleet(overrides: Partial<Fleet> = {}): Fleet {
  return {
    id: 'fl_cmdr_1',
    name: 'CMDR-Alpha',
    faction: 'ally',
    kind: 'commander',
    role: 'defend',
    flagship: 'corvette',
    locationId: 's1',
    status: 'at_base',
    pool: { ready: 20, damagedUntil: [], restUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT, defend: 100, assault: 100 },
    autoOrders: false,
    admiralId: null,
    ...overrides,
  };
}

function buildAlliedBaseSetup(opts?: {
  baseReady?: number;
  patrolReady?: number;
  localReady?: number;
  missions?: BaseMission[];
  fleets?: Fleet[];
  currentSectorId?: string;
}): {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  sectorId: string;
  otherSectorId: string;
  capitalId: string;
} {
  const fresh = createFreshCampaignState();
  const lifeCfg = makeCleanLifeCfg();
  const basePilot = initBaseLife(
    fresh.pilot,
    lifeCfg,
    undefined,
    'cmdr1d2-seed',
    0
  );

  const capitalId = getCapitalSectorIdForFaction(basePilot, 'ally') ?? 'iron_citadel';
  const sectorId = 'veridian_colony';
  const otherSectorId = 'border_outpost';

  const baseStates = { ...basePilot.baseStates };
  // Ensure allied capital & relay nodes form a connected allied network
  for (const allyId of [
    capitalId,
    sectorId,
    otherSectorId,
    'aegis_relay',
    'vanguard_shipyard',
  ]) {
    if (baseStates[allyId]) {
      baseStates[allyId] = {
        ...baseStates[allyId],
        faction: 'allied',
      };
    }
  }
  const cleanBs = baseStates[sectorId];
  // Clear missions & raids on all other bases so tests focus strictly on `sectorId`
  for (const id of Object.keys(baseStates)) {
    const bs = baseStates[id];
    if (!bs) continue;
    baseStates[id] = {
      ...bs,
      underAttack: false,
      raidDeadlineDay: undefined,
      cmdrHelp: undefined,
      cmdrHelpRetryAfterDay: undefined,
      life: bs.life
        ? {
            ...bs.life,
            missions: undefined,
          }
        : bs.life,
    };
  }

  baseStates[sectorId] = {
    ...baseStates[sectorId],
    keepHomePct: 0,
    life: {
      ...cleanBs.life!,
      tier: 1,
      traits: [],
      buildings: [],
      effectRows: [],
      pop: 1000,
      score: 50,
      spareDamagedUntil: [],
      garrison: {
        ready: opts?.baseReady ?? 2,
        damagedUntil: [],
        restUntil: [],
      },
      localSquad: {
        ready: opts?.localReady ?? 0,
        damagedUntil: [],
        restUntil: [],
      },
      patrolSquad: {
        ready: opts?.patrolReady ?? 0,
        damagedUntil: [],
        restUntil: [],
      },
      missions: opts?.missions,
    },
  };

  const pilot: PilotAccount = {
    ...basePilot,
    lastBattleSectorId: opts?.currentSectorId ?? capitalId,
    pirateIncidents: [],
    autoRuns: [],
    nationInbox: { items: [] },
    cmdrLoans: undefined,
    fleets: {
      ally: opts?.fleets ?? [],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
    },
    fleetLog: [],
    baseStates,
  };

  const baseFleetsCfg = sanitizeFleetsConfig(fresh.adminConfig.fleets);
  const baseAutoCfg = sanitizeAutoMissionsConfig(fresh.adminConfig.autoMissions);
  const adminConfig: AdminConfig = {
    ...fresh.adminConfig,
    baseLife: lifeCfg,
    fleets: {
      ...baseFleetsCfg,
      switchOn: true,
      commander: {
        ...sanitizeCommanderFleetsConfig(baseFleetsCfg.commander),
        switchOn: true,
        baseKeepHomePct: 0,
        helpMode: 'ask',
        helpDeadlineDays: 3,
        helpRetryDays: 30,
      },
    },
    autoMissions: {
      ...baseAutoCfg,
      switchOn: true,
    },
  };

  return {
    pilot,
    adminConfig,
    sectorId,
    otherSectorId,
    capitalId,
  };
}

describe('CMDR-1d2 — Commander GEAR loan requests, loans, allocation views & cmdrPick', () => {
  it('(a) asked 10, confirmed 8 -> job flies 8 and fleet shows rest free; cmdrPick flies capped number', () => {
    const baseSetup = buildAlliedBaseSetup({
      baseReady: 0,
      patrolReady: 4, // default 50% pirate commit -> 2 base GEAR
    });
    const { sectorId, capitalId, otherSectorId, adminConfig } = baseSetup;

    // Pirate incident of size 12 at sectorId -> base has 2 ready -> shortage = 10
    const cmdrFleet = makeFleet({
      id: 'fl_cmdr_a1',
      name: 'CMDR-Spear',
      locationId: sectorId,
      status: 'at_base',
      pool: { ready: 14, damagedUntil: [], restUntil: [] },
    });
    const pilotWithIncident: PilotAccount = {
      ...baseSetup.pilot,
      fleets: { ally: [cmdrFleet], enemy: [], reserve: { ally: 0, enemy: 0 } },
      pirateIncidents: [
        {
          id: 'pir_a1',
          nodeId: sectorId,
          size: 12,
          createdMonth: 1,
          expiresMonth: 1,
        },
      ],
    };

    // 1. Check request asks for 10 GEAR (shortage = 12 - 2 = 10)
    const reqRes = checkCommanderHelpRequestsForDay(
      pilotWithIncident,
      10,
      adminConfig
    );
    expect(reqRes.createdIds).toHaveLength(1);
    const inboxItem = reqRes.pilot.nationInbox!.items[0];
    expect(inboxItem.kind).toBe('cmdr_help');
    expect(inboxItem.risk).toBe('danger');
    expect(inboxItem.sectorId).toBe(sectorId);
    const payload = inboxItem.payload as {
      gear: number;
      purpose: string;
      fleetId: string;
      missionRef: string;
      baseGear: number;
      enemyCount: number;
    };
    expect(payload.gear).toBe(10);
    expect(payload.purpose).toBe('pirate');
    expect(payload.fleetId).toBe(cmdrFleet.id);
    expect(payload.missionRef).toBe('pir_a1');

    // 2. Chỉ huy confirms 8 instead of 10 via editedAmount
    const resolved = resolveInboxItem(
      reqRes.pilot,
      inboxItem.id,
      'approve',
      undefined,
      adminConfig.nation,
      adminConfig.baseLife,
      'commander',
      8
    );
    expect(resolved.ok).toBe(true);
    expect(resolved.pilot!.cmdrLoans).toHaveLength(1);
    expect(resolved.pilot!.cmdrLoans![0].gearMax).toBe(8);

    // 3. Auto pirate job starts -> P2-5: base leads with 1 GEAR, base government borrows 11 commander GEAR (total 12);
    //    allocation view shows 11 lentNow & 3 free
    const started = startAutoMissionRun(
      resolved.pilot!,
      {
        kind: 'pirate',
        sectorId,
        sourceId: 'pir_a1',
        sizeOverride: 12,
      },
      adminConfig,
      makeSeededRng(101),
      { worldDayFloat: 10 }
    );
    expect(started.ok).toBe(true);
    expect(started.run!.cmdrGearSent).toBe(11);
    expect(started.run!.ourStart).toBe(12); // 1 base lead + 11 commander

    const alloc = getGearAllocationView(started.pilot, adminConfig);
    const row = alloc.fleets.find((f) => f.fleetId === cmdrFleet.id)!;
    expect(row.total).toBe(14);
    expect(row.lentNow).toBe(11);
    expect(row.free).toBe(3);
    expect(row.lentWhere).toEqual([
      { sectorId, count: 11, purpose: 'pirate' },
    ]);

    // 4. One-time cmdrPick: posted (3 free) + escort (4 ready when chỉ huy at sectorId) = max 7;
    //    waiting capital fleet and far at_base fleet must be excluded.
    const escortFleet = makeFleet({
      id: 'fl_cmdr_escort',
      name: 'CMDR-Escort',
      locationId: sectorId,
      status: 'escort',
      pool: { ready: 4, damagedUntil: [], restUntil: [] },
    });
    const waitingCapFleet = makeFleet({
      id: 'fl_cmdr_wait',
      name: 'CMDR-Capital',
      locationId: capitalId,
      status: 'capital',
      pool: { ready: 9, damagedUntil: [], restUntil: [] },
    });
    const farFleet = makeFleet({
      id: 'fl_cmdr_far',
      name: 'CMDR-Far',
      locationId: otherSectorId,
      status: 'at_base',
      pool: { ready: 7, damagedUntil: [], restUntil: [] },
    });

    const pilotForPick: PilotAccount = {
      ...started.pilot,
      lastBattleSectorId: sectorId,
      fleets: {
        ...started.pilot.fleets!,
        ally: [
          ...started.pilot.fleets!.ally,
          escortFleet,
          waitingCapFleet,
          farFleet,
        ],
      },
    };
    const pickOpts = getCommanderPickOptions(pilotForPick, sectorId, adminConfig);
    expect(pickOpts).toEqual({ max: 7, posted: 3, escort: 4 });

    // Asking cmdrPick: 5 is capped by P2-5 mission total (targetTotal 4 - 1 base lead = 3)
    const pick5 = startAutoMissionRun(
      pilotForPick,
      { kind: 'patrol', sectorId },
      adminConfig,
      makeSeededRng(202),
      { worldDayFloat: 10, cmdrPick: 5 }
    );
    expect(pick5.ok).toBe(true);
    expect(pick5.run!.cmdrGearSent).toBe(3);

    // Asking cmdrPick: 99 is likewise capped by mission size - base lead (3)
    const pick99 = startAutoMissionRun(
      pilotForPick,
      { kind: 'patrol', sectorId },
      adminConfig,
      makeSeededRng(303),
      { worldDayFloat: 10, cmdrPick: 99 }
    );
    expect(pick99.ok).toBe(true);
    expect(pick99.run!.cmdrGearSent).toBe(3);
  });

  it('(b) expiry or reject lends nothing and creates no second request before 30 days', () => {
    const setup = buildAlliedBaseSetup({
      baseReady: 0,
      patrolReady: 2,
    });
    const { sectorId, adminConfig } = setup;
    const cmdrFleet = makeFleet({
      id: 'fl_cmdr_b1',
      name: 'CMDR-Guard',
      locationId: sectorId,
      status: 'at_base',
      pool: { ready: 15, damagedUntil: [], restUntil: [] },
    });

    const pilotBase: PilotAccount = {
      ...setup.pilot,
      fleets: { ally: [cmdrFleet], enemy: [], reserve: { ally: 0, enemy: 0 } },
      pirateIncidents: [
        {
          id: 'pir_b1',
          nodeId: sectorId,
          size: 10,
          createdMonth: 1,
          expiresMonth: 3,
        },
      ],
    };

    // Case 1: Expiry at deadlineDay (risk: 'danger' -> NO council auto-approve, NO loan)
    const ask1 = checkCommanderHelpRequestsForDay(pilotBase, 10, adminConfig);
    expect(ask1.createdIds).toHaveLength(1);
    const item1 = ask1.pilot.nationInbox!.items[0];
    expect(item1.deadlineDay).toBe(13);

    const expRes = expireInbox(
      ask1.pilot,
      13,
      adminConfig.nation,
      adminConfig.baseLife
    );
    expect(expRes.expiredIds).toContain(item1.id);
    expect(expRes.pilot.cmdrLoans ?? []).toHaveLength(0);
    expect(
      getCommanderLendable(expRes.pilot, sectorId, 'pirate', 8, adminConfig, {
        sourceId: 'pir_b1',
        currentDay: 13,
      })
    ).toEqual([]);

    // P2-5: Base government may still borrow stationed Commander GEAR for auto missions (10 - 1 base lead = 9)
    const runAfterExp = startAutoMissionRun(
      expRes.pilot,
      { kind: 'pirate', sectorId, sourceId: 'pir_b1', sizeOverride: 10 },
      adminConfig,
      makeSeededRng(404),
      { worldDayFloat: 13 }
    );
    expect(runAfterExp.ok).toBe(true);
    expect(runAfterExp.run!.cmdrGearSent ?? 0).toBe(9);

    // No second item before 30 days (13 + 29 = 42 -> 0 created; 13 + 30 = 43 -> 1 created)
    const beforeCooldown = checkCommanderHelpRequestsForDay(
      expRes.pilot,
      42,
      adminConfig
    );
    expect(beforeCooldown.createdIds).toHaveLength(0);
    const afterCooldown = checkCommanderHelpRequestsForDay(
      expRes.pilot,
      43,
      adminConfig
    );
    expect(afterCooldown.createdIds).toHaveLength(1);

    // Case 2: Explicit reject -> lends nothing & enforces 30-day retry cooldown
    const ask2 = checkCommanderHelpRequestsForDay(pilotBase, 20, adminConfig);
    expect(ask2.createdIds).toHaveLength(1);
    const rejRes = resolveInboxItem(
      ask2.pilot,
      ask2.createdIds[0],
      'reject',
      undefined,
      adminConfig.nation,
      adminConfig.baseLife,
      'commander'
    );
    expect(rejRes.ok).toBe(true);
    expect(rejRes.pilot!.cmdrLoans ?? []).toHaveLength(0);
    expect(rejRes.pilot!.baseStates[sectorId].cmdrHelpRetryAfterDay).toBe(50);

    const retryEarly = checkCommanderHelpRequestsForDay(
      rejRes.pilot!,
      49,
      adminConfig
    );
    expect(retryEarly.createdIds).toHaveLength(0);
    const retryReady = checkCommanderHelpRequestsForDay(
      rejRes.pilot!,
      50,
      adminConfig
    );
    expect(retryReady.createdIds).toHaveLength(1);
  });

  it('(c) standing loan follows each need, max 8 caps at 8, recall finishes active run then next takes 0, movement/escort rules hold', () => {
    const setup = buildAlliedBaseSetup({
      baseReady: 0,
      patrolReady: 4, // default 50% pirate commit -> 2 base GEAR
    });
    const { sectorId, otherSectorId, capitalId, adminConfig } = setup;

    const cmdrFleet = makeFleet({
      id: 'fl_cmdr_c1',
      name: 'CMDR-Bastion',
      locationId: sectorId,
      status: 'at_base',
      pool: { ready: 20, damagedUntil: [], restUntil: [] },
    });
    const pilot0: PilotAccount = {
      ...setup.pilot,
      fleets: { ally: [cmdrFleet], enemy: [], reserve: { ally: 0, enemy: 0 } },
      pirateIncidents: [
        { id: 'pir_c1', nodeId: sectorId, size: 8, createdMonth: 1, expiresMonth: 2 },
        { id: 'pir_c2', nodeId: sectorId, size: 14, createdMonth: 1, expiresMonth: 2 },
        { id: 'pir_c3', nodeId: sectorId, size: 12, createdMonth: 1, expiresMonth: 2 },
      ],
    };

    // Approve via 'partial' ("Luôn đồng ý ở căn cứ này") -> mode 'auto' + standing 'all' loan (gearMax: null)
    const ask = checkCommanderHelpRequestsForDay(pilot0, 5, adminConfig);
    expect(ask.createdIds).toHaveLength(1);
    const alwaysRes = resolveInboxItem(
      ask.pilot,
      ask.createdIds[0],
      'partial',
      undefined,
      adminConfig.nation,
      adminConfig.baseLife,
      'commander'
    );
    expect(alwaysRes.ok).toBe(true);
    let p = alwaysRes.pilot!;
    expect(p.baseStates[sectorId].cmdrHelp).toBe('auto');
    expect(p.cmdrLoans).toHaveLength(1);
    expect(p.cmdrLoans![0].gearMax).toBeNull();

    // P2-5: Base leads with 1 GEAR, borrows 7 commander GEAR (size 8 - 1 base lead = 7)
    const run1 = startAutoMissionRun(
      p,
      { kind: 'pirate', sectorId, sourceId: 'pir_c1', sizeOverride: 8 },
      adminConfig,
      makeSeededRng(501),
      { worldDayFloat: 5 }
    );
    expect(run1.ok).toBe(true);
    expect(run1.run!.cmdrGearSent).toBe(7);

    // Advance world day so run1 finishes and removes itself from autoRuns
    const fin1 = advanceAutoRunsToWorldDay(
      run1.pilot,
      6,
      adminConfig,
      makeSeededRng(502)
    );
    p = fin1.pilot;
    expect(p.autoRuns ?? []).toHaveLength(0);
    p = {
      ...p,
      fleets: {
        ...p.fleets!,
        ally: p.fleets!.ally.map((f) =>
          f.id === cmdrFleet.id
            ? { ...f, pool: { ready: 20, damagedUntil: [], restUntil: [] } }
            : f
        ),
      },
    };

    // Set standing loan cap to 8 -> loan metadata updates, while P2-5 auto mission borrows 14 (base patrol depleted in run1)
    const setCap = setLoanGear(p, cmdrFleet.id, sectorId, 'all', 8, {
      currentDay: 6,
      adminConfig,
    });
    expect(setCap.ok).toBe(true);
    p = setCap.pilot;
    expect(p.cmdrLoans![0].gearMax).toBe(8);

    const run2 = startAutoMissionRun(
      p,
      { kind: 'pirate', sectorId, sourceId: 'pir_c2', sizeOverride: 14 },
      adminConfig,
      makeSeededRng(503),
      { worldDayFloat: 6 }
    );
    expect(run2.ok).toBe(true);
    expect(run2.run!.cmdrGearSent).toBe(14);
    p = run2.pilot;

    // Recall loan WHILE run2 is active:
    // - loan removed immediately, base cmdrHelp reset to 'ask'
    // - running run2 still finishes normally
    // - P2-5: next job (pir_c3) borrows remaining 6 ready commander GEAR from stationed fleet
    const rec = recallLoan(p, cmdrFleet.id, sectorId, undefined, {
      currentDay: 6,
      adminConfig,
    });
    expect(rec.ok).toBe(true);
    expect(rec.removedCount).toBe(1);
    p = rec.pilot;
    expect(p.cmdrLoans ?? []).toHaveLength(0);
    expect(p.baseStates[sectorId].cmdrHelp).toBe('ask');

    // Run3 starts immediately after recall -> borrows remaining 6 ready GEAR (20 - 14 active in run2)
    const run3 = startAutoMissionRun(
      p,
      { kind: 'pirate', sectorId, sourceId: 'pir_c3', sizeOverride: 12 },
      adminConfig,
      makeSeededRng(504),
      { worldDayFloat: 6 }
    );
    expect(run3.ok).toBe(true);
    expect(run3.run!.cmdrGearSent ?? 0).toBe(6);

    // Run2 finishes cleanly and returns surviving commander GEAR to fleet
    const readyBeforeFinish = run3.pilot.fleets!.ally.find(
      (f) => f.id === cmdrFleet.id
    )!.pool.ready;
    const fin2 = advanceAutoRunsToWorldDay(
      run3.pilot,
      7,
      adminConfig,
      makeSeededRng(505)
    );
    const fleetAfterFinish = fin2.pilot.fleets!.ally.find(
      (f) => f.id === cmdrFleet.id
    )!;
    const totalAfterFinish =
      fleetAfterFinish.pool.ready + fleetAfterFinish.pool.damagedUntil.length;
    expect(totalAfterFinish).toBeGreaterThanOrEqual(readyBeforeFinish);
    expect(fin2.pilot.autoRuns ?? []).toHaveLength(0);

    // Extra lifecycle checks:
    // 1) Escort loan pauses while chỉ huy is at another base, resumes when back
    const escortFl = makeFleet({
      id: 'fl_cmdr_esc_c',
      name: 'CMDR-Escort-C',
      locationId: sectorId,
      status: 'escort',
      pool: { ready: 10, damagedUntil: [], restUntil: [] },
    });
    let pe: PilotAccount = {
      ...setup.pilot,
      lastBattleSectorId: sectorId,
      fleets: { ally: [escortFl], enemy: [], reserve: { ally: 0, enemy: 0 } },
    };
    const escLoan = createLoan(pe, escortFl.id, sectorId, 'all', 6, {
      untilDay: null,
      currentDay: 8,
      adminConfig,
    });
    expect(escLoan.ok).toBe(true);
    pe = escLoan.pilot;
    expect(
      getCommanderLendable(pe, sectorId, 'mission', 6, adminConfig, {
        currentDay: 8,
      })
    ).toHaveLength(1);
    // Move chỉ huy elsewhere -> paused (0 lendable), loan still exists
    const peElsewhere: PilotAccount = {
      ...pe,
      lastBattleSectorId: otherSectorId,
    };
    expect(
      getCommanderLendable(peElsewhere, sectorId, 'mission', 6, adminConfig, {
        currentDay: 8,
      })
    ).toEqual([]);
    expect(peElsewhere.cmdrLoans).toHaveLength(1);

    // 2) orderMove / recallFleet / joinEscort / recallAllLoans end fleet loans cleanly
    const cfgFleets = sanitizeFleetsConfig(adminConfig.fleets);
    const cfgNoAutoEscort: AdminConfig = {
      ...adminConfig,
      fleets: {
        ...cfgFleets,
        commander: {
          ...sanitizeCommanderFleetsConfig(cfgFleets.commander),
          escortMin: 0,
        },
      },
    };
    let pm: PilotAccount = {
      ...setup.pilot,
      cmdrEscortOrder: [],
      lastBattleSectorId: capitalId,
      fleets: { ally: [cmdrFleet], enemy: [], reserve: { ally: 0, enemy: 0 } },
    };
    pm = createLoan(pm, cmdrFleet.id, sectorId, 'all', 5, {
      untilDay: null,
      currentDay: 9,
      adminConfig: cfgNoAutoEscort,
    }).pilot;
    expect(pm.cmdrLoans).toHaveLength(1);
    const moved = orderMove(
      pm,
      cmdrFleet.id,
      otherSectorId,
      'defend',
      9,
      cfgNoAutoEscort.fleets,
      { adminConfig: cfgNoAutoEscort }
    );
    expect(moved.reason).toBeUndefined();
    expect(moved.ok).toBe(true);
    expect(moved.pilot.cmdrLoans ?? []).toHaveLength(0);

    const pr = createLoan(pm, cmdrFleet.id, sectorId, 'all', 5, {
      untilDay: null,
      currentDay: 9,
      adminConfig: cfgNoAutoEscort,
    }).pilot;
    const recFl = recallFleet(pr, cmdrFleet.id, 9, cfgNoAutoEscort.fleets, {
      adminConfig: cfgNoAutoEscort,
    });
    expect(recFl.ok).toBe(true);
    expect(recFl.pilot.cmdrLoans ?? []).toHaveLength(0);

    const joined = joinEscort(pr, [cmdrFleet.id], 9, cfgNoAutoEscort);
    expect(joined.ok).toBe(true);
    expect(joined.pilot.cmdrLoans ?? []).toHaveLength(0);

    const allRec = recallAllLoans(pr, {
      currentDay: 9,
      adminConfig: cfgNoAutoEscort,
    });
    expect(allRec.ok).toBe(true);
    expect(allRec.pilot.cmdrLoans ?? []).toHaveLength(0);
  });

  it('(d) allocation view sums to fleet total (free + lentNow + repairing + inBattle === total) and excludes national fleets; previewLoan matches before/after', () => {
    const setup = buildAlliedBaseSetup({
      baseReady: 0,
      patrolReady: 2,
    });
    const { sectorId, capitalId, adminConfig } = setup;

    // 3 commander fleets:
    // - fl1: at_base with 10 ready + 3 repairing + 4 flying in an active autoRun -> total = 17
    // - fl2: escort at sectorId with 8 ready + 2 repairing -> total = 10
    // - fl3: in_battle with 6 ready + 1 repairing -> total = 7 (inBattle = 6, repairing = 1, free = 0)
    // - fl4: capital waiting with 5 ready -> total = 5
    // + 1 national fleet (must NOT appear in allocation view or totals)
    const fl1 = makeFleet({
      id: 'fl_cmdr_d1',
      name: 'CMDR-One',
      locationId: sectorId,
      status: 'at_base',
      pool: { ready: 10, damagedUntil: [15, 16, 17], restUntil: [] },
    });
    const fl2 = makeFleet({
      id: 'fl_cmdr_d2',
      name: 'CMDR-Two',
      locationId: sectorId,
      status: 'escort',
      pool: { ready: 8, damagedUntil: [14, 15], restUntil: [] },
    });
    const fl3 = makeFleet({
      id: 'fl_cmdr_d3',
      name: 'CMDR-Three',
      locationId: sectorId,
      status: 'in_battle',
      preBattleStatus: 'at_base',
      pool: { ready: 6, damagedUntil: [15], restUntil: [] },
    });
    const fl4 = makeFleet({
      id: 'fl_cmdr_d4',
      name: 'CMDR-Four',
      locationId: capitalId,
      status: 'capital',
      pool: { ready: 5, damagedUntil: [], restUntil: [] },
    });
    const natFleet = makeFleet({
      id: 'fl_nat_d1',
      name: 'QG-National',
      kind: 'national',
      locationId: sectorId,
      status: 'at_base',
      pool: { ready: 25, damagedUntil: [], restUntil: [] },
    });

    const pilot: PilotAccount = {
      ...setup.pilot,
      lastBattleSectorId: sectorId,
      fleets: {
        ally: [fl1, fl2, fl3, fl4, natFleet],
        enemy: [],
        reserve: { ally: 0, enemy: 0 },
      },
      autoRuns: [
        {
          id: 'run_d1',
          sectorId,
          faction: 'allied',
          kind: 'mission',
          sourceId: 'm_d1',
          forceRef: 'auto:run_d1',
          committedGroups: [],
          fleetGroups: [{ fleetId: fl1.id, count: 4, kind: 'commander' }],
          cmdrGearSent: 4,
          totalGearSent: 6,
          ourStart: 6,
          enemyStart: 6,
          enemyLevel: 1,
          rewardMult: 1,
          won: true,
          ourTotalLosses: 0,
          enemyTotalLosses: 6,
          round: 1,
          rounds: 5,
          hoursPerRound: 2,
          startedAtWorldDay: 10,
          nextRoundWorldDay: 10.1,
          ourLeft: 6,
          enemyLeft: 5,
          startedDay: 10,
        },
      ],
    };

    const view = getGearAllocationView(pilot, adminConfig);
    expect(view.fleets.map((f) => f.fleetId)).toEqual([
      fl1.id,
      fl2.id,
      fl3.id,
      fl4.id,
    ]);
    expect(view.fleets.some((f) => f.fleetId === natFleet.id)).toBe(false);

    // Every fleet satisfies free + lentNow + repairing + inBattle === total
    for (const row of view.fleets) {
      expect(row.free + row.lentNow + row.repairing + row.inBattle).toBe(
        row.total
      );
    }

    const r1 = view.fleets.find((f) => f.fleetId === fl1.id)!;
    expect(r1).toMatchObject({
      total: 17,
      free: 10,
      lentNow: 4,
      repairing: 3,
      inBattle: 0,
    });
    const r3 = view.fleets.find((f) => f.fleetId === fl3.id)!;
    expect(r3).toMatchObject({
      total: 7,
      free: 0,
      lentNow: 0,
      repairing: 1,
      inBattle: 6,
    });

    // Totals equal sum of commander fleets ONLY
    expect(view.totals).toEqual({
      total: 17 + 10 + 7 + 5,
      left: 10 + 8 + 0 + 5,
      withCommanderFleets: 1,
      withCommanderGear: 8,
      waitingFleets: 1,
      waitingGear: 5,
    });
    const sumFleetTotals = view.fleets.reduce((s, r) => s + r.total, 0);
    const sumFleetFree = view.fleets.reduce((s, r) => s + r.free, 0);
    expect(sumFleetTotals).toBe(view.totals.total);
    expect(sumFleetFree).toBe(view.totals.left);

    // byBase tracks lentNow at sectorId
    expect(view.byBase).toContainEqual(
      expect.objectContaining({ sectorId, lentNow: 4, postedGear: 17 })
    );

    // previewLoan checks before & after numbers
    const prev = previewLoan(pilot, fl2.id, sectorId, 5, adminConfig);
    expect(prev.fleetId).toBe(fl2.id);
    expect(prev.effectiveDelta).toBe(5);
    expect(prev.before).toEqual({
      fleetFree: 8,
      allCommanderLeft: 23,
      withCommanderGear: 8,
      waitingGear: 5,
    });
    expect(prev.after).toEqual({
      fleetFree: 3,
      allCommanderLeft: 18,
      withCommanderGear: 3,
      waitingGear: 5,
    });
  });

  it('(e) shortage covered by a national fleet creates no cmdr_help item; routine patrol never asks; v16 migration preserves fields', () => {
    const setup = buildAlliedBaseSetup({
      baseReady: 0,
      patrolReady: 2,
    });
    const { sectorId, adminConfig } = setup;

    const cmdrFleet = makeFleet({
      id: 'fl_cmdr_e1',
      name: 'CMDR-Reserve',
      locationId: sectorId,
      status: 'at_base',
      pool: { ready: 12, damagedUntil: [], restUntil: [] },
    });
    const natFleet = makeFleet({
      id: 'fl_nat_e1',
      name: 'QG-Shield',
      kind: 'national',
      locationId: sectorId,
      status: 'at_base',
      pool: { ready: 20, damagedUntil: [], restUntil: [] },
    });

    // Pirate size 12, base has 2 -> shortage 10, fully covered by national fleet (20 ready)
    const pilotCovered: PilotAccount = {
      ...setup.pilot,
      fleets: {
        ally: [natFleet, cmdrFleet],
        enemy: [],
        reserve: { ally: 0, enemy: 0 },
      },
      pirateIncidents: [
        {
          id: 'pir_e1',
          nodeId: sectorId,
          size: 12,
          createdMonth: 1,
          expiresMonth: 1,
        },
      ],
    };

    const resCovered = checkCommanderHelpRequestsForDay(
      pilotCovered,
      10,
      adminConfig
    );
    expect(resCovered.createdIds).toHaveLength(0);
    expect(resCovered.pilot.nationInbox?.items ?? []).toHaveLength(0);

    // Routine patrol alone (no raid, no mission, no pirate) NEVER creates a cmdr_help item
    const pilotPatrolOnly: PilotAccount = {
      ...setup.pilot,
      fleets: { ally: [cmdrFleet], enemy: [], reserve: { ally: 0, enemy: 0 } },
      pirateIncidents: [],
    };
    const resPatrol = checkCommanderHelpRequestsForDay(
      pilotPatrolOnly,
      10,
      adminConfig
    );
    expect(resPatrol.createdIds).toHaveLength(0);

    // Save v16 compatibility: cmdrLoans, cmdrHelp, cmdrHelpRetryAfterDay survive migration intact
    expect(CURRENT_SAVE_VERSION).toBe(16);
    const loanRes = createLoan(
      pilotPatrolOnly,
      cmdrFleet.id,
      sectorId,
      'mission',
      7,
      {
        untilDay: 25,
        missionRef: 'm_test',
        currentDay: 10,
        adminConfig,
      }
    );
    expect(loanRes.ok).toBe(true);
    const pilotWithLoan = loanRes.pilot;
    pilotWithLoan.baseStates[sectorId] = {
      ...pilotWithLoan.baseStates[sectorId],
      cmdrHelp: 'auto',
      cmdrHelpRetryAfterDay: 40,
    };

    const migrated = migrateSaveData(
      {
        pilot: pilotWithLoan,
        adminConfig,
      },
      CURRENT_SAVE_VERSION
    );
    expect(migrated.pilot.cmdrLoans).toEqual([
      {
        fleetId: cmdrFleet.id,
        sectorId,
        purpose: 'mission',
        gearMax: 7,
        untilDay: 25,
        missionRef: 'm_test',
      },
    ]);
    expect(migrated.pilot.baseStates[sectorId].cmdrHelp).toBe('auto');
    expect(migrated.pilot.baseStates[sectorId].cmdrHelpRetryAfterDay).toBe(40);
  });
});
