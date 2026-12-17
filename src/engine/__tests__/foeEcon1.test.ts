import { describe, expect, it } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { PilotAccount, SectorDefinition } from '../../types/game';
import {
  applyMonthlyEnemyEconomy,
  computeBaseLifeMonthlyCredits,
  computeBaseMonthlyUpkeep,
  computeRecruitTravelDays,
  findFactionCapitalId,
  getBaseGarrisonCap,
  recruitBaseGarrison,
  registerEnemySpendHook,
} from '../baseEconomy';
import { initBaseLife, runLifeUpdate } from '../baseLife';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
} from '../baseLifeConfig';
import { applyEnemyBattleFund, getBattleFundReceiver } from '../battleFund';
import {
  computeFactionApprovals,
  getEnemyEconomyReservePct,
  initEnemyFactionState,
} from '../enemyFaction';
import { getIncomingGarrisonCount } from '../gearRecovery';
import { advanceCampaignMonth } from '../mapWorld';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import { cloneNationConfig, DEFAULT_NATION_CONFIG } from '../nationConfig';
import { computeShortestMapHops } from '../travel';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeLifeCfg() {
  const cfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  cfg.switches.life = true;
  cfg.switches.garrison = true;
  cfg.switches.economy = true;
  cfg.garrison.marchDaysPerHop = 3;
  return cfg;
}

function makeNationCfg(enabled = true) {
  const cfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
  cfg.switches.enemyLeaders = true;
  cfg.switches.battleFund = true;
  cfg.enemy.economy = {
    ...cfg.enemy.economy!,
    enabled,
  };
  return cfg;
}

function makeBasePilot(leaderId: string | null = 'l1-varnus'): PilotAccount {
  const lifeCfg = makeLifeCfg();
  const nationCfg = makeNationCfg(true);
  const fresh = createFreshCampaignState('FOE-TEST', 'striker');
  const withStates: PilotAccount = {
    ...fresh.pilot,
    worldClock: {
      ...(fresh.pilot.worldClock ?? {
        lastTickAt: 0,
        speedMode: '1x' as const,
        secondsPerDay: 60,
        paused: false,
      }),
      worldDay: 10,
    },
  };
  const initialized = initBaseLife(withStates, lifeCfg, mulberry32(101));
  const foe = {
    ...initEnemyFactionState({
      seed: 'FOE-ECON-SEED',
      baseStates: initialized.baseStates,
      nationCfg,
      month: 1,
    }),
    leaderId,
    fund: 0,
  };
  return {
    ...initialized,
    enemyFaction: foe,
  };
}

function pickNonGateNode(
  pilot: PilotAccount,
  faction: 'allied' | 'hostile'
): SectorDefinition {
  const nodes = getMapNodes();
  const capitalId = findFactionCapitalId(pilot, faction);
  const candidates = nodes.filter((n) => {
    const hops = capitalId ? computeShortestMapHops(capitalId, n.id) : 1;
    return (
      (pilot.baseStates?.[n.id]?.faction ?? n.initialFaction) === faction &&
      n.id !== capitalId &&
      n.baseType !== 'capital' &&
      n.baseType !== 'gate_station' &&
      n.baseType !== 'transit_station' &&
      n.monthlyCredits > 0 &&
      hops !== null &&
      hops >= 1
    );
  });
  if (candidates.length > 0) return candidates[0];
  return nodes.find(
    (n) =>
      (pilot.baseStates?.[n.id]?.faction ?? n.initialFaction) === faction &&
      n.id !== capitalId &&
      n.baseType !== 'capital'
  )!;
}

function withExtraAlliedBase(pilot: PilotAccount): {
  pilot: PilotAccount;
  sector: SectorDefinition;
} {
  const capId = findFactionCapitalId(pilot, 'allied')!;
  const nodes = getMapNodes();
  const candidate = nodes.find(
    (n) =>
      n.id !== capId &&
      n.baseType !== 'capital' &&
      n.baseType !== 'gate_station' &&
      n.baseType !== 'transit_station' &&
      computeShortestMapHops(capId, n.id) === 1
  )!;
  const st = pilot.baseStates[candidate.id];
  return {
    sector: candidate,
    pilot: {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [candidate.id]: {
          ...st,
          faction: 'allied',
          status: 'operational',
        },
      },
    },
  };
}

describe('FOE-ECON-1: Enemy economy, recruit travel & battle fund mirror', () => {
  it('1. hostile base earns & splits (no commander wallet), logs ledger, battle fund mirror & Lòng dân fund term', () => {
    const lifeCfg = makeLifeCfg();
    lifeCfg.switches.garrison = false;
    const nationCfg = makeNationCfg(true);
    nationCfg.enemy.economy!.supplyBuyBelow = 0;

    // Varnus has 0 incomePct doctrine bonus -> clean 100% split check
    const pilot = makeBasePilot('l1-varnus');
    const target = pickNonGateNode(pilot, 'hostile');
    const st = pilot.baseStates[target.id];
    const zeroedSt = {
      ...st,
      status: 'operational' as const,
      life: {
        ...st.life!,
        fund: 0,
        supply: 100,
        garrison: { ready: 0, damagedUntil: [] },
        support: { ready: 0, damagedUntil: [] },
        buildings: [],
      },
    };
    const scopedPilot: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [target.id]: zeroedSt,
      },
      enemyFaction: { ...pilot.enemyFaction!, fund: 0, fundLedger: [] },
    };

    const expectedTotal = computeBaseLifeMonthlyCredits(
      target,
      zeroedSt,
      lifeCfg,
      'hostile'
    );
    expect(expectedTotal).toBeGreaterThan(0);

    const expectedBaseShare = Math.round(
      (expectedTotal * lifeCfg.economy.splitBasePct) / 100
    );
    const expectedEnemyFundShare = expectedTotal - expectedBaseShare;

    const res = applyMonthlyEnemyEconomy(
      scopedPilot,
      scopedPilot.baseStates,
      2,
      30,
      lifeCfg,
      nationCfg,
      [target]
    );

    expect(res.changed).toBe(true);
    expect(res.pilot.credits).toBe(scopedPilot.credits);
    expect(res.pilot.baseStates[target.id].life!.fund).toBe(expectedBaseShare);
    expect(res.pilot.enemyFaction!.fund).toBe(expectedEnemyFundShare);
    expect(res.pilot.enemyFaction!.fundLedger).toHaveLength(1);
    expect(res.pilot.enemyFaction!.fundLedger![0]).toMatchObject({
      month: 2,
      income: expectedTotal,
      upkeep: 0,
      subsidy: 0,
    });

    // Battle fund mirror on hostile win + Lòng dân fund term
    const receiver = getBattleFundReceiver(res.pilot, target.id, 'hostile');
    expect(receiver).toBe(target.id);
    const bfRes = applyEnemyBattleFund(
      res.pilot,
      {
        sectorId: target.id,
        kind: 'assault',
        valueCr: 10000,
        valueWp: 100,
        won: true,
        retreated: false,
      },
      { nation: nationCfg, baseLife: lifeCfg },
      () => 0.5
    );
    expect(bfRes.summary!.cr).toBeGreaterThan(0);
    expect(bfRes.summary!.taxCr).toBeGreaterThan(0);
    expect(bfRes.pilot.enemyFaction!.fund!).toBe(
      expectedEnemyFundShare + bfRes.summary!.taxCr
    );

    const approvals = computeFactionApprovals(
      bfRes.pilot,
      { ...bfRes.pilot.enemyFaction!, fund: 25000 },
      nationCfg
    );
    expect(approvals.enemy.fund).toBe(50); // 25000 / 50000 * 100
  });

  it('2. upkeep deficit paid by enemy fund down to leader reserve (Morgana 30%), desertion if still short, Tổng động viên -10 pts', () => {
    const lifeCfg = makeLifeCfg();
    lifeCfg.switches.garrison = false;
    const nationCfg = makeNationCfg(true);
    nationCfg.enemy.economy!.incomeMultPct = 0; // isolate upkeep + subsidy
    nationCfg.enemy.economy!.supplyBuyBelow = 0;

    const pilot = makeBasePilot('l3-morgana');
    expect(getEnemyEconomyReservePct(pilot, nationCfg)).toBe(30);

    // Tổng động viên reduces Morgana's 30% reserve to 20%
    const withMob: PilotAccount = {
      ...pilot,
      enemyFaction: {
        ...pilot.enemyFaction!,
        policies: { posture: [], domestic: ['tong_dong_vien'] },
      },
    };
    expect(getEnemyEconomyReservePct(withMob, nationCfg)).toBe(20);

    const target = pickNonGateNode(pilot, 'hostile');
    const st = pilot.baseStates[target.id];
    // High garrison so upkeep exceeds base fund (0) + spendable enemy fund (7,000)
    const heavyLife = {
      ...st.life!,
      fund: 0,
      supply: 100,
      garrison: { ready: 100, damagedUntil: [] },
      support: { ready: 0, damagedUntil: [] },
      buildings: [],
    };
    const upkeep = computeBaseMonthlyUpkeep(heavyLife, lifeCfg);
    expect(upkeep).toBeGreaterThan(7000);

    const scopedPilot: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [target.id]: { ...st, status: 'operational', life: heavyLife },
      },
      enemyFaction: { ...pilot.enemyFaction!, fund: 10000, fundLedger: [] },
    };

    const res = applyMonthlyEnemyEconomy(
      scopedPilot,
      scopedPilot.baseStates,
      2,
      30,
      lifeCfg,
      nationCfg,
      [target]
    );

    // Morgana 30% of 10,000 = 3,000 floor -> subsidy capped at 7,000
    expect(res.subsidy).toBe(7000);
    expect(res.pilot.enemyFaction!.fund).toBe(3000);
    expect(res.desertedSectorIds).toContain(target.id);
    expect(res.pilot.baseStates[target.id].life!.garrison.ready).toBe(99);
  });

  it('3. garrison refills to cap with fund and new GEAR arrive after hops x 3 days (hostile + allied)', () => {
    const lifeCfg = makeLifeCfg();
    const nationCfg = makeNationCfg(true);
    nationCfg.enemy.economy!.incomeMultPct = 0;
    nationCfg.enemy.economy!.supplyBuyBelow = 50;

    const pilot = makeBasePilot('l1-varnus');
    const hostileTarget = pickNonGateNode(pilot, 'hostile');
    const hostileCapId = findFactionCapitalId(pilot, 'hostile')!;
    const hostileHops = computeShortestMapHops(hostileCapId, hostileTarget.id)!;
    const hostileDays = computeRecruitTravelDays(
      pilot,
      hostileTarget.id,
      'hostile',
      lifeCfg
    );
    expect(hostileDays).toBe(hostileHops * 3);

    // Capital recruits instantly (0 days)
    expect(
      computeRecruitTravelDays(pilot, hostileCapId, 'hostile', lifeCfg)
    ).toBe(0);

    const hSt = pilot.baseStates[hostileTarget.id];
    const hLife = {
      ...hSt.life!,
      fund: 500_000,
      pop: 500_000,
      supply: 30,
      garrison: { ready: 1, damagedUntil: [] },
      support: { ready: 0, damagedUntil: [] },
      buildings: [],
    };
    const cap = getBaseGarrisonCap(hLife, hostileTarget.baseType, lifeCfg);
    expect(cap).toBeGreaterThan(1);

    let hookCalled = false;
    const unsub = registerEnemySpendHook(() => {
      hookCalled = true;
    });
    const preparedPilot: PilotAccount = {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [hostileTarget.id]: { ...hSt, status: 'operational', life: hLife },
      },
    };
    const res = applyMonthlyEnemyEconomy(
      preparedPilot,
      preparedPilot.baseStates,
      2,
      10,
      lifeCfg,
      nationCfg,
      [hostileTarget]
    );
    unsub();

    expect(hookCalled).toBe(true);
    const afterHostile = res.pilot.baseStates[hostileTarget.id].life!;
    expect(afterHostile.supply).toBeGreaterThanOrEqual(50);
    expect(afterHostile.garrison.ready).toBe(1);
    expect(getIncomingGarrisonCount(afterHostile.garrison)).toBe(cap - 1);
    expect(afterHostile.garrison.incoming![0].arriveDay).toBe(10 + hostileDays);

    // Daily update before arriveDay keeps incoming; at arriveDay moves into ready
    const beforeArrival = runLifeUpdate(
      res.pilot,
      lifeCfg,
      10 + hostileDays - 1,
      () => 0.5
    );
    expect(
      beforeArrival.pilot.baseStates[hostileTarget.id].life!.garrison.ready
    ).toBe(1);
    const onArrival = runLifeUpdate(
      beforeArrival.pilot,
      lifeCfg,
      10 + hostileDays,
      () => 0.5
    );
    expect(
      onArrival.pilot.baseStates[hostileTarget.id].life!.garrison.ready
    ).toBe(cap);
    expect(
      getIncomingGarrisonCount(
        onArrival.pilot.baseStates[hostileTarget.id].life!.garrison
      )
    ).toBe(0);

    // Allied manual recruit also travels hops x 3 days & counts toward cap
    const alliedSetup = withExtraAlliedBase(pilot);
    const alliedTarget = alliedSetup.sector;
    const alliedCapId = findFactionCapitalId(alliedSetup.pilot, 'allied')!;
    const alliedHops = computeShortestMapHops(alliedCapId, alliedTarget.id)!;
    const aSt = alliedSetup.pilot.baseStates[alliedTarget.id];
    const alliedCap = getBaseGarrisonCap(aSt.life!, alliedTarget.baseType, lifeCfg);
    const alliedPilot: PilotAccount = {
      ...alliedSetup.pilot,
      worldClock: {
        ...(alliedSetup.pilot.worldClock ?? {
          lastTickAt: 0,
          speedMode: '1x' as const,
          secondsPerDay: 60,
          paused: false,
        }),
        worldDay: 10,
      },
      baseStates: {
        ...alliedSetup.pilot.baseStates,
        [alliedTarget.id]: {
          ...aSt,
          life: {
            ...aSt.life!,
            fund: 500_000,
            pop: 500_000,
            garrison: { ready: Math.max(0, alliedCap - 1), damagedUntil: [] },
          },
        },
      },
    };
    const rec1 = recruitBaseGarrison(alliedPilot, alliedTarget.id, 'base', lifeCfg);
    expect(rec1.ok).toBe(true);
    const recLife = rec1.pilot!.baseStates[alliedTarget.id].life!;
    expect(getIncomingGarrisonCount(recLife.garrison)).toBe(1);
    expect(recLife.garrison.incoming![0].arriveDay).toBe(10 + alliedHops * 3);

    // Incoming counts toward cap (no double recruiting)
    const rec2 = recruitBaseGarrison(rec1.pilot!, alliedTarget.id, 'base', lifeCfg);
    expect(rec2.ok).toBe(false);
    expect(rec2.reason).toBe('cap_reached');
  });

  it('4. Morgana (Kinh tế) grants +15% hostile income without double-counting doctrine effectRow', () => {
    const lifeCfg = makeLifeCfg();
    lifeCfg.switches.garrison = false;
    const nationCfg = makeNationCfg(true);
    nationCfg.enemy.economy!.supplyBuyBelow = 0;

    const varnusPilot = makeBasePilot('l1-varnus');
    const target = pickNonGateNode(varnusPilot, 'hostile');
    const cleanLife = {
      ...varnusPilot.baseStates[target.id].life!,
      fund: 0,
      supply: 100,
      garrison: { ready: 0, damagedUntil: [] },
      support: { ready: 0, damagedUntil: [] },
      buildings: [],
      effectRows: [],
    };
    const basePilot: PilotAccount = {
      ...varnusPilot,
      baseStates: {
        ...varnusPilot.baseStates,
        [target.id]: {
          ...varnusPilot.baseStates[target.id],
          status: 'operational',
          life: cleanLife,
        },
      },
    };

    const resVarnus = applyMonthlyEnemyEconomy(
      basePilot,
      basePilot.baseStates,
      2,
      30,
      lifeCfg,
      nationCfg,
      [target]
    );

    const morganaPilot: PilotAccount = {
      ...basePilot,
      enemyFaction: { ...basePilot.enemyFaction!, leaderId: 'l3-morgana' },
      baseStates: {
        ...basePilot.baseStates,
        [target.id]: {
          ...basePilot.baseStates[target.id],
          life: {
            ...cleanLife,
            // Even when refreshBaseEffects already injected doctrine:l3-morgana +15%
            effectRows: [
              { key: 'incomePct', value: 15, src: 'doctrine:l3-morgana' },
            ],
          },
        },
      },
    };
    const resMorgana = applyMonthlyEnemyEconomy(
      morganaPilot,
      morganaPilot.baseStates,
      2,
      30,
      lifeCfg,
      nationCfg,
      [target]
    );

    expect(resVarnus.income).toBeGreaterThan(0);
    expect(resMorgana.income).toBe(Math.round(resVarnus.income * 1.15));
  });

  it('5. switch off = hostile bases identical to today, VSS fixed-seed unchanged, allied travel toggleable & save v16 preserved', () => {
    const lifeCfg = makeLifeCfg();
    const nationOff = makeNationCfg(false);
    const nationOn = makeNationCfg(true);

    const pilot = makeBasePilot('l3-morgana');
    const target = pickNonGateNode(pilot, 'hostile');
    const beforeHostileSnap = JSON.stringify(pilot.baseStates[target.id]);

    const resOff = applyMonthlyEnemyEconomy(
      pilot,
      pilot.baseStates,
      2,
      30,
      lifeCfg,
      nationOff
    );
    expect(resOff.changed).toBe(false);
    expect(resOff.pilot).toBe(pilot);
    expect(JSON.stringify(resOff.pilot.baseStates[target.id])).toBe(
      beforeHostileSnap
    );

    // Fixed-seed VSS month numbers are identical whether enemy economy is ON or OFF
    const vssOff = advanceCampaignMonth(
      pilot,
      10,
      undefined,
      undefined,
      mulberry32(777),
      lifeCfg,
      nationOff
    );
    const vssOn = advanceCampaignMonth(
      pilot,
      10,
      undefined,
      undefined,
      mulberry32(777),
      lifeCfg,
      nationOn
    );
    expect(vssOn.pilot.credits).toBe(vssOff.pilot.credits);
    expect(vssOn.pilot.nationFund).toBe(vssOff.pilot.nationFund);
    expect(vssOn.pilot.warPoints).toBe(vssOff.pilot.warPoints);

    // Allied recruit travel still active when enemy.economy is off, instant when marchDaysPerHop = 0
    const alliedSetup = withExtraAlliedBase(pilot);
    const alliedTarget = alliedSetup.sector;
    expect(
      computeRecruitTravelDays(
        alliedSetup.pilot,
        alliedTarget.id,
        'allied',
        lifeCfg
      )
    ).toBeGreaterThan(0);
    const instantCfg = cloneBaseLifeConfig(lifeCfg);
    instantCfg.garrison.marchDaysPerHop = 0;
    expect(
      computeRecruitTravelDays(
        alliedSetup.pilot,
        alliedTarget.id,
        'allied',
        instantCfg
      )
    ).toBe(0);

    // Save v16 sanitizer preserves optional enemyFaction.fund, fundLedger & garrison.incoming
    const freshSave = createFreshCampaignState('FOE-TEST', 'striker');
    const saveState = {
      ...freshSave,
      saveVersion: CURRENT_SAVE_VERSION,
      pilot: {
        ...vssOn.pilot,
        baseStates: {
          ...vssOn.pilot.baseStates,
          [alliedTarget.id]: {
            ...vssOn.pilot.baseStates[alliedTarget.id],
            life: {
              ...vssOn.pilot.baseStates[alliedTarget.id].life!,
              garrison: {
                ready: 2,
                damagedUntil: [],
                incoming: [{ count: 3, arriveDay: 25 }],
              },
            },
          },
        },
      },
      adminConfig: createDefaultAdminConfig(),
    };
    const migrated = migrateSaveData(saveState, CURRENT_SAVE_VERSION);
    expect(migrated.pilot.enemyFaction?.fund).toBe(
      vssOn.pilot.enemyFaction?.fund
    );
    expect(migrated.pilot.enemyFaction?.fundLedger?.length).toBeGreaterThan(0);
    expect(
      migrated.pilot.baseStates[alliedTarget.id].life?.garrison.incoming
    ).toEqual([{ count: 3, arriveDay: 25 }]);
  });
});
