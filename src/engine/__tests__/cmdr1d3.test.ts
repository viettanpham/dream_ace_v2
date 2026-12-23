import { describe, expect, it } from 'vitest';
import { BALANCE_CONFIG } from '../../data/balance';
import { getMapNodes } from '../../data/maps';
import type {
  AdminConfig,
  AutoMissionRun,
  BaseLifeConfig,
  CombatUnit,
  Fleet,
  GearUnit,
  PilotAccount,
} from '../../types/game';
import { finalizeAutoMissionRun } from '../autoMissions';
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
import { calculateBattleRewards } from '../combatRewards';
import { DEFAULT_FLEET_MISSION_PCT } from '../fleets';
import { FLEET_SUPPORT_CLASH_PROVIDER } from '../fleetSupport';
import {
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function makeTestFleet(overrides: Partial<Fleet> = {}): Fleet {
  return {
    id: 'fl_test_1',
    name: 'Hạm đội Test',
    faction: 'ally',
    kind: 'national',
    role: 'defend',
    flagship: 'corvette',
    locationId: 's1',
    status: 'at_base',
    pool: { ready: 10, damagedUntil: [], restUntil: [] },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT, defend: 100, assault: 100 },
    autoOrders: true,
    admiralId: null,
    ...overrides,
  };
}

function makeCleanLifeCfg(skirmishesPerUpdate = 0): BaseLifeConfig {
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  cfg.switches.life = true;
  cfg.switches.clashes = true;
  cfg.switches.chiVien = false;
  cfg.clashes.skirmishesPerUpdate = skirmishesPerUpdate;
  cfg.clashes.clashChanceAtMaxPct = 100;
  return cfg;
}

function totalGearExp(gear: GearUnit): number {
  let total = gear.exp;
  for (let lv = 1; lv < gear.level; lv++) {
    total += Math.round(
      BALANCE_CONFIG.expBase * Math.pow(lv, BALANCE_CONFIG.expExponent)
    );
  }
  return total;
}

function makeSyntheticEnemies(
  count: number,
  level: number,
  destroyed: number
): CombatUnit[] {
  const out: CombatUnit[] = [];
  for (let i = 0; i < count; i++) {
    out.push({
      side: 'enemy',
      level,
      isBoss: false,
      alive: i >= destroyed,
    } as CombatUnit);
  }
  return out;
}

function buildFrontierSetup(options?: {
  withRaid?: boolean;
  skirmishesPerUpdate?: number;
  alliedGarrison?: number;
  hostileGarrison?: number;
  gearLevel?: number;
  tensionScore?: number;
}): {
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  lifeCfg: BaseLifeConfig;
  alliedId: string;
  hostileId: string;
  pairCount: number;
} {
  registerFleetSupportProvider(FLEET_SUPPORT_CLASH_PROVIDER);
  const fresh = createFreshCampaignState();
  const adminConfig = fresh.adminConfig;
  const lifeCfg = makeCleanLifeCfg(options?.skirmishesPerUpdate ?? 0);
  const basePilot = initBaseLife(
    fresh.pilot,
    lifeCfg,
    undefined,
    'cmdr1d3-seed',
    0
  );
  const pairs = getFrontierPairs(basePilot);
  const pair =
    pairs.find((p) => {
      const n = getMapNodes().find((x) => x.id === p.alliedId);
      return n && n.baseType !== 'capital';
    }) ?? pairs[0];
  expect(pair).toBeDefined();

  const alliedId = pair.alliedId;
  const hostileId = pair.hostileId;
  const alliedGarrison = options?.alliedGarrison ?? 4;
  const hostileGarrison = options?.hostileGarrison ?? 6;
  const gearLevel = options?.gearLevel ?? 8;
  const tensionScore = options?.tensionScore ?? 45;

  const activeGear = basePilot.gears[basePilot.activeGearId];
  const updatedGears = {
    ...basePilot.gears,
    [basePilot.activeGearId]: {
      ...activeGear,
      level: gearLevel,
      exp: 0,
    },
  };

  const baseStates = { ...basePilot.baseStates };
  // Set score below raidBandKey ('nguy_hiem' >= 70) and above minBandKey ('trung_binh')
  for (const [id, st] of Object.entries(baseStates)) {
    if (st.life) {
      baseStates[id] = {
        ...st,
        life: { ...st.life, score: tensionScore },
      };
    }
  }
  const alliedBs = baseStates[alliedId];
  const hostileBs = baseStates[hostileId];
  baseStates[alliedId] = {
    ...alliedBs,
    underAttack: Boolean(options?.withRaid),
    attackCountdownMonths: 0,
    attackFromSectorId: options?.withRaid ? hostileId : null,
    ...(options?.withRaid ? { raidDeadlineDay: 10 } : {}),
    life: {
      ...alliedBs.life!,
      score: tensionScore,
      fund: 2500,
      fundWp: 40,
      garrison: {
        ...alliedBs.life!.garrison,
        ready: alliedGarrison,
      },
    },
  };
  baseStates[hostileId] = {
    ...hostileBs,
    life: {
      ...hostileBs.life!,
      score: tensionScore,
      fund: 2500,
      fundWp: 40,
      garrison: {
        ...hostileBs.life!.garrison,
        ready: hostileGarrison,
      },
    },
  };

  const pilot: PilotAccount = {
    ...basePilot,
    credits: 1000,
    warPoints: 50,
    nationFund: 5000,
    nationWp: 120,
    gears: updatedGears,
    fleets: { ally: [], enemy: [], reserve: { ally: 0, enemy: 0 } },
    fleetLog: [],
    baseStates,
  };

  return {
    pilot,
    adminConfig,
    lifeCfg,
    alliedId,
    hostileId,
    pairCount: pairs.length,
  };
}

describe('CMDR-1d3 — Automatic fight commander fleet rewards', () => {
  it('(a) automatic raid won with commander + national GEAR pays exact share to wallet and leaves base pot & nation fund unchanged', () => {
    const { pilot, adminConfig, lifeCfg, alliedId, hostileId } =
      buildFrontierSetup({
        withRaid: true,
        skirmishesPerUpdate: 0,
        alliedGarrison: 4,
        hostileGarrison: 6,
        gearLevel: 8,
      });
    const siegeCfg = sanitizeBaseSiegeConfig(adminConfig.baseSiege);

    const cmdrFleet = makeTestFleet({
      id: 'fl_cmdr_1',
      name: 'CMDR-1',
      faction: 'ally',
      kind: 'commander',
      locationId: alliedId,
      status: 'at_base',
      pool: { ready: 10, damagedUntil: [], restUntil: [] },
      missionPct: { ...DEFAULT_FLEET_MISSION_PCT, defend: 100 },
    });
    const natFleet = makeTestFleet({
      id: 'fl_nat_1',
      name: 'NAT-1',
      faction: 'ally',
      kind: 'national',
      locationId: alliedId,
      status: 'at_base',
      pool: { ready: 6, damagedUntil: [], restUntil: [] },
      missionPct: { ...DEFAULT_FLEET_MISSION_PCT, defend: 100 },
    });
    const enemyFleet = makeTestFleet({
      id: 'fl_foe_1',
      name: 'FOE-1',
      faction: 'enemy',
      kind: 'national',
      locationId: hostileId,
      status: 'at_base',
      pool: { ready: 10, damagedUntil: [], restUntil: [] },
      missionPct: { ...DEFAULT_FLEET_MISSION_PCT, assault: 100 },
    });

    const pilotReady: PilotAccount = {
      ...pilot,
      fleets: {
        ally: [cmdrFleet, natFleet],
        enemy: [enemyFleet],
        reserve: { ally: 0, enemy: 0 },
      },
    };
    const startExp = totalGearExp(pilotReady.gears[pilotReady.activeGearId]);
    const startBaseCr = pilotReady.baseStates[alliedId].life!.fund;
    const startBaseWp = pilotReady.baseStates[alliedId].life!.fundWp ?? 0;

    // Ally sent: 4 garrison + 10 CMDR + 6 NAT = 20 (share = 10/20 = 0.5).
    // Enemy sent: 6 garrison + 10 enemy fleet = 16 at level 8.
    const res = resolveClashesForDay(
      pilotReady,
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

    const expectedBaseRew = calculateBattleRewards(
      makeSyntheticEnemies(16, 8, 16),
      true,
      BALANCE_CONFIG.rewardMultDefault,
      alliedId,
      true,
      adminConfig,
      8
    );
    const ratio = 10 / 20;
    const expectedCr = Math.round(expectedBaseRew.creditsGained * ratio);
    const expectedWp = Math.round(expectedBaseRew.warPointsGained * ratio);
    const expectedExp = Math.round(expectedBaseRew.expGained * ratio);

    expect(expectedCr).toBeGreaterThan(0);
    expect(expectedWp).toBeGreaterThan(0);
    expect(expectedExp).toBeGreaterThan(0);

    expect(res.pilot.credits - pilotReady.credits).toBe(expectedCr);
    expect(res.pilot.warPoints - pilotReady.warPoints).toBe(expectedWp);
    expect(totalGearExp(res.pilot.gears[res.pilot.activeGearId]) - startExp).toBe(
      expectedExp
    );

    // New money: base pot and nation fund are untouched
    expect(res.pilot.baseStates[alliedId].life!.fund).toBe(startBaseCr);
    expect(res.pilot.baseStates[alliedId].life!.fundWp ?? 0).toBe(startBaseWp);
    expect(res.pilot.nationFund).toBe(pilotReady.nationFund);
    expect(res.pilot.nationWp).toBe(pilotReady.nationWp);

    // Recorded on fleetEvents, raid news, and fleetLog
    expect(res.fleetEvents?.length).toBe(1);
    expect(res.fleetEvents![0]).toMatchObject({
      kind: 'raid',
      allyWon: true,
      cmdrGearSent: 10,
      totalGearSent: 20,
      paidCr: expectedCr,
      paidWp: expectedWp,
      paidExp: expectedExp,
    });
    const raidNews = res.news.find((n) => n.kind === 'raid');
    expect(raidNews?.params).toMatchObject({
      cmdrGearSent: 10,
      totalGearSent: 20,
      paidCr: expectedCr,
      paidWp: expectedWp,
      paidExp: expectedExp,
    });
    const expectedLog = `CMDR-1: +${expectedCr} CR, +${expectedWp} WP, +${expectedExp} EXP vào ví chỉ huy`;
    expect(res.pilot.fleetLog?.some((l) => l.textVi === expectedLog)).toBe(true);
  });

  it('(b) lost skirmish pays smaller defeat reward from removed enemy GEAR only', () => {
    const { pilot, adminConfig, lifeCfg, alliedId, hostileId, pairCount } =
      buildFrontierSetup({
        withRaid: false,
        skirmishesPerUpdate: 1,
        alliedGarrison: 4,
        hostileGarrison: 6,
        gearLevel: 8,
        tensionScore: 55,
      });
    const siegeCfg = sanitizeBaseSiegeConfig(adminConfig.baseSiege);

    // Restrict frontier so ONLY pair (alliedId, hostileId) has high enough tension to clash
    const focusedBaseStates = { ...pilot.baseStates };
    for (const [id, st] of Object.entries(focusedBaseStates)) {
      if (id !== alliedId && id !== hostileId && st.life) {
        focusedBaseStates[id] = {
          ...st,
          life: { ...st.life, score: 0 },
        };
      }
    }

    const cmdrFleet = makeTestFleet({
      id: 'fl_cmdr_sk',
      name: 'CMDR-1',
      faction: 'ally',
      kind: 'commander',
      locationId: alliedId,
      status: 'at_base',
      pool: { ready: 10, damagedUntil: [], restUntil: [] },
      missionPct: { ...DEFAULT_FLEET_MISSION_PCT, defend: 100 },
    });
    // Hostile national fleet of 20 GEAR; winning side takes lossWinPct=10% => 2 GEAR removed
    const enemyFleet = makeTestFleet({
      id: 'fl_foe_sk',
      name: 'FOE-1',
      faction: 'enemy',
      kind: 'national',
      locationId: hostileId,
      status: 'at_base',
      pool: { ready: 20, damagedUntil: [], restUntil: [] },
      missionPct: { ...DEFAULT_FLEET_MISSION_PCT, defend: 100 },
    });

    const pilotReady: PilotAccount = {
      ...pilot,
      baseStates: focusedBaseStates,
      fleets: {
        ally: [cmdrFleet],
        enemy: [enemyFleet],
        reserve: { ally: 0, enemy: 0 },
      },
    };
    const startExp = totalGearExp(pilotReady.gears[pilotReady.activeGearId]);

    // First (pairCount - 1) RNG calls are shuffleInPlace (0.9999 = identity),
    // next call checks chancePct (0.0 = guaranteed clash on our focused pair),
    // final call rolls allyWon (0.9999 = ally loses).
    const makeLostSkirmishRng = () => {
      let calls = 0;
      const shuffleCalls = Math.max(0, pairCount - 1);
      return () => {
        const idx = calls++;
        if (idx < shuffleCalls) return 0.9999;
        if (idx === shuffleCalls) return 0.0;
        return 0.9999;
      };
    };

    const res = resolveClashesForDay(
      pilotReady,
      lifeCfg,
      10,
      makeLostSkirmishRng(),
      siegeCfg,
      null,
      adminConfig.baseBuffs,
      adminConfig.baseCapture,
      adminConfig.nation,
      adminConfig.baseTypes,
      adminConfig.nationBuffs,
      adminConfig
    );

    expect(res.skirmishesResolved).toBe(1);
    const foeAfter = res.pilot.fleets!.enemy.find((f) => f.id === 'fl_foe_sk')!;
    const enemyRemoved = 20 - foeAfter.pool.ready;
    expect(enemyRemoved).toBe(2);

    // Total enemies = 6 garrison + 20 fleet = 26; only 2 removed; ally share = 10 / 14
    const expectedDefeatBase = calculateBattleRewards(
      makeSyntheticEnemies(26, 8, enemyRemoved),
      false,
      BALANCE_CONFIG.rewardMultDefault,
      alliedId,
      true,
      adminConfig,
      8
    );
    const fullVictoryBase = calculateBattleRewards(
      makeSyntheticEnemies(26, 8, 26),
      true,
      BALANCE_CONFIG.rewardMultDefault,
      alliedId,
      true,
      adminConfig,
      8
    );
    const ratio = 10 / 14;
    const expectedCr = Math.round(expectedDefeatBase.creditsGained * ratio);
    const expectedWp = Math.round(expectedDefeatBase.warPointsGained * ratio);
    const expectedExp = Math.round(expectedDefeatBase.expGained * ratio);

    expect(expectedCr).toBeGreaterThan(0);
    expect(expectedCr).toBeLessThan(Math.round(fullVictoryBase.creditsGained * ratio));
    expect(expectedExp).toBeGreaterThan(0);
    expect(expectedExp).toBeLessThan(Math.round(fullVictoryBase.expGained * ratio));

    expect(res.pilot.credits - pilotReady.credits).toBe(expectedCr);
    expect(res.pilot.warPoints - pilotReady.warPoints).toBe(expectedWp);
    expect(totalGearExp(res.pilot.gears[res.pilot.activeGearId]) - startExp).toBe(
      expectedExp
    );
    expect(res.pilot.nationFund).toBe(pilotReady.nationFund);
    expect(res.pilot.baseStates[alliedId].life!.fund).toBe(
      pilotReady.baseStates[alliedId].life!.fund
    );

    expect(res.fleetEvents?.length).toBe(1);
    expect(res.fleetEvents![0]).toMatchObject({
      kind: 'skirmish',
      allyWon: false,
      cmdrGearSent: 10,
      totalGearSent: 14,
      paidCr: expectedCr,
      paidWp: expectedWp,
      paidExp: expectedExp,
    });
    const skNews = res.news.find((n) => n.kind === 'skirmish');
    expect(skNews?.params).toMatchObject({
      paidCr: expectedCr,
      paidWp: expectedWp,
      paidExp: expectedExp,
    });
    expect(
      res.pilot.fleetLog?.some(
        (l) =>
          l.textVi ===
          `CMDR-1: +${expectedCr} CR, +${expectedWp} WP, +${expectedExp} EXP vào ví chỉ huy`
      )
    ).toBe(true);

    // If enemy has no fleet so 0 enemy GEAR are removed on lost skirmish => 0 reward
    const pilotNoEnemyFleet: PilotAccount = {
      ...pilotReady,
      fleets: {
        ally: [cmdrFleet],
        enemy: [],
        reserve: { ally: 0, enemy: 0 },
      },
    };
    const resZero = resolveClashesForDay(
      pilotNoEnemyFleet,
      lifeCfg,
      10,
      makeLostSkirmishRng(),
      siegeCfg,
      null,
      adminConfig.baseBuffs,
      adminConfig.baseCapture,
      adminConfig.nation,
      adminConfig.baseTypes,
      adminConfig.nationBuffs,
      adminConfig
    );
    expect(resZero.pilot.credits).toBe(pilotNoEnemyFleet.credits);
    expect(resZero.pilot.warPoints).toBe(pilotNoEnemyFleet.warPoints);
    expect(resZero.fleetEvents![0]).toMatchObject({
      paidCr: 0,
      paidWp: 0,
      paidExp: 0,
    });
  });

  it('(c) auto mission win adds EXP without doubling CR/WP; auto mission loss pays defeat share as new money; fields survive save v16 migration', () => {
    const { pilot, adminConfig, alliedId } = buildFrontierSetup({
      withRaid: false,
      alliedGarrison: 10,
      gearLevel: 8,
    });
    const cmdrFleet = makeTestFleet({
      id: 'fl_cmdr_am',
      name: 'CMDR-1',
      faction: 'ally',
      kind: 'commander',
      locationId: alliedId,
      status: 'at_base',
      pool: { ready: 10, damagedUntil: [], restUntil: [] },
    });
    const pilotReady: PilotAccount = {
      ...pilot,
      fleets: {
        ally: [cmdrFleet],
        enemy: [],
        reserve: { ally: 0, enemy: 0 },
      },
    };

    const baseWinRun: AutoMissionRun = {
      id: 'auto_win_1',
      sectorId: alliedId,
      faction: 'allied',
      kind: 'patrol',
      sourceId: null,
      forceRef: 'auto:auto_win_1',
      committedGroups: [{ group: 'garrison', regularCount: 10, spareCount: 0, total: 10 }],
      ourStart: 20,
      enemyStart: 10,
      enemyLevel: 5,
      rewardMult: 1,
      won: true,
      ourTotalLosses: 0,
      enemyTotalLosses: 10,
      round: 5,
      rounds: 5,
      hoursPerRound: 2,
      startedAtWorldDay: 10,
      nextRoundWorldDay: 11,
      ourLeft: 20,
      enemyLeft: 0,
      startedDay: 10,
    };
    const cmdrWinRun: AutoMissionRun = {
      ...baseWinRun,
      fleetGroups: [{ fleetId: 'fl_cmdr_am', count: 10, kind: 'commander' }],
      cmdrGearSent: 10,
      totalGearSent: 20,
    };

    const startExp = totalGearExp(pilotReady.gears[pilotReady.activeGearId]);
    const noCmdrRes = finalizeAutoMissionRun(
      pilotReady,
      baseWinRun,
      11,
      adminConfig,
      () => 0.5
    );
    const withCmdrRes = finalizeAutoMissionRun(
      pilotReady,
      cmdrWinRun,
      11,
      adminConfig,
      () => 0.5
    );

    // Conservation: CR and WP are NOT doubled (exact same total as baseline)
    const baseTotalCr =
      (noCmdrRes.pilot.baseStates[alliedId].life!.fund -
        pilotReady.baseStates[alliedId].life!.fund) +
      ((noCmdrRes.pilot.nationFund ?? 0) - (pilotReady.nationFund ?? 0));
    const baseTotalWp =
      ((noCmdrRes.pilot.baseStates[alliedId].life!.fundWp ?? 0) -
        (pilotReady.baseStates[alliedId].life!.fundWp ?? 0)) +
      ((noCmdrRes.pilot.nationWp ?? 0) - (pilotReady.nationWp ?? 0));

    const cmdrWalletCr = withCmdrRes.pilot.credits - pilotReady.credits;
    const cmdrWalletWp = withCmdrRes.pilot.warPoints - pilotReady.warPoints;
    const cmdrTotalCr =
      (withCmdrRes.pilot.baseStates[alliedId].life!.fund -
        pilotReady.baseStates[alliedId].life!.fund) +
      ((withCmdrRes.pilot.nationFund ?? 0) - (pilotReady.nationFund ?? 0)) +
      cmdrWalletCr;
    const cmdrTotalWp =
      ((withCmdrRes.pilot.baseStates[alliedId].life!.fundWp ?? 0) -
        (pilotReady.baseStates[alliedId].life!.fundWp ?? 0)) +
      ((withCmdrRes.pilot.nationWp ?? 0) - (pilotReady.nationWp ?? 0)) +
      cmdrWalletWp;

    expect(cmdrWalletCr).toBeGreaterThan(0);
    expect(cmdrTotalCr).toBe(baseTotalCr);
    expect(cmdrTotalWp).toBe(baseTotalWp);

    // EXP added to active GEAR = normal battle EXP * (10 / 20)
    const expectedWinExp = Math.round(
      calculateBattleRewards(
        makeSyntheticEnemies(10, 5, 10),
        true,
        1,
        alliedId,
        true,
        adminConfig,
        8
      ).expGained * 0.5
    );
    expect(expectedWinExp).toBeGreaterThan(0);
    expect(
      totalGearExp(withCmdrRes.pilot.gears[withCmdrRes.pilot.activeGearId]) -
        startExp
    ).toBe(expectedWinExp);
    expect(
      withCmdrRes.pilot.fleetLog?.filter((l) =>
        Boolean(l.textVi?.includes('vào ví chỉ huy'))
      ).length
    ).toBe(1);
    expect(
      withCmdrRes.pilot.fleetLog?.some(
        (l) =>
          l.textVi ===
          `CMDR-1: +${cmdrWalletCr} CR, +${cmdrWalletWp} WP, +${expectedWinExp} EXP vào ví chỉ huy`
      )
    ).toBe(true);

    const winHist = withCmdrRes.pilot.baseStates[alliedId].autoRunHistory?.[0];
    expect(winHist).toMatchObject({
      cmdrGearSent: 10,
      totalGearSent: 20,
      paidCr: cmdrWalletCr,
      paidWp: cmdrWalletWp,
      paidExp: expectedWinExp,
    });

    // Save v16 migration preserves optional paidCr / paidWp / paidExp
    expect(CURRENT_SAVE_VERSION).toBe(16);
    const migrated = migrateSaveData(
      {
        adminConfig,
        pilot: withCmdrRes.pilot,
      },
      CURRENT_SAVE_VERSION
    );
    expect(
      migrated.pilot.baseStates[alliedId].autoRunHistory?.[0]
    ).toMatchObject({
      paidCr: cmdrWalletCr,
      paidWp: cmdrWalletWp,
      paidExp: expectedWinExp,
    });

    // Auto mission LOSS pays commander share of normal defeat reward as new money
    const natFleetForLoss = makeTestFleet({
      id: 'fl_nat_am',
      name: 'NAT-1',
      faction: 'ally',
      kind: 'national',
      locationId: alliedId,
      status: 'at_base',
      pool: { ready: 10, damagedUntil: [], restUntil: [] },
    });
    const pilotForLoss: PilotAccount = {
      ...pilotReady,
      fleets: {
        ally: [cmdrFleet, natFleetForLoss],
        enemy: [],
        reserve: { ally: 0, enemy: 0 },
      },
    };
    const cmdrLossRun: AutoMissionRun = {
      ...cmdrWinRun,
      id: 'auto_loss_1',
      won: false,
      ourTotalLosses: 8,
      enemyTotalLosses: 4,
      ourLeft: 12,
      enemyLeft: 6,
    };
    const natLossRun: AutoMissionRun = {
      ...baseWinRun,
      id: 'auto_loss_nat',
      fleetGroups: [{ fleetId: 'fl_nat_am', count: 10, kind: 'national' }],
      won: false,
      ourTotalLosses: 8,
      enemyTotalLosses: 4,
      ourLeft: 12,
      enemyLeft: 6,
    };
    const lossRes = finalizeAutoMissionRun(
      pilotForLoss,
      cmdrLossRun,
      11,
      adminConfig,
      () => 0.5
    );
    const natLossRes = finalizeAutoMissionRun(
      pilotForLoss,
      natLossRun,
      11,
      adminConfig,
      () => 0.5
    );
    const expectedLossBase = calculateBattleRewards(
      makeSyntheticEnemies(10, 5, 4),
      false,
      1,
      alliedId,
      true,
      adminConfig,
      8
    );
    const expLossCr = Math.round(expectedLossBase.creditsGained * 0.5);
    const expLossWp = Math.round(expectedLossBase.warPointsGained * 0.5);
    const expLossExp = Math.round(expectedLossBase.expGained * 0.5);

    expect(expLossCr).toBeGreaterThan(0);
    expect(lossRes.pilot.credits - pilotForLoss.credits).toBe(expLossCr);
    expect(lossRes.pilot.warPoints - pilotForLoss.warPoints).toBe(expLossWp);
    expect(
      totalGearExp(lossRes.pilot.gears[lossRes.pilot.activeGearId]) - startExp
    ).toBe(expLossExp);
    // New money: base pot (after identical repair cost) and nation fund untouched by commander payout
    expect(lossRes.pilot.baseStates[alliedId].life!.fund).toBe(
      natLossRes.pilot.baseStates[alliedId].life!.fund
    );
    expect(lossRes.pilot.nationFund).toBe(pilotForLoss.nationFund);
    expect(lossRes.pilot.baseStates[alliedId].autoRunHistory?.[0]).toMatchObject({
      won: false,
      paidCr: expLossCr,
      paidWp: expLossWp,
      paidExp: expLossExp,
    });
  });

  it('(d) no commander GEAR keeps identical raid, skirmish, and auto-mission results and wallet for the same seed', () => {
    const { pilot, adminConfig, lifeCfg, alliedId, hostileId } =
      buildFrontierSetup({
        withRaid: true,
        skirmishesPerUpdate: 2,
        alliedGarrison: 5,
        hostileGarrison: 5,
        gearLevel: 8,
        tensionScore: 55,
      });
    const siegeCfg = sanitizeBaseSiegeConfig(adminConfig.baseSiege);

    const natAlly = makeTestFleet({
      id: 'fl_nat_only',
      name: 'NAT-1',
      faction: 'ally',
      kind: 'national',
      locationId: alliedId,
      status: 'at_base',
      pool: { ready: 8, damagedUntil: [], restUntil: [] },
      missionPct: { ...DEFAULT_FLEET_MISSION_PCT, defend: 100 },
    });
    const natFoe = makeTestFleet({
      id: 'fl_foe_only',
      name: 'FOE-1',
      faction: 'enemy',
      kind: 'national',
      locationId: hostileId,
      status: 'at_base',
      pool: { ready: 8, damagedUntil: [], restUntil: [] },
      missionPct: { ...DEFAULT_FLEET_MISSION_PCT, assault: 100, defend: 100 },
    });
    const pilotNatOnly: PilotAccount = {
      ...pilot,
      fleets: {
        ally: [natAlly],
        enemy: [natFoe],
        reserve: { ally: 0, enemy: 0 },
      },
    };

    // Compare full provider vs pre-CMDR-1d3 provider (without payCommanderReward) on identical seed
    registerFleetSupportProvider(FLEET_SUPPORT_CLASH_PROVIDER);
    const resWith = resolveClashesForDay(
      pilotNatOnly,
      lifeCfg,
      10,
      makeSeededRng(4242),
      siegeCfg,
      null,
      adminConfig.baseBuffs,
      adminConfig.baseCapture,
      adminConfig.nation,
      adminConfig.baseTypes,
      adminConfig.nationBuffs,
      adminConfig
    );

    registerFleetSupportProvider({
      planSide: FLEET_SUPPORT_CLASH_PROVIDER.planSide,
      applyLosses: FLEET_SUPPORT_CLASH_PROVIDER.applyLosses,
    });
    const resWithout = resolveClashesForDay(
      pilotNatOnly,
      lifeCfg,
      10,
      makeSeededRng(4242),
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

    expect(resWith).toEqual(resWithout);
    expect(resWith.pilot.credits).toBe(pilotNatOnly.credits);
    expect(resWith.pilot.warPoints).toBe(pilotNatOnly.warPoints);
    expect(resWith.pilot.gears[pilotNatOnly.activeGearId].exp).toBe(0);
    expect(resWith.fleetEvents).toBeUndefined();
    expect(
      resWith.pilot.fleetLog?.some((l) =>
        Boolean(l.textVi?.includes('vào ví chỉ huy'))
      )
    ).toBe(false);

    // Auto mission loss with no commander GEAR: wallet untouched, no paid* fields
    const natRun: AutoMissionRun = {
      id: 'auto_nat_only',
      sectorId: alliedId,
      faction: 'allied',
      kind: 'patrol',
      sourceId: null,
      forceRef: 'auto:auto_nat_only',
      committedGroups: [{ group: 'garrison', regularCount: 5, spareCount: 0, total: 5 }],
      fleetGroups: [{ fleetId: 'fl_nat_only', count: 5, kind: 'national' }],
      ourStart: 10,
      enemyStart: 8,
      enemyLevel: 4,
      rewardMult: 1,
      won: false,
      ourTotalLosses: 4,
      enemyTotalLosses: 3,
      round: 5,
      rounds: 5,
      hoursPerRound: 2,
      startedAtWorldDay: 10,
      nextRoundWorldDay: 11,
      ourLeft: 6,
      enemyLeft: 5,
      startedDay: 10,
    };
    const autoLossRes = finalizeAutoMissionRun(
      pilotNatOnly,
      natRun,
      11,
      adminConfig,
      makeSeededRng(99)
    );
    expect(autoLossRes.pilot.credits).toBe(pilotNatOnly.credits);
    expect(autoLossRes.pilot.warPoints).toBe(pilotNatOnly.warPoints);
    expect(autoLossRes.pilot.gears[pilotNatOnly.activeGearId].exp).toBe(0);
    const hist = autoLossRes.pilot.baseStates[alliedId].autoRunHistory?.[0];
    expect(hist?.paidCr).toBeUndefined();
    expect(hist?.paidWp).toBeUndefined();
    expect(hist?.paidExp).toBeUndefined();
  });
});
