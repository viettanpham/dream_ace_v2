import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type {
  AdminConfig,
  BaseLifeState,
  BaseRuntimeState,
  PilotAccount,
} from '../../types/game';
import {
  advanceAutoRunsToWorldDay,
  DEFAULT_AUTO_MISSIONS_CONFIG,
  getAutoRunView,
  setBaseAutoOrder,
  startAutoMissionRun,
  tickAutoMissionsForDay,
  tickAutoOrdersForDay,
} from '../autoMissions';
import { DEFAULT_BASE_BUFFS_CONFIG, getBaseBuffView } from '../baseBuffs';
import {
  applySecurityJump,
  initBaseLife,
  recordSecurityEvent,
} from '../baseLife';
import { DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { applyMissionBattleWin } from '../baseMissions';
import {
  DEFAULT_FORCE_COMMIT_CONFIG,
  planBattleForceCommit,
} from '../forceCommit';
import {
  createDefaultAdminConfig,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import { DEFAULT_PIRATES_CONFIG, spawnOnMonth } from '../pirates';
import { createDefaultPilotAccount } from '../stats';
import { useGameStore } from '../../store/useGameStore';
import { translate } from '../../i18n';
import { formatWorldNewsEntry } from '../../utils/worldNewsFormat';

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 2,
    pop: 20000,
    supply: 100,
    score: 40,
    traits: [],
    fund: 1000,
    garrison: { ready: 6, damagedUntil: [], restUntil: [] },
    support: { ready: 0, damagedUntil: [], restUntil: [] },
    localSquad: { ready: 4, damagedUntil: [], restUntil: [] },
    patrolSquad: { ready: 4, damagedUntil: [], restUntil: [] },
    buildings: [],
    lastUpdateDay: 1,
    ...overrides,
  };
}

function makeBaseAdmin(): AdminConfig {
  const admin = createDefaultAdminConfig();
  return {
    ...admin,
    autoMissions: { ...DEFAULT_AUTO_MISSIONS_CONFIG, switchOn: true },
    baseLife: {
      ...(admin.baseLife ?? DEFAULT_BASE_LIFE_CONFIG),
      switches: {
        ...(admin.baseLife ?? DEFAULT_BASE_LIFE_CONFIG).switches,
        life: true,
        security: true,
        garrison: true,
        missions: true,
      },
    },
    baseBuffs: {
      ...(admin.baseBuffs ?? DEFAULT_BASE_BUFFS_CONFIG),
      switchOn: true,
    },
    forceCommit: {
      ...(admin.forceCommit ?? DEFAULT_FORCE_COMMIT_CONFIG),
      switchOn: true,
    },
    pirates: {
      ...(admin.pirates ?? DEFAULT_PIRATES_CONFIG),
      enabled: true,
      spawnChancePerMonth: 0,
    },
  };
}

function setupPilotWithBase(
  admin: AdminConfig,
  sectorId: string,
  faction: 'allied' | 'hostile',
  lifeOverrides: Partial<BaseLifeState> = {}
): PilotAccount {
  const basePilot = initBaseLife(
    createDefaultPilotAccount(),
    admin.baseLife,
    () => 0.5,
    undefined,
    1,
    admin.nation,
    admin.forceCommit,
    admin.baseTypes
  );
  const prev = basePilot.baseStates[sectorId];
  const updatedBase: BaseRuntimeState = {
    ...prev,
    faction,
    status: 'operational',
    underAttack: false,
    life: makeLife(lifeOverrides),
    autoOrders: {
      patrol: { on: true, untilDay: null, setBy: 'default' },
      pirate: { on: true, untilDay: null, setBy: 'default' },
    },
  };
  return {
    ...basePilot,
    credits: 500,
    nationFund: 200,
    campaignMonth: 4,
    worldClock: {
      ...basePilot.worldClock,
      worldDay: 1,
      lastSimDay: 1,
    },
    baseStates: {
      ...basePilot.baseStates,
      [sectorId]: updatedBase,
    },
  };
}

describe('BR-12 Auto Missions', () => {
  const hooks = {
    onApplyMissionWin: applyMissionBattleWin,
    onSecurityJump: applySecurityJump,
    onRecordSecurityEvent: recordSecurityEvent,
  };

  it('(a) pirate incident expires unanswered -> auto run starts, finishes after 5 rounds, base fund gets split w/o pilot share, Truy quet +2 on win', () => {
    const admin = makeBaseAdmin();
    const alliedNode = getMapNodes().find((n) => n.initialFaction === 'allied')!;
    const pilot0 = setupPilotWithBase(admin, alliedNode.id, 'allied', {
      fund: 1000,
      garrison: { ready: 0, damagedUntil: [], restUntil: [] },
      localSquad: { ready: 0, damagedUntil: [], restUntil: [] },
      patrolSquad: { ready: 4, damagedUntil: [], restUntil: [] },
    });
    const pilotWithPirate: PilotAccount = {
      ...pilot0,
      pirateIncidents: [
        {
          id: 'pir_exp_1',
          nodeId: alliedNode.id,
          size: 4,
          createdMonth: 1,
          expiresMonth: 4,
        },
      ],
    };

    // Low RNG (0.01) -> guaranteed allied win on power roll
    const afterExpiry = spawnOnMonth(
      pilotWithPirate,
      admin.pirates,
      () => 0.01,
      admin.baseLife,
      admin
    );

    expect(afterExpiry.pirateIncidents).toHaveLength(0);
    expect(afterExpiry.autoRuns).toHaveLength(1);
    const run = afterExpiry.autoRuns![0];
    expect(run.kind).toBe('pirate');
    expect(run.rounds).toBe(5);
    expect(run.won).toBe(true);
    expect(afterExpiry.baseStates[alliedNode.id].life?.secMonth?.pirateUnanswered ?? 0).toBe(0);

    // Mid-way check after 2 rounds (4 world hours)
    const midRes = advanceAutoRunsToWorldDay(
      afterExpiry,
      1 + 4 / 24,
      admin,
      () => 0.5,
      hooks
    );
    const midView = getAutoRunView(midRes.pilot, alliedNode.id);
    expect(midView).toHaveLength(1);
    expect(midView[0].round).toBe(2);
    expect(midView[0].rounds).toBe(5);

    // Finish after 5 rounds (10 world hours)
    const creditsBefore = midRes.pilot.credits;
    const gearExpBefore = midRes.pilot.gears[midRes.pilot.activeGearId].exp;
    const fundBefore = midRes.pilot.baseStates[alliedNode.id].life!.fund;
    const nationBefore = midRes.pilot.nationFund ?? 0;

    const endRes = advanceAutoRunsToWorldDay(
      midRes.pilot,
      1 + 10 / 24,
      admin,
      () => 0.5,
      hooks
    );

    expect(endRes.pilot.autoRuns ?? []).toHaveLength(0);
    // Commander gets NO Credit and NO EXP
    expect(endRes.pilot.credits).toBe(creditsBefore);
    expect(endRes.pilot.gears[endRes.pilot.activeGearId].exp).toBe(gearExpBefore);
    // Base fund + nation fund received the reward split (no pilot share)
    expect(endRes.pilot.baseStates[alliedNode.id].life!.fund).toBeGreaterThan(fundBefore);
    expect(endRes.pilot.nationFund ?? 0).toBeGreaterThan(nationBefore);
    // Truy quét buff gained +2 on pirate auto win
    const buffs = getBaseBuffView(endRes.pilot, alliedNode.id, 'vi', admin.baseBuffs);
    const truyQuet = buffs.find((b) => b.id === 'truy_quet');
    expect(truyQuet?.rank).toBe(2);
    // News entry formats cleanly in VI
    expect(endRes.news.length).toBeGreaterThanOrEqual(1);
    const newsText = formatWorldNewsEntry(endRes.news[0], {
      lang: 'vi',
      t: (k, p) => translate('vi', k, p),
      bands: (admin.baseLife ?? DEFAULT_BASE_LIFE_CONFIG).security.bands,
    });
    expect(newsText).toContain('thắng');
    expect(newsText).toContain('CR quỹ căn cứ');
  });

  it('(b) Tu tuan tra fires every 7 days, reserves GEAR from shared pool (defend sees fewer ready GEAR), and manager pauses it on siege without overriding commander', () => {
    const admin = makeBaseAdmin();
    const alliedNode = getMapNodes().find((n) => n.initialFaction === 'allied')!;
    const pilot0 = setupPilotWithBase(admin, alliedNode.id, 'allied', {
      garrison: { ready: 6, damagedUntil: [], restUntil: [] },
      localSquad: { ready: 4, damagedUntil: [], restUntil: [] },
      patrolSquad: { ready: 4, damagedUntil: [], restUntil: [] },
    });
    // Ensure only our test base has ready GEAR so assertions focus cleanly
    const readyBefore =
      pilot0.baseStates[alliedNode.id].life!.garrison.ready +
      (pilot0.baseStates[alliedNode.id].life!.localSquad?.ready ?? 0) +
      (pilot0.baseStates[alliedNode.id].life!.patrolSquad?.ready ?? 0);

    const defendPlanBefore = planBattleForceCommit({
      pilot: pilot0,
      sectorId: alliedNode.id,
      kind: 'defend',
      allyNonBaseCount: 1,
      adminConfig: admin,
      rng: () => 0.5,
    });

    // Day 6: not due yet
    const day6 = tickAutoMissionsForDay(pilot0, 6, admin, () => 0.2, hooks, 6);
    expect(getAutoRunView(day6.pilot, alliedNode.id)).toHaveLength(0);

    // Day 7: Tự tuần tra fires!
    const day7 = tickAutoMissionsForDay(day6.pilot, 7, admin, () => 0.2, hooks, 7);
    const runsAt7 = getAutoRunView(day7.pilot, alliedNode.id);
    expect(runsAt7).toHaveLength(1);
    expect(runsAt7[0].kind).toBe('patrol');

    const readyDuring =
      day7.pilot.baseStates[alliedNode.id].life!.garrison.ready +
      (day7.pilot.baseStates[alliedNode.id].life!.localSquad?.ready ?? 0) +
      (day7.pilot.baseStates[alliedNode.id].life!.patrolSquad?.ready ?? 0);
    expect(readyDuring).toBeLessThan(readyBefore);

    const defendPlanDuring = planBattleForceCommit({
      pilot: day7.pilot,
      sectorId: alliedNode.id,
      kind: 'defend',
      allyNonBaseCount: 1,
      adminConfig: admin,
      rng: () => 0.5,
    });
    expect(defendPlanDuring.ally.totalRequested).toBeLessThan(
      defendPlanBefore.ally.totalRequested
    );

    // Besieged base -> manager turns Tự tuần tra OFF (setBy: 'manager')
    const besiegedPilot: PilotAccount = {
      ...pilot0,
      baseStates: {
        ...pilot0.baseStates,
        [alliedNode.id]: {
          ...pilot0.baseStates[alliedNode.id],
          underAttack: true,
        },
      },
    };
    const pausedByMgr = tickAutoOrdersForDay(besiegedPilot, 8, admin);
    expect(pausedByMgr.baseStates[alliedNode.id].autoOrders?.patrol.on).toBe(false);
    expect(pausedByMgr.baseStates[alliedNode.id].autoOrders?.patrol.setBy).toBe('manager');

    // Commander explicit order (setBy: 'commander') is NEVER overridden by manager on siege
    const cmdOverride = setBaseAutoOrder(
      besiegedPilot,
      alliedNode.id,
      'patrol',
      true,
      3,
      admin.autoMissions
    );
    const afterTickCmd = tickAutoOrdersForDay(cmdOverride, 8, admin);
    expect(afterTickCmd.baseStates[alliedNode.id].autoOrders?.patrol.on).toBe(true);
    expect(afterTickCmd.baseStates[alliedNode.id].autoOrders?.patrol.setBy).toBe('commander');
  });

  it('(c) losses 50% (loser, round up) / 20% (winner, round down) go to BR-11 repair, never permanently removed', () => {
    const admin = makeBaseAdmin();
    const alliedNode = getMapNodes().find((n) => n.initialFaction === 'allied')!;
    // Give base exactly 5 ready patrolSquad GEAR (100% committed on patrol -> ourStart = 5)
    const pilot0 = setupPilotWithBase(admin, alliedNode.id, 'allied', {
      garrison: { ready: 0, damagedUntil: [], restUntil: [] },
      localSquad: { ready: 0, damagedUntil: [], restUntil: [] },
      patrolSquad: { ready: 5, damagedUntil: [], restUntil: [] },
    });

    // Case 1: WIN -> floor(5 * 20 / 100) = 1 lost, goes to BR-11 repair (4 ready + 1 damaged = 5 total)
    const winStart = startAutoMissionRun(
      pilot0,
      { kind: 'patrol', sectorId: alliedNode.id },
      admin,
      () => 0.01,
      { worldDayFloat: 1 }
    );
    expect(winStart.ok).toBe(true);
    expect(winStart.run!.ourStart).toBe(5);
    expect(winStart.run!.won).toBe(true);
    expect(winStart.run!.ourTotalLosses).toBe(1);

    const winEnd = advanceAutoRunsToWorldDay(
      winStart.pilot,
      1 + 10 / 24,
      admin,
      () => 0.5,
      hooks
    );
    const winPool = winEnd.pilot.baseStates[alliedNode.id].life!.patrolSquad!;
    expect(winPool.ready).toBe(4);
    expect(winPool.damagedUntil).toHaveLength(1);
    expect(winPool.restUntil ?? []).toHaveLength(1);
    expect(winPool.ready + winPool.damagedUntil.length).toBe(5);

    // Case 2: LOSS -> ceil(5 * 50 / 100) = 3 lost, goes to BR-11 repair (2 ready + 3 damaged = 5 total)
    const lossStart = startAutoMissionRun(
      pilot0,
      { kind: 'patrol', sectorId: alliedNode.id },
      admin,
      () => 0.999,
      { worldDayFloat: 1 }
    );
    expect(lossStart.ok).toBe(true);
    expect(lossStart.run!.won).toBe(false);
    expect(lossStart.run!.ourTotalLosses).toBe(3);

    const lossEnd = advanceAutoRunsToWorldDay(
      lossStart.pilot,
      1 + 10 / 24,
      admin,
      () => 0.5,
      hooks
    );
    const lossPool = lossEnd.pilot.baseStates[alliedNode.id].life!.patrolSquad!;
    expect(lossPool.ready).toBe(2);
    expect(lossPool.damagedUntil).toHaveLength(3);
    expect(lossPool.restUntil ?? []).toHaveLength(3);
    expect(lossPool.ready + lossPool.damagedUntil.length).toBe(5);
  });

  it('(d) joinAutoRun mid-way starts a real battle with remaining units at rolled level and cancels the auto result', () => {
    const admin = makeBaseAdmin();
    const alliedNode = getMapNodes().find((n) => n.initialFaction === 'allied')!;
    const pilot0 = setupPilotWithBase(admin, alliedNode.id, 'allied', {
      garrison: { ready: 4, damagedUntil: [], restUntil: [] },
      localSquad: { ready: 2, damagedUntil: [], restUntil: [] },
      patrolSquad: { ready: 4, damagedUntil: [], restUntil: [] },
    });

    const started = startAutoMissionRun(
      pilot0,
      { kind: 'patrol', sectorId: alliedNode.id },
      admin,
      () => 0.05,
      { worldDayFloat: 2 }
    );
    expect(started.ok).toBe(true);

    // Advance 2 rounds (4h) so some units are lost on both sides
    const mid = advanceAutoRunsToWorldDay(
      started.pilot,
      2 + 4 / 24,
      admin,
      () => 0.5,
      hooks
    );
    const activeRun = mid.pilot.autoRuns![0];
    expect(activeRun.round).toBe(2);
    expect(activeRun.enemyLeft).toBeGreaterThan(0);

    // Load into store & join mid-way
    useGameStore.setState({
      pilot: mid.pilot,
      adminConfig: admin,
      screen: 'HANGAR',
      battle: null,
    });

    const joined = useGameStore.getState().joinAutoRun(activeRun.id);
    expect(joined).toBe(true);

    const st = useGameStore.getState();
    expect(st.screen).toBe('BATTLE');
    expect(st.battle).not.toBeNull();
    expect(st.pilot.autoRuns ?? []).toHaveLength(0);

    const enemyUnits = st.battle!.units.filter((u) => u.side === 'enemy');
    expect(enemyUnits).toHaveLength(activeRun.enemyLeft);
    for (const eu of enemyUnits) {
      expect(eu.level).toBe(activeRun.enemyLevel);
    }
    const baseAllies = st.battle!.units.filter(
      (u) => u.side === 'ally' && u.garrisonFrom === alliedNode.id
    );
    expect(baseAllies).toHaveLength(activeRun.ourLeft);

    // Advancing clock afterwards emits NO auto result because the run was cancelled
    const later = advanceAutoRunsToWorldDay(
      st.pilot,
      3,
      admin,
      () => 0.5,
      hooks
    );
    expect(later.changed).toBe(false);
    expect(later.news).toHaveLength(0);
  });

  it('(e) enemy base runs Tu tuan tra and gains Tuan phong; old saves load at v16 with default orders', () => {
    const admin = makeBaseAdmin();
    const hostileNode = getMapNodes().find((n) => n.initialFaction === 'hostile')!;
    const pilot0 = setupPilotWithBase(admin, hostileNode.id, 'hostile', {
      garrison: { ready: 8, damagedUntil: [], restUntil: [] },
      localSquad: { ready: 4, damagedUntil: [], restUntil: [] },
      patrolSquad: { ready: 4, damagedUntil: [], restUntil: [] },
    });

    // Day 7: hostile base starts Tự tuần tra
    const day7 = tickAutoMissionsForDay(pilot0, 7, admin, () => 0.01, hooks, 7);
    const hostileRuns = getAutoRunView(day7.pilot, hostileNode.id);
    expect(hostileRuns).toHaveLength(1);
    expect(hostileRuns[0].kind).toBe('patrol');

    // Finish 5 rounds (10h) -> hostile base wins and gains Tuần phòng
    const done = advanceAutoRunsToWorldDay(
      day7.pilot,
      7 + 10 / 24,
      admin,
      () => 0.5,
      hooks
    );
    const buffs = getBaseBuffView(done.pilot, hostileNode.id, 'vi', admin.baseBuffs);
    const tuanPhong = buffs.find((b) => b.id === 'tuan_phong');
    expect(tuanPhong?.rank).toBeGreaterThanOrEqual(1);

    // Old save without autoOrders or adminConfig.autoMissions loads at v16 with default orders
    const legacyPilot = createDefaultPilotAccount();
    const rawBaseStates: Record<string, Record<string, unknown>> = {};
    for (const [k, v] of Object.entries(legacyPilot.baseStates)) {
      const copy: Record<string, unknown> = { ...v };
      delete copy.autoOrders;
      rawBaseStates[k] = copy;
    }
    const rawSave = {
      pilot: {
        ...legacyPilot,
        baseStates: rawBaseStates,
      },
      adminConfig: {},
    };
    const migrated = migrateSaveData(rawSave, CURRENT_SAVE_VERSION);
    expect(CURRENT_SAVE_VERSION).toBe(16);
    expect(migrated.adminConfig.autoMissions?.switchOn).toBe(true);
    expect(migrated.adminConfig.autoMissions?.autoPatrolEveryDays).toBe(7);
    const sampleBase = migrated.pilot.baseStates[hostileNode.id];
    expect(sampleBase.autoOrders).toEqual({
      patrol: { on: true, untilDay: null, setBy: 'default' },
      pirate: { on: true, untilDay: null, setBy: 'default' },
    });
  });
});
