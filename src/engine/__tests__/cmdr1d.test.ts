import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type {
  AdminConfig,
  AutoMissionRun,
  BaseLifeConfig,
  Fleet,
  PilotAccount,
} from '../../types/game';
import {
  cancelAutoRunForJoin,
  finalizeAutoMissionRun,
  startAutoMissionRun,
} from '../autoMissions';
import {
  getFrontierPairs,
  registerFleetSupportProvider,
  resolveClashesForDay,
} from '../baseClashes';
import { initBaseLife } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { sanitizeBaseSiegeConfig } from '../baseSiege';
import { createInitialBattleState } from '../combatInit';
import { calculateBattleRewards } from '../combatRewards';
import {
  DEFAULT_FLEET_MISSION_PCT,
  tickFleetsForDay,
} from '../fleets';
import { sanitizeForceCommitConfig } from '../forceCommit';
import {
  applyCommanderWalletRewardShare,
  FLEET_SUPPORT_CLASH_PROVIDER,
  getCommanderLendable,
  planAutoClashFleetSupport,
} from '../fleetSupport';
import {
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';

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

function makeTestFleet(overrides: Partial<Fleet> = {}): Fleet {
  return {
    id: 'fl_test_1',
    name: 'Hạm Quốc Gia 1',
    faction: 'ally',
    kind: 'national',
    role: 'defend',
    flagship: 'corvette',
    locationId: 's1',
    status: 'at_base',
    pool: { ready: 20, damagedUntil: [], restUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT, defend: 100, assault: 100 },
    autoOrders: true,
    admiralId: null,
    ...overrides,
  };
}

function buildRaidedFrontierSetup(): {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  lifeCfg: BaseLifeConfig;
  alliedId: string;
  hostileId: string;
} {
  const fresh = createFreshCampaignState();
  const lifeCfg = makeCleanLifeCfg();
  const basePilot = initBaseLife(
    fresh.pilot,
    lifeCfg,
    undefined,
    'cmdr1d-raid-seed',
    0
  );
  const pair = getFrontierPairs(basePilot).find((p) => {
    const n = getMapNodes().find((x) => x.id === p.alliedId);
    return n && n.baseType !== 'capital';
  })!;

  const cleanAllied = basePilot.baseStates[pair.alliedId];
  const cleanHostile = basePilot.baseStates[pair.hostileId];

  const pilot: PilotAccount = {
    ...basePilot,
    fleets: { ally: [], enemy: [], reserve: { ally: 0, enemy: 0 } },
    fleetLog: [],
    baseStates: {
      ...basePilot.baseStates,
      [pair.alliedId]: {
        ...cleanAllied,
        underAttack: true,
        attackCountdownMonths: 0,
        attackFromSectorId: pair.hostileId,
        raidDeadlineDay: 10,
        buffs: undefined,
        tangVien: undefined,
        life: {
          ...cleanAllied.life!,
          tier: 1,
          traits: [],
          buildings: [],
          effectRows: [],
          pop: 1000,
          score: 50,
          spareDamagedUntil: [],
          garrison: { ready: 4, damagedUntil: [], restUntil: [] },
          localSquad: { ready: 0, damagedUntil: [], restUntil: [] },
          patrolSquad: { ready: 0, damagedUntil: [], restUntil: [] },
        },
      },
      [pair.hostileId]: {
        ...cleanHostile,
        buffs: undefined,
        tangVien: undefined,
        life: {
          ...cleanHostile.life!,
          tier: 1,
          traits: [],
          buildings: [],
          effectRows: [],
          pop: 1000,
          score: 50,
          spareDamagedUntil: [],
          garrison: { ready: 10, damagedUntil: [], restUntil: [] },
          localSquad: { ready: 0, damagedUntil: [], restUntil: [] },
          patrolSquad: { ready: 0, damagedUntil: [], restUntil: [] },
        },
      },
    },
  };

  return {
    pilot,
    adminConfig: fresh.adminConfig,
    lifeCfg,
    alliedId: pair.alliedId,
    hostileId: pair.hostileId,
  };
}

describe('CMDR-1d: Posted fleet raid/clash support, auto-mission lending, keepHome & commander wallet share', () => {
  it('(a) raid 4 vs 10: win rate ~30% without fleet and ~70% with 20 posted national GEAR over 400 seeded rolls', () => {
    const { pilot, adminConfig, lifeCfg, alliedId } = buildRaidedFrontierSetup();
    const siegeCfg = sanitizeBaseSiegeConfig(adminConfig.baseSiege);

    const rngNoFleet = makeSeededRng(101);
    let winsNoFleet = 0;
    const trials = 400;
    for (let i = 0; i < trials; i++) {
      const res = resolveClashesForDay(
        pilot,
        lifeCfg,
        10,
        rngNoFleet,
        siegeCfg,
        null,
        adminConfig.baseBuffs,
        adminConfig.baseCapture,
        adminConfig.nation,
        adminConfig.baseTypes,
        adminConfig.nationBuffs,
        adminConfig
      );
      if (res.news.some((n) => n.kind === 'raid' && n.params?.outcome === 'auto_win')) {
        winsNoFleet += 1;
      }
    }
    const rateNoFleet = winsNoFleet / trials;
    expect(rateNoFleet).toBeGreaterThan(0.24);
    expect(rateNoFleet).toBeLessThan(0.36);

    const pilotWithNat: PilotAccount = {
      ...pilot,
      fleets: {
        ally: [
          makeTestFleet({
            id: 'fl_nat_def',
            locationId: alliedId,
            status: 'at_base',
            pool: { ready: 20, damagedUntil: [], restUntil: [] },
          }),
        ],
        enemy: [],
        reserve: { ally: 0, enemy: 0 },
      },
    };
    const rngWithFleet = makeSeededRng(101);
    let winsWithFleet = 0;
    for (let i = 0; i < trials; i++) {
      const res = resolveClashesForDay(
        pilotWithNat,
        lifeCfg,
        10,
        rngWithFleet,
        siegeCfg,
        null,
        adminConfig.baseBuffs,
        adminConfig.baseCapture,
        adminConfig.nation,
        adminConfig.baseTypes,
        adminConfig.nationBuffs,
        adminConfig
      );
      if (res.news.some((n) => n.kind === 'raid' && n.params?.outcome === 'auto_win')) {
        winsWithFleet += 1;
      }
    }
    const rateWithFleet = winsWithFleet / trials;
    expect(rateWithFleet).toBeGreaterThan(0.64);
    expect(rateWithFleet).toBeLessThan(0.76);
  });

  it('(b) fleet losses enter repair/rest pool and recover via tickFleetsForDay; escort fleets never count', () => {
    const { pilot, adminConfig, lifeCfg, alliedId, hostileId } =
      buildRaidedFrontierSetup();
    const siegeCfg = sanitizeBaseSiegeConfig(adminConfig.baseSiege);

    const pilotWithFleets: PilotAccount = {
      ...pilot,
      fleets: {
        ally: [
          makeTestFleet({
            id: 'fl_nat_loss',
            locationId: alliedId,
            status: 'at_base',
            pool: { ready: 20, damagedUntil: [], restUntil: [] },
          }),
          makeTestFleet({
            id: 'fl_cmdr_escort_away',
            name: 'CMDR-Escort',
            kind: 'commander',
            locationId: 's1',
            status: 'escort',
            pool: { ready: 30, damagedUntil: [], restUntil: [] },
          }),
          makeTestFleet({
            id: 'fl_cmdr_escort_here',
            name: 'CMDR-Escort-Here',
            kind: 'commander',
            locationId: alliedId,
            status: 'escort',
            pool: { ready: 15, damagedUntil: [], restUntil: [] },
          }),
        ],
        enemy: [],
        reserve: { ally: 0, enemy: 0 },
      },
    };

    // Escort fleets NEVER count in auto clash support
    const plan = planAutoClashFleetSupport(
      pilotWithFleets,
      'ally',
      alliedId,
      'defend',
      adminConfig
    );
    expect(plan.totalGearSent).toBe(20);
    expect(plan.cmdrGearSent).toBe(0);
    expect(plan.entries.map((e) => e.fleetId)).toEqual(['fl_nat_loss']);

    // Force loss (rng = 0.999) -> 30% of 20 = 6 GEAR enter damagedUntil & restUntil (never destroyed)
    const loseRes = resolveClashesForDay(
      pilotWithFleets,
      lifeCfg,
      10,
      () => 0.999,
      siegeCfg,
      null,
      adminConfig.baseBuffs,
      adminConfig.baseCapture,
      adminConfig.nation,
      adminConfig.baseTypes,
      adminConfig.nationBuffs,
      adminConfig
    );
    const flAfterLoss = loseRes.pilot.fleets!.ally.find(
      (f) => f.id === 'fl_nat_loss'
    )!;
    expect(flAfterLoss.pool.ready).toBe(14);
    expect(flAfterLoss.pool.damagedUntil.length).toBe(6);
    expect(flAfterLoss.pool.restUntil!.length).toBe(6);
    expect(
      (loseRes.pilot.fleetLog ?? []).some(
        (l) => l.fleetId === 'fl_nat_loss' && l.kind === 'battle'
      )
    ).toBe(true);

    // Escort fleets untouched
    expect(
      loseRes.pilot.fleets!.ally.find((f) => f.id === 'fl_cmdr_escort_away')!
        .pool.ready
    ).toBe(30);
    expect(hostileId).toBeTruthy();

    // Recover all damaged/resting GEAR on later day via tickFleetsForDay
    const maxRecoverDay = Math.max(
      ...flAfterLoss.pool.damagedUntil,
      ...(flAfterLoss.pool.restUntil ?? [])
    );
    const recoveredPilot = tickFleetsForDay(
      loseRes.pilot,
      maxRecoverDay + 1,
      adminConfig
    );
    const flRecovered = recoveredPilot.fleets!.ally.find(
      (f) => f.id === 'fl_nat_loss'
    )!;
    expect(flRecovered.pool.ready).toBe(20);
    expect(flRecovered.pool.damagedUntil.length).toBe(0);
    expect(flRecovered.pool.restUntil!.length).toBe(0);
  });

  it('(c) auto mission short of GEAR borrows posted national fleet & returns it; keepHome activates only when helper fills the gap', () => {
    const { pilot, adminConfig, alliedId } = buildRaidedFrontierSetup();
    const forceCommit100: AdminConfig = {
      ...adminConfig,
      forceCommit: {
        ...sanitizeForceCommitConfig(adminConfig.forceCommit),
        rowBudget: 200,
        rows: {
          local: { defend: 0, assault: 0, patrol: 100, pirate: 100 },
          garrison: { defend: 0, assault: 0, patrol: 100, pirate: 100 },
          orbital: { defend: 0, assault: 0, patrol: 100, pirate: 100 },
          patrol: { defend: 0, assault: 0, patrol: 100, pirate: 100 },
          fleet: { defend: 0, assault: 0, patrol: 100, pirate: 100 },
        },
      },
    };

    // Part 1: Short of GEAR (base 4, enemy 10) + national fleet (10 ready) + commander fleet (10 ready, must NOT join in CMDR-1d)
    const pilotShort: PilotAccount = {
      ...pilot,
      nationForceCommit: undefined,
      nationPolicies: undefined,
      baseStates: {
        ...pilot.baseStates,
        [alliedId]: {
          ...pilot.baseStates[alliedId],
          forceCommit: undefined,
          underAttack: false,
          keepHomePct: 0,
          life: {
            ...pilot.baseStates[alliedId].life!,
            garrison: { ready: 4, damagedUntil: [], restUntil: [] },
          },
        },
      },
      fleets: {
        ally: [
          makeTestFleet({
            id: 'fl_nat_help',
            name: 'Hạm Hỗ Trợ 1',
            kind: 'national',
            locationId: alliedId,
            status: 'at_base',
            pool: { ready: 10, damagedUntil: [], restUntil: [] },
          }),
          makeTestFleet({
            id: 'fl_cmdr_posted',
            name: 'CMDR-1',
            kind: 'commander',
            locationId: alliedId,
            status: 'at_base',
            pool: { ready: 10, damagedUntil: [], restUntil: [] },
          }),
        ],
        enemy: [],
        reserve: { ally: 0, enemy: 0 },
      },
    };

    expect(
      getCommanderLendable(pilotShort, alliedId, 'pirate', 6, forceCommit100)
    ).toEqual([]);

    const started = startAutoMissionRun(
      pilotShort,
      { sectorId: alliedId, kind: 'pirate', sourceId: 'pir_help_1', sizeOverride: 10 },
      forceCommit100,
      makeSeededRng(77),
      { worldDayFloat: 5 }
    );
    expect(started.ok).toBe(true);
    expect(started.run!.ourStart).toBe(10);
    // Since P2-5, auto missions fill 1 base lead GEAR, then Commander GEAR (fl_cmdr_posted: 9), leaving fl_nat_help untouched.
    expect(started.run!.fleetGroups).toEqual([
      { fleetId: 'fl_cmdr_posted', count: 9, kind: 'commander' },
    ]);
    expect(
      started.pilot.fleets!.ally.find((f) => f.id === 'fl_nat_help')!.pool.ready
    ).toBe(10);
    expect(
      started.pilot.fleets!.ally.find((f) => f.id === 'fl_cmdr_posted')!.pool
        .ready
    ).toBe(1);

    // Joining cancels and returns lent GEAR back to fleet pool
    const cancelled = cancelAutoRunForJoin(started.pilot, started.run!.id);
    expect(cancelled.ok).toBe(true);
    expect(
      cancelled.pilot.fleets!.ally.find((f) => f.id === 'fl_cmdr_posted')!.pool
        .ready
    ).toBe(10);

    // Finalizing also returns lent GEAR (ready + damagedUntil === 10)
    const finalized = finalizeAutoMissionRun(
      started.pilot,
      started.run!,
      6,
      forceCommit100,
      makeSeededRng(78)
    );
    const flFinal = finalized.pilot.fleets!.ally.find(
      (f) => f.id === 'fl_cmdr_posted'
    )!;
    expect(flFinal.pool.ready + flFinal.pool.damagedUntil.length).toBe(10);

    // Part 2: keepHome = 30% on 10 garrison GEAR -> keeps 3 home ONLY when helper >= 3
    const makeKeepBase = (helperReady: number): PilotAccount => ({
      ...pilot,
      nationForceCommit: undefined,
      nationPolicies: undefined,
      baseStates: {
        ...pilot.baseStates,
        [alliedId]: {
          ...pilot.baseStates[alliedId],
          forceCommit: undefined,
          underAttack: false,
          keepHomePct: 30,
          life: {
            ...pilot.baseStates[alliedId].life!,
            garrison: { ready: 10, damagedUntil: [], restUntil: [] },
          },
        },
      },
      fleets: {
        ally:
          helperReady > 0
            ? [
                makeTestFleet({
                  id: 'fl_nat_keep',
                  locationId: alliedId,
                  status: 'at_base',
                  pool: { ready: helperReady, damagedUntil: [], restUntil: [] },
                }),
              ]
            : [],
        enemy: [],
        reserve: { ally: 0, enemy: 0 },
      },
    });

    // No helper -> sends all 10
    const runNoHelper = startAutoMissionRun(
      makeKeepBase(0),
      { sectorId: alliedId, kind: 'pirate', sourceId: 'pir_k0', sizeOverride: 10 },
      forceCommit100,
      makeSeededRng(55),
      { worldDayFloat: 5 }
    );
    expect(runNoHelper.run!.committedGroups.reduce((a, g) => a + g.total, 0)).toBe(10);

    // Since P2-5 fill order (lead -> commander -> national -> base top-up):
    // helper with 2 lends 2 national GEAR before base tops up the remaining 7 -> base sends 8, total 10.
    const runSmallHelper = startAutoMissionRun(
      makeKeepBase(2),
      { sectorId: alliedId, kind: 'pirate', sourceId: 'pir_k2', sizeOverride: 10 },
      forceCommit100,
      makeSeededRng(55),
      { worldDayFloat: 5 }
    );
    expect(
      runSmallHelper.run!.committedGroups.reduce((a, g) => a + g.total, 0)
    ).toBe(8);
    expect(runSmallHelper.run!.fleetGroups).toEqual([
      { fleetId: 'fl_nat_keep', count: 2, kind: 'national' },
    ]);
    expect(runSmallHelper.run!.ourStart).toBe(10);

    // Since P2-5 fill order (lead -> commander -> national -> base top-up):
    // helper with 5 lends 5 national GEAR before base tops up 4 more -> base sends 5, total 10.
    const runFullHelper = startAutoMissionRun(
      makeKeepBase(5),
      { sectorId: alliedId, kind: 'pirate', sourceId: 'pir_k5', sizeOverride: 10 },
      forceCommit100,
      makeSeededRng(55),
      { worldDayFloat: 5 }
    );
    expect(
      runFullHelper.run!.committedGroups.reduce((a, g) => a + g.total, 0)
    ).toBe(5);
    expect(runFullHelper.run!.fleetGroups).toEqual([
      { fleetId: 'fl_nat_keep', count: 5, kind: 'national' },
    ]);
    expect(runFullHelper.run!.ourStart).toBe(10);
  });

  it('(d) commander fleet posted at raided base adds power x12; commander reward share lands 100% in pilot wallet CR/WP/EXP with remainder unchanged', () => {
    const { pilot, adminConfig, lifeCfg, alliedId } = buildRaidedFrontierSetup();
    const siegeCfg = sanitizeBaseSiegeConfig(adminConfig.baseSiege);

    const cmdrFleet = makeTestFleet({
      id: 'fl_cmdr_1',
      name: 'CMDR-1',
      kind: 'commander',
      locationId: alliedId,
      status: 'at_base',
      pool: { ready: 10, damagedUntil: [], restUntil: [] },
      missionPct: { ...DEFAULT_FLEET_MISSION_PCT, defend: 100 },
    });
    const pilotWithCmdr: PilotAccount = {
      ...pilot,
      credits: 1000,
      warPoints: 50,
      nationFund: 5000,
      nationWp: 100,
      fleets: { ally: [cmdrFleet], enemy: [], reserve: { ally: 0, enemy: 0 } },
    };

    // Power x12 check on posted commander fleet
    const plan = planAutoClashFleetSupport(
      pilotWithCmdr,
      'ally',
      alliedId,
      'defend',
      adminConfig
    );
    expect(plan.cmdrGearSent).toBe(10);
    expect(plan.totalPower).toBe(120);

    // Raid records attribution and pays commander share via CMDR-1d3 (new money; nation fund unchanged)
    const raidRes = resolveClashesForDay(
      pilotWithCmdr,
      lifeCfg,
      10,
      () => 0.01,
      siegeCfg,
      null,
      adminConfig.baseBuffs,
      adminConfig.baseCapture,
      adminConfig.nation,
      adminConfig.baseTypes,
      adminConfig.nationBuffs,
      adminConfig
    );
    expect(raidRes.fleetEvents?.length).toBe(1);
    expect(raidRes.fleetEvents![0].cmdrGearSent).toBe(10);
    expect(raidRes.fleetEvents![0].totalGearSent).toBe(14);
    expect(raidRes.fleetEvents![0].paidCr).toBeGreaterThan(0);
    expect(raidRes.pilot.credits).toBe(1000 + (raidRes.fleetEvents![0].paidCr ?? 0));
    expect(raidRes.pilot.nationFund).toBe(5000);

    // Auto mission WIN with 10 base GEAR + 10 commander GEAR (50% share)
    const baseRun: AutoMissionRun = {
      id: 'auto_cmdr_share_test',
      sectorId: alliedId,
      faction: 'allied',
      kind: 'patrol',
      sourceId: null,
      forceRef: 'auto:auto_cmdr_share_test',
      committedGroups: [{ group: 'garrison', regularCount: 10, spareCount: 0, total: 10 }],
      ourStart: 20,
      enemyStart: 10,
      enemyLevel: 5,
      rewardMult: 1,
      won: true,
      ourTotalLosses: 0,
      enemyTotalLosses: 8,
      round: 5,
      rounds: 5,
      hoursPerRound: 2,
      startedAtWorldDay: 10,
      nextRoundWorldDay: 11,
      ourLeft: 20,
      enemyLeft: 2,
      startedDay: 10,
    };

    // Baseline without commander fleet
    const baselineRes = finalizeAutoMissionRun(
      pilotWithCmdr,
      baseRun,
      11,
      adminConfig,
      () => 0.5
    );
    const totalBaseCr =
      baselineRes.pilot.baseStates[alliedId].life!.fund -
      pilotWithCmdr.baseStates[alliedId].life!.fund;
    const totalNationCr =
      (baselineRes.pilot.nationFund ?? 0) - (pilotWithCmdr.nationFund ?? 0);
    const totalBaseWp =
      (baselineRes.pilot.baseStates[alliedId].life!.fundWp ?? 0) -
      (pilotWithCmdr.baseStates[alliedId].life!.fundWp ?? 0);
    const totalNationWp =
      (baselineRes.pilot.nationWp ?? 0) - (pilotWithCmdr.nationWp ?? 0);
    expect(totalBaseCr + totalNationCr).toBeGreaterThan(0);

    // With 50% commander fleet share
    const cmdrRun: AutoMissionRun = {
      ...baseRun,
      fleetGroups: [{ fleetId: 'fl_cmdr_1', count: 10, kind: 'commander' }],
      cmdrGearSent: 10,
      totalGearSent: 20,
      cmdrKills: 4,
    };
    const cmdrRes = finalizeAutoMissionRun(
      pilotWithCmdr,
      cmdrRun,
      11,
      adminConfig,
      () => 0.5
    );
    const walletCrDelta = cmdrRes.pilot.credits - pilotWithCmdr.credits;
    const walletWpDelta = cmdrRes.pilot.warPoints - pilotWithCmdr.warPoints;
    const keptBaseCr =
      cmdrRes.pilot.baseStates[alliedId].life!.fund -
      pilotWithCmdr.baseStates[alliedId].life!.fund;
    const keptNationCr =
      (cmdrRes.pilot.nationFund ?? 0) - (pilotWithCmdr.nationFund ?? 0);
    const keptBaseWp =
      (cmdrRes.pilot.baseStates[alliedId].life!.fundWp ?? 0) -
      (pilotWithCmdr.baseStates[alliedId].life!.fundWp ?? 0);
    const keptNationWp =
      (cmdrRes.pilot.nationWp ?? 0) - (pilotWithCmdr.nationWp ?? 0);

    expect(walletCrDelta).toBe(Math.round((totalBaseCr + totalNationCr) * 0.5));
    expect(walletCrDelta + keptBaseCr + keptNationCr).toBe(
      totalBaseCr + totalNationCr
    );
    expect(walletWpDelta + keptBaseWp + keptNationWp).toBe(
      totalBaseWp + totalNationWp
    );
    expect(
      (cmdrRes.pilot.fleetLog ?? []).some(
        (l) => typeof l.textVi === 'string' && l.textVi.includes('vào ví chỉ huy')
      )
    ).toBe(true);
    expect(cmdrRes.pilot.baseStates[alliedId].autoRunHistory?.[0]?.cmdrGearSent).toBe(10);

    // Generic CR + WP + EXP wallet share check
    const beforeExp = pilotWithCmdr.gears[pilotWithCmdr.activeGearId].exp;
    const walletExpRes = applyCommanderWalletRewardShare(
      pilotWithCmdr,
      {
        cr: 1000,
        wp: 100,
        exp: 40,
        cmdrGearSent: 10,
        totalGearSent: 20,
        fleetId: 'fl_cmdr_1',
        fleetLabel: 'CMDR-1',
        sectorId: alliedId,
        day: 11,
      },
      adminConfig
    );
    expect(walletExpRes.cmdrCr).toBe(500);
    expect(walletExpRes.cmdrWp).toBe(50);
    expect(walletExpRes.cmdrExp).toBe(20);
    expect(walletExpRes.restCr).toBe(500);
    expect(walletExpRes.restWp).toBe(50);
    expect(walletExpRes.restExp).toBe(20);
    expect(walletExpRes.pilot.credits).toBe(1500);
    expect(walletExpRes.pilot.warPoints).toBe(100);
    expect(
      walletExpRes.pilot.gears[walletExpRes.pilot.activeGearId].exp
    ).toBe(beforeExp + 20);

    // Save v16 migration keeps optional fields without bumping save version
    const toMigrate: PilotAccount = {
      ...cmdrRes.pilot,
      baseStates: {
        ...cmdrRes.pilot.baseStates,
        [alliedId]: {
          ...cmdrRes.pilot.baseStates[alliedId],
          keepHomePct: 35,
          helpMaxGear: 12,
        },
      },
    };
    const migrated = migrateSaveData(
      { adminConfig, pilot: toMigrate },
      CURRENT_SAVE_VERSION
    );
    expect(CURRENT_SAVE_VERSION).toBe(16);
    expect(migrated.pilot.baseStates[alliedId].keepHomePct).toBe(35);
    expect(migrated.pilot.baseStates[alliedId].helpMaxGear).toBe(12);
    expect(
      migrated.pilot.baseStates[alliedId].autoRunHistory?.[0]?.cmdrGearSent
    ).toBe(10);
  });

  it('(e) manual battle fought by chỉ huy pays reward once (no extra share), and base without fleets gives exact same numbers for the same seed', () => {
    const { pilot, adminConfig, lifeCfg, alliedId } = buildRaidedFrontierSetup();
    const siegeCfg = sanitizeBaseSiegeConfig(adminConfig.baseSiege);

    // 1. Manual battle reward paid once with or without commander escort fleets
    const pilotWithCmdr: PilotAccount = {
      ...pilot,
      fleets: {
        ally: [
          makeTestFleet({
            id: 'fl_cmdr_manual',
            name: 'CMDR-Manual',
            kind: 'commander',
            locationId: alliedId,
            status: 'escort',
            pool: { ready: 10, damagedUntil: [], restUntil: [] },
          }),
        ],
        enemy: [],
        reserve: { ally: 0, enemy: 0 },
      },
    };
    const battleWithCmdr = createInitialBattleState(
      pilotWithCmdr,
      alliedId,
      makeSeededRng(303),
      null,
      adminConfig,
      'patrol'
    );
    const hasCmdrUnits = battleWithCmdr.units.some(
      (u) => u.side === 'ally' && u.forceGroup === 'fleet' && u.fleetId === 'fl_cmdr_manual'
    );
    expect(hasCmdrUnits).toBe(true);
    // Kill all enemy units; compare rewards with commander fleet units vs same enemies without fleet units
    const defeatedWithCmdr = battleWithCmdr.units.map((u) =>
      u.side === 'enemy' ? { ...u, alive: false, hp: 0 } : u
    );
    const defeatedWithoutFleet = defeatedWithCmdr.filter(
      (u) => u.forceGroup !== 'fleet'
    );
    const rewardsWithoutFleet = calculateBattleRewards(
      defeatedWithoutFleet,
      true,
      1,
      alliedId,
      true,
      adminConfig
    );
    const rewardsWithCmdr = calculateBattleRewards(
      defeatedWithCmdr,
      true,
      1,
      alliedId,
      true,
      adminConfig
    );
    expect(rewardsWithoutFleet.creditsGained).toBeGreaterThan(0);
    expect(rewardsWithCmdr.creditsGained).toBe(rewardsWithoutFleet.creditsGained);
    expect(rewardsWithCmdr.warPointsGained).toBe(
      rewardsWithoutFleet.warPointsGained
    );
    expect(rewardsWithCmdr.expGained).toBe(rewardsWithoutFleet.expGained);

    // 2. Base without fleets gives identical clash & auto-mission numbers for same seed
    registerFleetSupportProvider(null);
    const clashWithoutProvider = resolveClashesForDay(
      pilot,
      lifeCfg,
      10,
      makeSeededRng(909),
      siegeCfg,
      null,
      adminConfig.baseBuffs,
      adminConfig.baseCapture,
      adminConfig.nation,
      adminConfig.baseTypes,
      adminConfig.nationBuffs,
      adminConfig
    );
    registerFleetSupportProvider(FLEET_SUPPORT_CLASH_PROVIDER);
    const clashWithProvider = resolveClashesForDay(
      pilot,
      lifeCfg,
      10,
      makeSeededRng(909),
      siegeCfg,
      null,
      adminConfig.baseBuffs,
      adminConfig.baseCapture,
      adminConfig.nation,
      adminConfig.baseTypes,
      adminConfig.nationBuffs,
      adminConfig
    );
    expect(clashWithProvider.news).toEqual(clashWithoutProvider.news);
    expect(clashWithProvider.pilot.baseStates[alliedId]).toEqual(
      clashWithoutProvider.pilot.baseStates[alliedId]
    );

    const autoA = startAutoMissionRun(
      pilot,
      { sectorId: alliedId, kind: 'patrol' },
      adminConfig,
      makeSeededRng(404),
      { worldDayFloat: 5 }
    );
    const autoB = startAutoMissionRun(
      pilot,
      { sectorId: alliedId, kind: 'patrol' },
      adminConfig,
      makeSeededRng(404),
      { worldDayFloat: 5 }
    );
    expect(autoB.ok).toBe(autoA.ok);
    if (autoA.ok && autoB.ok) {
      expect(autoB.run!.ourStart).toBe(autoA.run!.ourStart);
      expect(autoB.run!.enemyStart).toBe(autoA.run!.enemyStart);
      expect(autoB.run!.enemyLevel).toBe(autoA.run!.enemyLevel);
      expect(autoB.run!.won).toBe(autoA.run!.won);
      expect(autoB.run!.ourTotalLosses).toBe(autoA.run!.ourTotalLosses);
      expect(autoB.run!.fleetGroups).toBeUndefined();
    }
  });
});
