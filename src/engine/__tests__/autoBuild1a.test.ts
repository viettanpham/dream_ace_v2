import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type {
  AdminConfig,
  BaseLifeBuildingDef,
  BaseLifeConfig,
  BaseLifeState,
  BaseRuntimeState,
  PilotAccount,
} from '../../types/game';
import {
  advanceAutoRunsToWorldDay,
  DEFAULT_AUTO_MISSIONS_CONFIG,
  startAutoMissionRun,
} from '../autoMissions';
import {
  canBuild,
  completeFinishedBuildingsForLife,
  getBaseBuildCrews,
  getStaffUsage,
  getUsedBuildSlots,
  NO_SLOT_BUILDING_IDS,
  startBaseBuild,
  toCompletedBuildingInputs,
} from '../baseBuildingsEngine';
import {
  applyMonthlyEnemyEconomy,
  computeBaseMonthlyCrShare,
  computeBaseMonthlyUpkeep,
  getBaseGarrisonCap,
  getBaseUnscaledGarrisonCap,
  tryAutoRefillBaseGarrison,
} from '../baseEconomy';
import { initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { getBaseModifiers } from '../baseModifiers';
import { getBaseMk } from '../baseTypes';
import { getEffectiveBattleCeiling } from '../battleSize';
import { initEnemyFactionState } from '../enemyFaction';
import { DEFAULT_FORCE_COMMIT_CONFIG } from '../forceCommit';
import { getIncomingGarrisonCount } from '../gearRecovery';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
} from '../migration';
import { cloneNationConfig, DEFAULT_NATION_CONFIG } from '../nationConfig';

function makeLife(overrides: Partial<BaseLifeState> = {}): BaseLifeState {
  return {
    tier: 1,
    pop: 100_000,
    supply: 100,
    score: 50,
    traits: [],
    fund: 5_000_000,
    garrison: { ready: 0, damagedUntil: [], restUntil: [] },
    support: { ready: 0, damagedUntil: [], restUntil: [] },
    localSquad: { ready: 0, damagedUntil: [], restUntil: [] },
    patrolSquad: { ready: 0, damagedUntil: [], restUntil: [] },
    buildings: [],
    lastUpdateDay: 1,
    ...overrides,
  };
}

function make12Catalog(): BaseLifeBuildingDef[] {
  return Array.from({ length: 12 }, (_, idx) => ({
    id: `test_b_${idx + 1}`,
    nameVi: `Test ${idx + 1}`,
    nameEn: `Test ${idx + 1}`,
    maxLevel: 3,
    minTier: 1,
    capitalOnly: false,
    costByLevel: [100, 200, 300],
    daysByLevel: [5, 5, 5],
    effectsByLevel: [{}, {}, {}],
  }));
}

describe('AUTO-BUILD-1a — crews, core no-slot, upgrade effects, capital leaks', () => {
  it('1) new capital runs 10 builds and refuses the 11th with crews_busy; getBaseBuildCrews matches MK/baseType values', () => {
    const cfg: BaseLifeConfig = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.life = true;
    cfg.switches.buildings = true;
    cfg.buildings.catalog = make12Catalog();

    const basePilot = initBaseLife(
      createFreshCampaignState('CrewsTest', 'striker').pilot,
      cfg
    );
    const capitalNode = getMapNodes().find((n) => n.baseType === 'capital')!;
    expect(capitalNode).toBeDefined();

    let pilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [capitalNode.id]: {
          ...basePilot.baseStates[capitalNode.id],
          faction: 'allied',
          status: 'operational',
          life: {
            ...basePilot.baseStates[capitalNode.id].life!,
            fund: 1_000_000,
            buildings: [],
          },
        },
      },
    };

    for (let i = 1; i <= 10; i++) {
      const res = startBaseBuild(
        pilot,
        capitalNode.id,
        `test_b_${i}`,
        'base',
        cfg,
        10
      );
      expect(res.ok).toBe(true);
      pilot = res.pilot!;
      const bState = pilot.baseStates[capitalNode.id].life!.buildings.find(
        (b) => b.id === `test_b_${i}`
      );
      expect(bState?.buildDays).toBe(res.days);
      expect(bState?.buildDays).toBeGreaterThan(0);
    }

    const eleventh = startBaseBuild(
      pilot,
      capitalNode.id,
      'test_b_11',
      'base',
      cfg,
      10
    );
    expect(eleventh.ok).toBe(false);
    expect(eleventh.reason).toBe('crews_busy');

    // Crew counts across base types and MK levels
    expect(getBaseBuildCrews(makeLife(), 'outpost', cfg)).toBe(1);
    expect(getBaseBuildCrews(makeLife(), 'fortress', cfg)).toBe(2);
    const mk2Outpost = makeLife({
      buildings: [
        { id: 'khu_dan_cu', level: 10, doneDay: null },
        { id: 'ben_tau', level: 10, doneDay: null },
        { id: 'mo_rong', level: 2, doneDay: null },
      ],
    });
    expect(getBaseMk(mk2Outpost, 'outpost')).toBe(2);
    expect(getBaseBuildCrews(mk2Outpost, 'outpost', cfg)).toBe(3);

    const mk15Capital = makeLife({
      tier: 5,
      mkFloor: 14,
      capitalScaled: true,
      buildings: [
        { id: 'mo_rong', level: 15, doneDay: null },
        { id: 'khu_dan_cu', level: 135, doneDay: null },
      ],
    });
    expect(getBaseMk(mk15Capital, 'capital')).toBe(15);
    expect(getBaseBuildCrews(mk15Capital, 'capital', cfg)).toBe(12);
  });

  it('2) outpost with khu_dan_cu 3 + two other buildings at 3 can build mo_rong and reaches MK-I', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.life = true;
    cfg.switches.buildings = true;

    expect(NO_SLOT_BUILDING_IDS).toEqual([
      'khu_dan_cu',
      'cho',
      'trung_tam_chi_huy',
      'mo_rong',
    ]);

    const basePilot = initBaseLife(
      createFreshCampaignState('SlotTest', 'striker').pilot,
      cfg
    );
    const outpostNode = getMapNodes().find((n) => n.baseType === 'outpost')!;

    const life = makeLife({
      tier: 1,
      fund: 500_000,
      buildings: [
        { id: 'khu_dan_cu', level: 3, doneDay: null },
        { id: 'ben_tau', level: 3, doneDay: null },
        { id: 'kho_tiep_te', level: 3, doneDay: null },
      ],
    });
    expect(getUsedBuildSlots(life)).toBe(2);
    expect(
      canBuild(life, 'mo_rong', cfg, 1, { baseType: 'outpost' }).ok
    ).toBe(true);

    const pilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [outpostNode.id]: {
          ...basePilot.baseStates[outpostNode.id],
          faction: 'allied',
          status: 'operational',
          life,
        },
      },
    };

    const started = startBaseBuild(
      pilot,
      outpostNode.id,
      'mo_rong',
      'base',
      cfg,
      1
    );
    expect(started.ok).toBe(true);
    const startedLife = started.pilot!.baseStates[outpostNode.id].life!;
    const expState = startedLife.buildings.find((b) => b.id === 'mo_rong')!;
    expect(expState.doneDay).not.toBeNull();

    const completed = completeFinishedBuildingsForLife(
      startedLife,
      outpostNode.id,
      true,
      expState.doneDay!,
      cfg
    );
    expect(getBaseMk(completed.life, 'outpost')).toBe(1);
  });

  it('3) khu_dan_cu Lv1 under upgrade still gives popCapPct 20 and a new Lv0 building gives nothing', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.life = true;
    cfg.switches.buildings = true;

    const life = makeLife({
      tier: 1,
      buildings: [
        { id: 'khu_dan_cu', level: 1, doneDay: 50, buildDays: 10 },
        { id: 'ben_tau', level: 0, doneDay: 50, buildDays: 10 },
      ],
    });

    const completedInputs = toCompletedBuildingInputs(life.buildings);
    expect(completedInputs).toEqual([{ id: 'khu_dan_cu', level: 1 }]);

    const mods = getBaseModifiers(
      {
        baseType: 'outpost',
        tier: life.tier,
        traits: [],
        buildings: completedInputs,
        pop: life.pop,
      },
      cfg
    );
    const baseMods = getBaseModifiers(
      {
        baseType: 'outpost',
        tier: life.tier,
        traits: [],
        buildings: [],
        pop: life.pop,
      },
      cfg
    );
    expect(mods.popCapMultPct - baseMods.popCapMultPct).toBe(20);
    expect(mods.repairFeePct).toBe(0);
    expect(mods.repairDaysMinus).toBe(0);

    // Staff & upkeep also keep current level during upgrade and ignore Lv0
    const lifeWithOnlyKhuDanCu = makeLife({
      tier: 1,
      buildings: [{ id: 'khu_dan_cu', level: 1, doneDay: null }],
    });
    expect(getStaffUsage(life, cfg)).toEqual(
      getStaffUsage(lifeWithOnlyKhuDanCu, cfg)
    );
    expect(computeBaseMonthlyUpkeep(life, cfg)).toBe(
      computeBaseMonthlyUpkeep(lifeWithOnlyKhuDanCu, cfg)
    );
  });

  it('4) capital auto patrol commits <= battle ceiling and its repair fee matches trimmed losses', () => {
    const admin: AdminConfig = {
      ...createDefaultAdminConfig(),
      autoMissions: { ...DEFAULT_AUTO_MISSIONS_CONFIG, switchOn: true },
      forceCommit: { ...DEFAULT_FORCE_COMMIT_CONFIG, switchOn: true },
      baseLife: {
        ...cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG),
        switches: {
          ...cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG).switches,
          life: true,
          security: true,
          garrison: true,
          missions: true,
        },
      },
    };
    const basePilot = initBaseLife(
      createFreshCampaignState('AutoCapTest', 'striker').pilot,
      admin.baseLife
    );
    const capitalNode = getMapNodes().find((n) => n.baseType === 'capital')!;
    const startFund = 1_000_000;
    const capLife = basePilot.baseStates[capitalNode.id].life!;
    const pilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [capitalNode.id]: {
          ...basePilot.baseStates[capitalNode.id],
          faction: 'allied',
          status: 'operational',
          life: {
            ...capLife,
            fund: startFund,
            buildings: [],
            patrolSquad: { ready: 5000, damagedUntil: [], restUntil: [] },
            garrison: { ready: 5000, damagedUntil: [], restUntil: [] },
            localSquad: { ready: 5000, damagedUntil: [], restUntil: [] },
            support: { ready: 0, damagedUntil: [], restUntil: [] },
          },
        },
      },
    };

    const ceiling = getEffectiveBattleCeiling(admin);
    const started = startAutoMissionRun(
      pilot,
      { kind: 'patrol', sectorId: capitalNode.id },
      admin,
      () => 0.5,
      { worldDayFloat: 10 }
    );
    expect(started.ok).toBe(true);
    const run = started.run!;
    const committedTotal =
      run.committedGroups.reduce(
        (acc, g) => acc + g.regularCount + g.spareCount,
        0
      ) + (run.fleetGroups ?? []).reduce((acc, g) => acc + g.count, 0);
    expect(committedTotal).toBeLessThanOrEqual(ceiling);
    expect(run.ourStart).toBe(committedTotal);
    expect(run.ourStart).toBeLessThanOrEqual(ceiling);

    // Advance past final round to trigger finalize & repair fee deduction
    const endDay =
      run.startedAtWorldDay +
      Math.ceil((run.rounds * run.hoursPerRound) / 24) +
      2;
    const advanced = advanceAutoRunsToWorldDay(
      started.pilot,
      endDay,
      admin,
      () => 0.5
    );
    const finalBs = advanced.pilot.baseStates[capitalNode.id];
    const finalLife = finalBs.life!;
    const hist = finalBs.autoRunHistory?.[0];
    expect(hist).toBeDefined();
    expect(hist!.shipsLost).toBeLessThanOrEqual(ceiling);
    const feePerUnit = Math.round(admin.baseLife!.garrison.repairFee);
    const repairFeePaid = startFund + hist!.baseCr - finalLife.fund;
    const baseDamagedCount =
      (finalLife.garrison?.damagedUntil.length ?? 0) +
      (finalLife.patrolSquad?.damagedUntil.length ?? 0) +
      (finalLife.localSquad?.damagedUntil.length ?? 0) +
      (finalLife.support?.damagedUntil.length ?? 0) +
      (finalLife.spareDamagedUntil?.length ?? 0);
    expect(baseDamagedCount).toBeLessThanOrEqual(hist!.shipsLost);
    expect(repairFeePaid).toBe(baseDamagedCount * feePerUnit);
  });

  it('5) enemy capital with 2,000,000 CR does not recruit past basic cap when monthly income < upkeep', () => {
    const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    cfg.switches.life = true;
    cfg.switches.garrison = true;
    cfg.switches.economy = true;

    const nationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nationCfg.switches.enemyLeaders = true;
    nationCfg.enemy.economy = {
      ...nationCfg.enemy.economy!,
      enabled: true,
    };

    const fresh = createFreshCampaignState('FoeCapTest', 'striker').pilot;
    const initialized = initBaseLife(
      {
        ...fresh,
        worldClock: {
          ...(fresh.worldClock ?? {
            lastTickAt: 0,
            speedMode: '1x' as const,
            secondsPerDay: 60,
            paused: false,
          }),
          worldDay: 30,
        },
      },
      cfg,
      () => 0.5
    );
    const enemyCapNode = getMapNodes().find(
      (n) =>
        n.baseType === 'capital' &&
        initialized.baseStates[n.id]?.faction === 'hostile'
    )!;
    expect(enemyCapNode).toBeDefined();

    const rawLife = initialized.baseStates[enemyCapNode.id].life!;
    const basicCap = getBaseUnscaledGarrisonCap(rawLife, 'capital', cfg);
    const fullCap = getBaseGarrisonCap(rawLife, 'capital', cfg);
    expect(fullCap).toBeGreaterThan(basicCap);

    // Put garrison right at basicCap with 2,000,000 CR fund and upkeep where monthly CR share < upkeep(+1)
    const testCfg = cloneBaseLifeConfig(cfg);
    testCfg.garrison.upkeepPerGearMonth = 500;
    const capState: BaseRuntimeState = {
      ...initialized.baseStates[enemyCapNode.id],
      faction: 'hostile',
      status: 'operational',
      life: {
        ...rawLife,
        fund: 2_000_000,
        garrison: { ready: basicCap, damagedUntil: [], restUntil: [] },
      },
    };
    const monthlyShare = computeBaseMonthlyCrShare(
      enemyCapNode,
      capState,
      testCfg,
      'hostile'
    );
    const projectedUpkeep = computeBaseMonthlyUpkeep(
      {
        ...capState.life!,
        garrison: {
          ...capState.life!.garrison,
          ready: basicCap + 1,
        },
      },
      testCfg
    );
    expect(monthlyShare).toBeLessThan(projectedUpkeep);

    const foe = {
      ...initEnemyFactionState({
        seed: 'FOE-CAP-SEED',
        baseStates: initialized.baseStates,
        nationCfg,
        month: 1,
      }),
      fund: 2_000_000,
    };
    const pilot: PilotAccount = {
      ...initialized,
      enemyFaction: foe,
      baseStates: {
        ...initialized.baseStates,
        [enemyCapNode.id]: capState,
      },
    };

    // Enemy monthly refill loop must not recruit past basicCap
    const afterEnemyMonth = applyMonthlyEnemyEconomy(
      pilot,
      pilot.baseStates,
      2,
      30,
      testCfg,
      nationCfg
    );
    const afterLife = afterEnemyMonth.pilot.baseStates[enemyCapNode.id].life!;
    const afterTotal =
      afterLife.garrison.ready +
      afterLife.garrison.damagedUntil.length +
      getIncomingGarrisonCount(afterLife.garrison);
    expect(afterTotal).toBeLessThanOrEqual(basicCap);

    // Direct tryAutoRefillBaseGarrison also respects the same gate above basicCap
    const directRefillLife = tryAutoRefillBaseGarrison(
      capState.life!,
      'capital',
      true,
      30,
      testCfg,
      0,
      undefined,
      0,
      monthlyShare
    );
    const directTotal =
      directRefillLife.garrison.ready +
      directRefillLife.garrison.damagedUntil.length +
      getIncomingGarrisonCount(directRefillLife.garrison);
    expect(directTotal).toBe(basicCap);
  });
});
