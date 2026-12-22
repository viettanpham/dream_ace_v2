import { describe, expect, it } from 'vitest';
import type { AdminConfig, Fleet, PilotAccount } from '../../types/game';
import { initBaseLife } from '../baseLife';
import { createInitialBattleState } from '../combatInit';
import {
  createCommanderFleet,
  getCommanderFleets,
  getCommanderMaxFleets,
  getCommanderPoolView,
  getFleetGearCap,
  getNationalFleets,
  hireCommanderGear,
  payCommanderDebt,
  runMonthlyCommanderUpkeep,
  setFleetMaxGear,
} from '../commanderFleets';
import { runDailyFleetCommandPass } from '../fleetCommand';
import {
  DEFAULT_FLEETS_CONFIG,
  fleetTotalGear,
  getCapitalPoolView,
  getCapitalSectorIdForFaction,
  getFleetShortName,
  moveGear,
  sanitizePilotFleets,
} from '../fleets';
import {
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import { withoutCapitalScaleConfig } from './testCapitalScaleHelper';

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('TASK CMDR-1a — Commander fleets (CMDR-xxx)', () => {
  it('1) new world = 10 national + 5 commander (enemy 10 + 0); old save grants 5 once, national GEAR sum stays 200', () => {
    const fresh = createFreshCampaignState('CmdrTest', 'striker', makeSeededRng(101));
    const pilot = fresh.pilot;
    const allyNational = getNationalFleets(pilot.fleets?.ally);
    const allyCmdr = getCommanderFleets(pilot.fleets?.ally);
    const enemyNational = getNationalFleets(pilot.fleets?.enemy);
    const enemyCmdr = getCommanderFleets(pilot.fleets?.enemy);

    expect(allyNational).toHaveLength(10);
    expect(allyCmdr).toHaveLength(5);
    expect(enemyNational).toHaveLength(10);
    expect(enemyCmdr).toHaveLength(0);

    for (const f of allyCmdr) {
      expect(f.kind).toBe('commander');
      expect(f.name.startsWith('CMDR-')).toBe(true);
      expect(getFleetShortName(f.name).startsWith('CMDR-')).toBe(false);
      expect(f.pool.ready).toBe(20);
      expect(f.autoOrders).toBe(false);
      expect(f.maxGear).toBe(100);
    }
    expect(allyCmdr[0].admiralId).toBe('A05');

    // Old save without commanderInit / commander fleets gets 5 once, NOT twice, and enemy commander kind is stripped
    const oldSave = {
      ...fresh,
      pilot: {
        ...pilot,
        fleets: {
          ally: allyNational.map((f) => ({ ...f })),
          enemy: enemyNational.map((f, idx) =>
            idx === 0 ? ({ ...f, kind: 'commander' as const } as Fleet) : { ...f }
          ),
          reserve: { ally: 0, enemy: 0 },
          lastPoolCap: { ally: 200, enemy: 200 },
        },
      },
    };

    const migratedOnce = migrateSaveData(oldSave, CURRENT_SAVE_VERSION, makeSeededRng(202));
    expect(getNationalFleets(migratedOnce.pilot.fleets?.ally)).toHaveLength(10);
    expect(getCommanderFleets(migratedOnce.pilot.fleets?.ally)).toHaveLength(5);
    expect(getCommanderFleets(migratedOnce.pilot.fleets?.enemy)).toHaveLength(0);
    expect(migratedOnce.pilot.fleets?.commanderInit).toBe(true);

    const nationalSum = getNationalFleets(migratedOnce.pilot.fleets?.ally).reduce(
      (s, f) => s + fleetTotalGear(f),
      0
    );
    expect(nationalSum).toBe(200);
    expect(getCapitalPoolView(migratedOnce.pilot, 'ally', migratedOnce.adminConfig).inFleets).toBe(200);

    // Re-migrating an already-initialized save must NOT grant another 5 commander fleets
    const migratedTwice = migrateSaveData(migratedOnce, CURRENT_SAVE_VERSION, makeSeededRng(303));
    expect(getCommanderFleets(migratedTwice.pilot.fleets?.ally)).toHaveLength(5);
  });

  it('2) max fleets and commander pool for capital MK-0 and MK-XIV Level 140 (66 fleets, 17.000)', () => {
    const fresh = createFreshCampaignState('CapMath', 'striker', makeSeededRng(202));
    const pilotMk0 = initBaseLife(fresh.pilot, withoutCapitalScaleConfig());
    const allyCapital = getCapitalSectorIdForFaction(pilotMk0, 'ally')!;

    expect(getCommanderMaxFleets(pilotMk0, fresh.adminConfig)).toBe(10);
    expect(getCommanderPoolView(pilotMk0, fresh.adminConfig)).toEqual({
      used: 100,
      cap: 3000,
      free: 2900,
    });

    const capState = pilotMk0.baseStates[allyCapital];
    const pilotMk14Lv140: PilotAccount = {
      ...pilotMk0,
      baseStates: {
        ...pilotMk0.baseStates,
        [allyCapital]: {
          ...capState,
          faction: 'allied',
          life: {
            ...capState.life!,
            buildings: [
              { id: 'mo_rong', level: 14, doneDay: null },
              { id: 'xuong_sua', level: 126, doneDay: null },
            ],
          },
        },
      },
    };

    expect(getCommanderMaxFleets(pilotMk14Lv140, fresh.adminConfig)).toBe(66);
    expect(getCommanderPoolView(pilotMk14Lv140, fresh.adminConfig)).toEqual({
      used: 100,
      cap: 17000,
      free: 16900,
    });

    // getFleetGearCap uses maxGear + (flagshipCap - firstFlagshipCap)
    const firstCmdr = getCommanderFleets(pilotMk0.fleets?.ally)[0];
    expect(getFleetGearCap(firstCmdr, DEFAULT_FLEETS_CONFIG)).toBe(100);
    const higherFlagship = DEFAULT_FLEETS_CONFIG.flagships[1];
    if (higherFlagship) {
      const delta = higherFlagship.gearCap - DEFAULT_FLEETS_CONFIG.flagships[0].gearCap;
      expect(
        getFleetGearCap({ ...firstCmdr, flagship: higherFlagship.id }, DEFAULT_FLEETS_CONFIG)
      ).toBe(100 + delta);
    }
  });

  it('3) hire 10 GEAR = 45.000 CR from wallet; over_max / over_pool / no_credits / moveGear wrong_kind refused', () => {
    const fresh = createFreshCampaignState('HireCmdr', 'striker', makeSeededRng(303));
    const cmdrFleets = getCommanderFleets(fresh.pilot.fleets?.ally);
    const natFleets = getNationalFleets(fresh.pilot.fleets?.ally);
    const f1 = cmdrFleets[0];
    const f2 = cmdrFleets[1];
    const nat1 = natFleets[0];

    const richPilot: PilotAccount = {
      ...fresh.pilot,
      credits: 50_000,
    };

    // Hire 10 GEAR -> 45.000 CR deducted from pilot.credits
    const hireOk = hireCommanderGear(richPilot, f1.id, 10, fresh.adminConfig, { currentDay: 4 });
    expect(hireOk.ok).toBe(true);
    expect(hireOk.cost).toBe(45_000);
    expect(hireOk.unitPrice).toBe(4_500);
    expect(hireOk.pilot.credits).toBe(5_000);
    expect(hireOk.fleet?.pool.ready).toBe(30);
    expect(hireOk.pilot.fleetLog?.some((e) => e.textVi?.includes('ví chỉ huy'))).toBe(true);

    // no_credits when wallet < cost
    const noCredits = hireCommanderGear(hireOk.pilot, f1.id, 10, fresh.adminConfig);
    expect(noCredits.ok).toBe(false);
    expect(noCredits.reason).toBe('no_credits');

    // over_max after setFleetMaxGear below/at current GEAR
    const lowered = setFleetMaxGear({ ...hireOk.pilot, credits: 10_000_000 }, f1.id, 25, fresh.adminConfig);
    expect(lowered.ok).toBe(true);
    const overMax = hireCommanderGear(lowered.pilot, f1.id, 1, fresh.adminConfig);
    expect(overMax.ok).toBe(false);
    expect(overMax.reason).toBe('over_max');

    // over_pool when commander pool cap is exceeded
    const tightPoolAdmin: AdminConfig = {
      ...fresh.adminConfig,
      fleets: {
        ...DEFAULT_FLEETS_CONFIG,
        commander: {
          ...DEFAULT_FLEETS_CONFIG.commander!,
          poolBase: 112,
          poolPerMk: 0,
        },
      },
    };
    const overPool = hireCommanderGear(
      { ...hireOk.pilot, credits: 10_000_000 },
      f2.id,
      5,
      tightPoolAdmin
    );
    expect(overPool.ok).toBe(false);
    expect(overPool.reason).toBe('over_pool');

    // moveGear: commander <-> national fleet & commander <-> reserve refused with 'wrong_kind'
    const badNatMove = moveGear(hireOk.pilot, 'ally', f1.id, nat1.id, 5, fresh.adminConfig.fleets);
    expect(badNatMove.ok).toBe(false);
    expect(badNatMove.reason).toBe('wrong_kind');

    const badReserveMove = moveGear(hireOk.pilot, 'ally', f1.id, 'reserve', 5, fresh.adminConfig.fleets);
    expect(badReserveMove.ok).toBe(false);
    expect(badReserveMove.reason).toBe('wrong_kind');

    // moveGear: commander <-> commander succeeds
    const goodCmdrMove = moveGear(hireOk.pilot, 'ally', f1.id, f2.id, 5, fresh.adminConfig.fleets);
    expect(goodCmdrMove.ok).toBe(true);

    // createCommanderFleet refused at max_fleets
    const tightMaxAdmin: AdminConfig = {
      ...fresh.adminConfig,
      fleets: {
        ...DEFAULT_FLEETS_CONFIG,
        commander: {
          ...DEFAULT_FLEETS_CONFIG.commander!,
          maxBase: 5,
          maxPerMk: 0,
          maxPer5Levels: 0,
        },
      },
    };
    const atMax = createCommanderFleet(hireOk.pilot, {}, tightMaxAdmin, makeSeededRng(404));
    expect(atMax.ok).toBe(false);
    expect(atMax.reason).toBe('max_fleets');
  });

  it('4) daily auto pass never orders a commander fleet, and commander fleet units use pilot max level + elite stats', () => {
    const fresh = createFreshCampaignState('AutoAndBattle', 'striker', makeSeededRng(404));
    const allyCapital = getCapitalSectorIdForFaction(fresh.pilot, 'ally')!;
    const cmdrIds = new Set(getCommanderFleets(fresh.pilot.fleets?.ally).map((f) => f.id));

    // Even if autoOrders is forced true on commander fleets, daily auto pass must ignore them
    const pilotAutoForced: PilotAccount = {
      ...fresh.pilot,
      fleets: {
        ...fresh.pilot.fleets!,
        ally: fresh.pilot.fleets!.ally.map((f) =>
          cmdrIds.has(f.id) ? { ...f, autoOrders: true } : f
        ),
      },
    };

    const afterPass = runDailyFleetCommandPass(pilotAutoForced, 5, fresh.adminConfig);
    for (const f of getCommanderFleets(afterPass.fleets?.ally)) {
      expect(f.status).toBe('escort');
      expect(f.locationId).toBe('');
      expect(f.targetId).toBeUndefined();
      expect(f.orderedBy).toBeUndefined();
    }

    // Battle strength (ITEM 5): commander fleet unit uses getPilotHighestGearLevel + elite +10% HP/ATK/DEF, keeps forceGroup 'fleet'
    const withLife = initBaseLife(fresh.pilot, withoutCapitalScaleConfig());
    const cmdr0 = getCommanderFleets(withLife.fleets?.ally)[0];
    const nat0 = getNationalFleets(withLife.fleets?.ally)[0];
    const sectorId = allyCapital;
    const baseSt = withLife.baseStates[sectorId];

    const leveledPilot: PilotAccount = {
      ...withLife,
      gears: {
        ...withLife.gears,
        striker: {
          ...withLife.gears.striker,
          level: 25,
        },
      },
      baseStates: {
        ...withLife.baseStates,
        [sectorId]: {
          ...baseSt,
          faction: 'allied',
          life: {
            ...baseSt.life!,
            garrison: { ready: 0, damagedUntil: [], restUntil: [] },
            localSquad: { ready: 0, damagedUntil: [], restUntil: [] },
          },
        },
      },
    };

    const pilotOnlyCmdr: PilotAccount = {
      ...leveledPilot,
      fleets: {
        ...leveledPilot.fleets!,
        ally: [{ ...cmdr0, status: 'capital', locationId: sectorId, admiralId: null, gearLevelBonus: 2 }],
      },
    };
    const pilotOnlyNat: PilotAccount = {
      ...leveledPilot,
      fleets: {
        ...leveledPilot.fleets!,
        ally: [{ ...nat0, status: 'capital', locationId: sectorId, admiralId: null, gearLevelBonus: 2 }],
      },
    };

    const battleCmdr = createInitialBattleState(
      pilotOnlyCmdr,
      sectorId,
      makeSeededRng(777),
      null,
      fresh.adminConfig,
      'defend'
    );
    const battleNat = createInitialBattleState(
      pilotOnlyNat,
      sectorId,
      makeSeededRng(777),
      null,
      fresh.adminConfig,
      'defend'
    );

    const cmdrUnits = battleCmdr.units.filter((u) => u.side === 'ally' && u.fleetId === cmdr0.id);
    const natUnits = battleNat.units.filter((u) => u.side === 'ally' && u.fleetId === nat0.id);
    expect(cmdrUnits.length).toBeGreaterThan(0);
    expect(natUnits.length).toBeGreaterThan(0);
    expect(cmdrUnits[0].forceGroup).toBe('fleet');
    expect(cmdrUnits[0].level).toBe(25 + 2);
    expect(cmdrUnits[0].derived.maxHp).toBeGreaterThan(natUnits[0].derived.maxHp);
    expect(cmdrUnits[0].derived.attackPower).toBeGreaterThan(natUnits[0].derived.attackPower);
    expect(cmdrUnits[0].derived.defenseRating).toBeGreaterThan(natUnits[0].derived.defenseRating);
  });

  it('5) 100 GEAR = 30.000/month (nation 9.000, wallet 21.000); short wallet -> nation pays in place + remainder debt; no back-charge on old save', () => {
    const fresh = createFreshCampaignState('UpkeepTest', 'striker', makeSeededRng(505));
    // Fresh start has 5 commander fleets x 20 = 100 GEAR, lastCmdrUpkeepMonth = 0
    const pilotFull: PilotAccount = {
      ...fresh.pilot,
      credits: 50_000,
      nationFund: 100_000,
    };

    // Month 1 crossed (day 30 with default 30 days/month)
    const m1 = runMonthlyCommanderUpkeep(pilotFull, 30, fresh.adminConfig);
    expect(m1.chargedMonths).toBe(1);
    expect(m1.totalGear).toBe(100);
    expect(m1.totalCost).toBe(30_000);
    expect(m1.walletPaid).toBe(21_000);
    expect(m1.nationPaid).toBe(9_000);
    expect(m1.nationInPlace).toBe(0);
    expect(m1.debtAdded).toBe(0);
    expect(m1.pilot.credits).toBe(29_000);
    expect(m1.pilot.nationFund).toBe(91_000);
    expect(m1.pilot.commanderDebt).toBeUndefined();

    // Month 2 with short wallet (4.000 CR) and 18.000 nation fund:
    // nation share 9.000, wallet 4.000, nation in place 9.000, debt +8.000
    const pilotShortWallet: PilotAccount = {
      ...m1.pilot,
      credits: 4_000,
      nationFund: 18_000,
    };
    const m2 = runMonthlyCommanderUpkeep(pilotShortWallet, 60, fresh.adminConfig);
    expect(m2.walletPaid).toBe(4_000);
    expect(m2.nationPaid).toBe(9_000);
    expect(m2.nationInPlace).toBe(9_000);
    expect(m2.debtAdded).toBe(8_000);
    expect(m2.pilot.credits).toBe(0);
    expect(m2.pilot.nationFund).toBe(0);
    expect(m2.pilot.commanderDebt).toBe(8_000);

    // Manual debt repayment: wallet -> nationFund, debt down
    const repay = payCommanderDebt(
      { ...m2.pilot, credits: 10_000 },
      5_000,
      fresh.adminConfig,
      { currentDay: 61 }
    );
    expect(repay.ok).toBe(true);
    expect(repay.paid).toBe(5_000);
    expect(repay.remainingDebt).toBe(3_000);
    expect(repay.pilot.credits).toBe(5_000);
    expect(repay.pilot.nationFund).toBe(5_000);
    expect(repay.pilot.commanderDebt).toBe(3_000);

    // Old save (lastCmdrUpkeepMonth undefined) at day 90 (month 3): anchors to month 3 with 0 charge
    const oldSaveFleets = sanitizePilotFleets(
      {
        ally: fresh.pilot.fleets!.ally,
        enemy: fresh.pilot.fleets!.enemy,
        reserve: fresh.pilot.fleets!.reserve,
        lastPoolCap: fresh.pilot.fleets!.lastPoolCap,
        commanderInit: true,
      },
      fresh.pilot,
      fresh.adminConfig.fleets
    );
    expect(oldSaveFleets.lastCmdrUpkeepMonth).toBeUndefined();

    const oldSavePilot: PilotAccount = {
      ...fresh.pilot,
      credits: 50_000,
      nationFund: 100_000,
      fleets: oldSaveFleets,
    };
    const anchor = runMonthlyCommanderUpkeep(oldSavePilot, 90, fresh.adminConfig);
    expect(anchor.chargedMonths).toBe(0);
    expect(anchor.totalCost).toBe(0);
    expect(anchor.pilot.credits).toBe(50_000);
    expect(anchor.pilot.nationFund).toBe(100_000);
    expect(anchor.pilot.fleets?.lastCmdrUpkeepMonth).toBe(3);

    // Next month crossed (day 120 = month 4) charges 1 month normally
    const afterAnchor = runMonthlyCommanderUpkeep(anchor.pilot, 120, fresh.adminConfig);
    expect(afterAnchor.chargedMonths).toBe(1);
    expect(afterAnchor.totalCost).toBe(30_000);
  });
});
