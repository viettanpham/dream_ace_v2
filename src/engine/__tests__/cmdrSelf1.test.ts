import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, Fleet, PilotAccount } from '../../types/game';
import {
  advanceAutoRunsToWorldDay,
  DEFAULT_AUTO_MISSIONS_CONFIG,
  tickAutoMissionsForDay,
} from '../autoMissions';
import { initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import {
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  DEFAULT_FLEETS_CONFIG,
  getCommanderPickOptions,
  getFleetSectorDisplayName,
  tickFleetsForDayWithEvents,
} from '../fleets';
import {
  runCommanderSelfFightForDay,
  setFleetSelfFight,
} from '../fleetSelfFight';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
} from '../migration';
import { DEFAULT_NATION_CONFIG } from '../nationConfig';

function makeCommanderFleet(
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
    role: 'patrol',
    status: 'at_base',
    locationId: sectorId,
    pool: { ready: 40, damagedUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: false,
    admiralId: null,
    ...overrides,
  };
}

function makeWorld(opts?: {
  alliedSectors?: string[];
  fleets?: Fleet[];
  lossPctWinner?: number;
}): { pilot: PilotAccount; adminConfig: AdminConfig; baseA: string; baseB: string } {
  const adminConfig = createDefaultAdminConfig();
  adminConfig.baseLife = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  adminConfig.baseLife.switches.life = true;
  adminConfig.baseLife.switches.economy = true;
  adminConfig.baseLife.switches.security = true;
  adminConfig.nation = {
    ...DEFAULT_NATION_CONFIG,
    switches: { ...DEFAULT_NATION_CONFIG.switches, battleFund: true },
  };
  adminConfig.autoMissions = {
    ...DEFAULT_AUTO_MISSIONS_CONFIG,
    switchOn: true,
    rounds: 2,
    hoursPerRound: 2,
    autoPatrolEveryDays: 5,
    baseLeadGear: 1,
    ...(opts?.lossPctWinner !== undefined
      ? { lossPctWinner: opts.lossPctWinner }
      : {}),
  };
  adminConfig.fleets = {
    ...DEFAULT_FLEETS_CONFIG,
    switchOn: true,
    commander: {
      ...DEFAULT_COMMANDER_FLEETS_CONFIG,
      switchOn: true,
      selfFight: { enabled: true, minReadyPct: 30 },
    },
  };

  const fresh = createFreshCampaignState('Tester', 'striker', () => 0.5);
  let pilot = initBaseLife(fresh.pilot, adminConfig.baseLife);

  const nodes = getMapNodes();
  const alliedCap =
    nodes.find((n) => n.baseType === 'capital' && n.initialFaction === 'allied') ??
    nodes[0];
  const otherNode =
    nodes.find((n) => n.id !== alliedCap.id && n.baseType !== 'capital') ??
    nodes[1];

  const baseA = alliedCap.id;
  const baseB = otherNode.id;
  const alliedSet = new Set(opts?.alliedSectors ?? [baseA, baseB]);

  const baseStates: PilotAccount['baseStates'] = { ...pilot.baseStates };
  for (const id of alliedSet) {
    const prev = baseStates[id];
    baseStates[id] = {
      ...(prev ?? {
        sectorId: id,
        faction: 'allied',
        underAttack: false,
        lastEventAt: 0,
      }),
      faction: 'allied',
      status: 'operational',
      autoOrders: {
        patrol: { on: false, untilDay: null, setBy: 'commander' },
        pirate: { on: false, untilDay: null, setBy: 'commander' },
      },
      life: {
        ...(prev?.life ?? {
          tier: 2,
          pop: 200_000,
          supply: 90,
          score: 20,
          traits: [],
          fund: 50_000,
          garrison: { ready: 10, damagedUntil: [] },
          support: { ready: 0, damagedUntil: [] },
          buildings: [],
          lastUpdateDay: 0,
        }),
        garrison: { ready: 10, damagedUntil: [] },
      },
    };
  }

  pilot = {
    ...pilot,
    credits: 10_000,
    warPoints: 500,
    campaignMonth: 3,
    lastBattleSectorId: baseA,
    baseStates,
    pirateIncidents: [],
    worldNews: [],
    fleetLog: [],
    autoRuns: undefined,
    fleets: {
      ally: opts?.fleets ?? [makeCommanderFleet('cmdr_1', 'CMDR-1', baseA)],
      enemy: [],
      reserve: { ally: 0, enemy: 0 },
      commanderInit: true,
    },
  };

  return { pilot, adminConfig, baseA, baseB };
}

describe('CMDR-SELF-1 — VSS Commander fleets self-fight ("Tự đánh")', () => {
  it('1) old save fleet (no selfFight field) fights by default and pilot.credits goes up by the logged amount', () => {
    expect(CURRENT_SAVE_VERSION).toBe(16);
    const { pilot, adminConfig, baseA } = makeWorld();
    // Old save: fleet.selfFight is undefined
    expect(pilot.fleets!.ally[0].selfFight).toBeUndefined();

    const startCredits = pilot.credits;
    // Day 5: starts self run (patrol) -> advance worldDay so run finishes and pays out
    const started = tickAutoMissionsForDay(pilot, 5, adminConfig, () => 0.01);
    const selfRun = (started.pilot.autoRuns ?? []).find(
      (r) => r.selfFleetId === 'cmdr_1'
    );
    expect(selfRun).toBeDefined();
    expect(selfRun!.won).toBe(true);

    // Finish all rounds
    const finished = advanceAutoRunsToWorldDay(
      started.pilot,
      6,
      adminConfig,
      () => 0.01
    );
    expect(finished.pilot.autoRuns).toBeUndefined();
    // No daily worldNews emitted for self runs
    expect(finished.news).toHaveLength(0);

    // Fleet log line matches exact format and credits increased by the exact logged amount
    const baseNameVi = getFleetSectorDisplayName(baseA, 'vi');
    const log = (finished.pilot.fleetLog ?? []).find(
      (entry) => entry.params?.selfFight === true
    );
    expect(log).toBeDefined();
    const loggedCr = Number(log!.params!.cmdrCr);
    const loggedWp = Number(log!.params!.cmdrWp);
    const loggedExp = Number(log!.params!.cmdrExp);
    expect(loggedCr).toBeGreaterThan(0);
    expect(finished.pilot.credits).toBe(startCredits + loggedCr);
    expect(finished.pilot.warPoints).toBe(pilot.warPoints + loggedWp);
    expect(log!.textVi).toBe(
      `CMDR-1 tự đánh tại ${baseNameVi}: thắng, +${loggedCr} CR, +${loggedWp} WP, +${loggedExp} EXP vào ví chỉ huy (CR ${startCredits} → ${finished.pilot.credits})`
    );

    // Monthly selfStats recorded on fleet
    const updatedFleet = finished.pilot.fleets!.ally.find((f) => f.id === 'cmdr_1')!;
    expect(updatedFleet.selfStats).toEqual({
      month: 3,
      cr: loggedCr,
      wp: loggedWp,
      exp: loggedExp,
      battles: 1,
    });
  });

  it('2) off = no run (both per-fleet selfFight.off and global switch disabled)', () => {
    const { pilot, adminConfig, baseA } = makeWorld();
    const turnedOff = setFleetSelfFight(
      pilot,
      'cmdr_1',
      { off: true, mode: 'here' },
      5,
      adminConfig
    );
    const resPerFleet = runCommanderSelfFightForDay(
      turnedOff,
      5,
      adminConfig,
      () => 0.01
    );
    expect(resPerFleet.startedRunIds).toHaveLength(0);
    expect(resPerFleet.pilot.autoRuns).toBeUndefined();

    // Global switch off
    const offCfg: AdminConfig = {
      ...adminConfig,
      fleets: {
        ...adminConfig.fleets!,
        commander: {
          ...adminConfig.fleets!.commander!,
          selfFight: { enabled: false, minReadyPct: 30 },
        },
      },
    };
    const resGlobal = runCommanderSelfFightForDay(
      pilot,
      5,
      offCfg,
      () => 0.01
    );
    expect(resGlobal.startedRunIds).toHaveLength(0);
    expect(resGlobal.pilot.autoRuns).toBeUndefined();
    expect(pilot.fleets!.ally[0].locationId).toBe(baseA);
  });

  it('3) below 30% ready = no run; at 30% ready starts a run', () => {
    const { pilot: basePilot, adminConfig, baseA } = makeWorld();
    const lowFleet = makeCommanderFleet('cmdr_low', 'CMDR-LOW', baseA, {
      maxGear: 100,
      pool: { ready: 29, damagedUntil: [] },
    });
    const pilotLow: PilotAccount = {
      ...basePilot,
      fleets: { ...basePilot.fleets!, ally: [lowFleet] },
    };
    const resLow = runCommanderSelfFightForDay(pilotLow, 5, adminConfig, () => 0.01);
    expect(resLow.startedRunIds).toHaveLength(0);
    expect(resLow.pilot.autoRuns).toBeUndefined();

    const exactFleet = makeCommanderFleet('cmdr_ok', 'CMDR-OK', baseA, {
      maxGear: 100,
      pool: { ready: 30, damagedUntil: [] },
    });
    const pilotOk: PilotAccount = {
      ...basePilot,
      fleets: { ...basePilot.fleets!, ally: [exactFleet] },
    };
    const resOk = runCommanderSelfFightForDay(pilotOk, 5, adminConfig, () => 0.01);
    expect(resOk.startedRunIds).toHaveLength(1);
    expect(resOk.pilot.autoRuns?.[0].selfFleetId).toBe('cmdr_ok');
  });

  it('4) mode "commander" follows commander position when it changes and fights on arrival', () => {
    const { pilot, adminConfig, baseA, baseB } = makeWorld();
    // Fleet starts at baseA, commander is at baseA; switch fleet to mode 'commander'
    let cur = setFleetSelfFight(
      pilot,
      'cmdr_1',
      { mode: 'commander' },
      1,
      adminConfig
    );
    // Commander moves to baseB
    cur = { ...cur, lastBattleSectorId: baseB };

    // Daily self-fight pass orders move to baseB instead of fighting at baseA
    const step1 = runCommanderSelfFightForDay(cur, 2, adminConfig, () => 0.01);
    const movingFleet = step1.pilot.fleets!.ally.find((f) => f.id === 'cmdr_1')!;
    expect(movingFleet.status).toBe('moving');
    expect(movingFleet.targetId).toBe(baseB);
    expect(step1.startedRunIds).toHaveLength(0);

    // Advance travel days until fleet arrives at baseB
    cur = step1.pilot;
    const arriveDay = Math.max(3, (movingFleet.etaDay ?? 10) + 1);
    for (let d = 3; d <= arriveDay; d++) {
      cur = tickFleetsForDayWithEvents(cur, d, adminConfig).pilot;
    }
    const arrivedFleet = cur.fleets!.ally.find((f) => f.id === 'cmdr_1')!;
    expect(arrivedFleet.status).toBe('at_base');
    expect(arrivedFleet.locationId).toBe(baseB);

    // Next daily self-fight pass fights at baseB
    const step2 = runCommanderSelfFightForDay(
      cur,
      arriveDay,
      adminConfig,
      () => 0.01
    );
    expect(step2.startedRunIds).toHaveLength(1);
    expect(step2.pilot.autoRuns?.[0].sectorId).toBe(baseB);
    expect(step2.pilot.autoRuns?.[0].selfFleetId).toBe('cmdr_1');
  });

  it('5) only THIS fleet GEAR is taken and it returns after the run', () => {
    const { pilot: basePilot, adminConfig, baseA } = makeWorld({
      lossPctWinner: 0,
    });
    const fleet1 = makeCommanderFleet('cmdr_1', 'CMDR-1', baseA, {
      pool: { ready: 40, damagedUntil: [] },
    });
    const fleet2 = makeCommanderFleet('cmdr_2', 'CMDR-2', baseA, {
      pool: { ready: 50, damagedUntil: [] },
      selfFight: { off: true, mode: 'here' },
    });
    const pilot: PilotAccount = {
      ...basePilot,
      fleets: { ...basePilot.fleets!, ally: [fleet1, fleet2] },
    };

    const started = runCommanderSelfFightForDay(pilot, 5, adminConfig, () => 0.01);
    expect(started.startedRunIds).toHaveLength(1);
    const run = started.pilot.autoRuns![0];
    expect(run.selfFleetId).toBe('cmdr_1');
    // Only cmdr_1 appears in fleetGroups; cmdr_2 untouched
    expect(run.fleetGroups).toHaveLength(1);
    expect(run.fleetGroups![0].fleetId).toBe('cmdr_1');
    const taken = run.fleetGroups![0].count;
    expect(taken).toBeGreaterThan(0);

    const fl1Mid = started.pilot.fleets!.ally.find((f) => f.id === 'cmdr_1')!;
    const fl2Mid = started.pilot.fleets!.ally.find((f) => f.id === 'cmdr_2')!;
    expect(fl1Mid.pool.ready).toBe(40 - taken);
    expect(fl2Mid.pool.ready).toBe(50);

    // Finish run -> GEAR returns to cmdr_1
    const finished = advanceAutoRunsToWorldDay(
      started.pilot,
      6,
      adminConfig,
      () => 0.01
    );
    const fl1After = finished.pilot.fleets!.ally.find((f) => f.id === 'cmdr_1')!;
    expect(fl1After.pool.ready).toBe(40);
  });

  it('6) manual launch cancels the self run and frees the GEAR', () => {
    const { pilot: basePilot, adminConfig, baseA } = makeWorld();
    const escortFleet = makeCommanderFleet('cmdr_escort', 'CMDR-ESCORT', baseA, {
      status: 'escort',
      pool: { ready: 35, damagedUntil: [] },
    });
    const pilot: PilotAccount = {
      ...basePilot,
      fleets: { ...basePilot.fleets!, ally: [escortFleet] },
    };

    // Start a self run for the escort fleet at baseA
    const started = runCommanderSelfFightForDay(pilot, 5, adminConfig, () => 0.01);
    expect(started.startedRunIds).toHaveLength(1);
    const run = started.pilot.autoRuns![0];
    expect(run.selfFleetId).toBe('cmdr_escort');
    const taken = run.fleetGroups![0].count;
    expect(taken).toBeGreaterThan(0);

    const midFleet = started.pilot.fleets!.ally.find(
      (f) => f.id === 'cmdr_escort'
    )!;
    expect(midFleet.pool.ready).toBe(35 - taken);

    // Commander first: getCommanderPickOptions still counts the self-run GEAR as available!
    const pickOpts = getCommanderPickOptions(started.pilot, baseA, adminConfig);
    expect(pickOpts.escort).toBe(35);
    expect(pickOpts.max).toBe(35);

    // Launch manual battle via store -> cancels the self run and frees all 35 GEAR
    useGameStore.setState({
      pilot: started.pilot,
      adminConfig,
      selectedSectorId: baseA,
      battle: null,
    });
    useGameStore.getState().startBattle(baseA, { kind: 'patrol', cmdrPick: 4 });

    const afterState = useGameStore.getState();
    expect(afterState.battle).not.toBeNull();
    // Self run was cancelled before battle creation
    expect(
      (afterState.pilot.autoRuns ?? []).some((r) => r.id === run.id)
    ).toBe(false);
    // Escort fleet GEAR was returned back to 35 before battle start
    const afterFleet = afterState.pilot.fleets!.ally.find(
      (f) => f.id === 'cmdr_escort'
    )!;
    expect(afterFleet.pool.ready).toBe(35);
  });
});
