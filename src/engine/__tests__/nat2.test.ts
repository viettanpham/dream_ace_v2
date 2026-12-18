import { describe, expect, it } from 'vitest';
import { getRosterById, type RosterVssManager } from '../../data/characterRoster';
import { getMapNodes } from '../../data/maps';
import type { PilotAccount } from '../../types/game';
import { advanceBaseLifeToDay } from '../baseLife';
import { cloneBaseLifeConfig, DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import {
  applyAssignManager,
  applyDismissManager,
  applyHireManager,
  applyRecallManager,
  applySetManagerLock,
  computeMonthlyManagerSalaryTotal,
  getBaseManagers,
  getBaseManagerSeats,
  getManagerFit,
  runMonthlyManagersTick,
} from '../managers';
import { advanceCampaignMonth } from '../mapWorld';
import {
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import { cloneNationConfig, DEFAULT_NATION_CONFIG } from '../nationConfig';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getAlliedSectorId(): string {
  const allied = getMapNodes().find((n) => n.initialFaction === 'allied');
  return allied!.id;
}

function getCapitalNodeId(): string {
  const cap = getMapNodes().find((n) => n.baseType === 'capital');
  return cap!.id;
}

function getHostileNonCapitalId(): string {
  const hostile = getMapNodes().find(
    (n) => n.initialFaction === 'hostile' && n.baseType !== 'capital'
  );
  return hostile!.id;
}

describe('TASK NAT-2 — Managers in the world: seats, HR, transfer, salaries & auto-assign', () => {
  it('1) switches OFF -> month tick leaves pilot identical to baseline and actions return switch_off', () => {
    expect(CURRENT_SAVE_VERSION).toBe(16);
    const fresh = createFreshCampaignState('OffPilot', 'striker', mulberry32(11));

    const resWithout = advanceCampaignMonth(
      fresh.pilot,
      10,
      fresh.adminConfig.baseSiege,
      fresh.adminConfig.monthlyEconomy,
      mulberry32(77),
      DEFAULT_BASE_LIFE_CONFIG,
      undefined
    );
    const resOff = advanceCampaignMonth(
      fresh.pilot,
      10,
      fresh.adminConfig.baseSiege,
      fresh.adminConfig.monthlyEconomy,
      mulberry32(77),
      DEFAULT_BASE_LIFE_CONFIG,
      DEFAULT_NATION_CONFIG
    );

    expect(resOff.pilot).toEqual(resWithout.pilot);
    expect(resOff.pilot.managers).toBeUndefined();

    expect(
      applyHireManager(fresh.pilot, 'm01-gideon', 'commander', DEFAULT_NATION_CONFIG)
    ).toEqual({ ok: false, reason: 'switch_off' });
    expect(
      applyAssignManager(
        fresh.pilot,
        'm01-gideon',
        getAlliedSectorId(),
        DEFAULT_NATION_CONFIG
      )
    ).toEqual({ ok: false, reason: 'switch_off' });
  });

  it('2) hire pays ROSTER hire fee -> reserve, dismiss returns to candidate with no refund, and migration preserves pilot.managers', () => {
    const fresh = createFreshCampaignState('HrPilot', 'striker', mulberry32(12));
    const nationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nationCfg.switches.managers = true;
    nationCfg.switches.hr = true;

    const gideon = getRosterById('m01-gideon') as RosterVssManager;
    const basePilot: PilotAccount = {
      ...fresh.pilot,
      credits: gideon.hire + 5000,
      nationFund: 1000,
      managers: {
        byId: {},
        candidateIds: ['m01-gideon', 'm06-celeste'],
        candidatesMonth: 1,
      },
    };

    // Not enough nationFund -> no_money
    expect(applyHireManager(basePilot, 'm01-gideon', 'nation', nationCfg)).toEqual({
      ok: false,
      reason: 'no_money',
    });

    // Enemy roster id rejected
    expect(
      applyHireManager(basePilot, 'e01-garrick', 'commander', nationCfg)
    ).toEqual({ ok: false, reason: 'invalid_manager' });

    // Hire from commander -> reserve
    const hired = applyHireManager(basePilot, 'm01-gideon', 'commander', nationCfg);
    expect(hired.ok).toBe(true);
    expect(hired.cost).toBe(gideon.hire);
    expect(hired.pilot!.credits).toBe(5000);
    expect(hired.pilot!.managers!.byId['m01-gideon']?.status).toBe('reserve');
    expect(hired.pilot!.managers!.candidateIds).not.toContain('m01-gideon');

    // Migration preserves pilot.managers
    const reloaded = migrateSaveData({ ...fresh, pilot: hired.pilot! }, 16);
    expect(reloaded.pilot.managers?.byId['m01-gideon']?.status).toBe('reserve');

    // Dismiss -> candidate pool, no refund
    const dismissed = applyDismissManager(hired.pilot!, 'm01-gideon', nationCfg);
    expect(dismissed.ok).toBe(true);
    expect(dismissed.pilot!.credits).toBe(5000);
    expect(dismissed.pilot!.managers!.byId['m01-gideon']?.status).toBe('candidate');
  });

  it('3) assign -> transfer -> active after transferDays (bumps unlocked occupant, respects seat_full_locked & not_allied)', () => {
    const fresh = createFreshCampaignState('TransferPilot', 'striker', mulberry32(13));
    const nationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nationCfg.switches.managers = true;
    nationCfg.switches.hr = true;
    nationCfg.managers.transferDays = 3;

    const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    const alliedRelayId = getAlliedSectorId();
    const capitalId = getCapitalNodeId();
    const hostileId = getHostileNonCapitalId();

    let pilot: PilotAccount = {
      ...fresh.pilot,
      worldClock: { ...fresh.pilot.worldClock, worldDay: 10 },
      baseStates: {
        ...fresh.pilot.baseStates,
        [capitalId]: {
          ...fresh.pilot.baseStates[capitalId],
          faction: 'allied',
          status: 'operational',
        },
      },
      managers: {
        byId: {
          'm01-gideon': { status: 'reserve' },
          'm02-isolde': { status: 'active', sectorId: alliedRelayId },
        },
        candidateIds: [],
        candidatesMonth: 1,
      },
    };

    // Allied capital has 3 seats (row 5), allied tier-1 relay has 1 seat, hostile has 0 seats
    expect(getBaseManagerSeats(pilot, capitalId, nationCfg, lifeCfg)).toBe(3);
    expect(getBaseManagerSeats(pilot, alliedRelayId, nationCfg, lifeCfg)).toBe(1);
    expect(getBaseManagerSeats(pilot, hostileId, nationCfg, lifeCfg)).toBe(0);

    // Cannot assign to hostile sector
    expect(
      applyAssignManager(pilot, 'm01-gideon', hostileId, nationCfg, lifeCfg)
    ).toEqual({ ok: false, reason: 'not_allied' });

    // Lock current occupant -> seat_full_locked
    const lockedPilot = applySetManagerLock(pilot, 'm02-isolde', true, nationCfg).pilot!;
    expect(
      applyAssignManager(lockedPilot, 'm01-gideon', alliedRelayId, nationCfg, lifeCfg)
    ).toEqual({ ok: false, reason: 'seat_full_locked' });

    // Unlock -> assign enters transfer arriving day 13
    const assigned = applyAssignManager(pilot, 'm01-gideon', alliedRelayId, nationCfg, lifeCfg);
    expect(assigned.ok).toBe(true);
    pilot = assigned.pilot!;
    expect(pilot.managers!.byId['m01-gideon']).toMatchObject({
      status: 'transfer',
      sectorId: alliedRelayId,
      arriveDay: 13,
    });
    expect(
      applyAssignManager(pilot, 'm01-gideon', capitalId, nationCfg, lifeCfg)
    ).toEqual({ ok: false, reason: 'in_transfer' });
    expect(getBaseManagers(pilot, alliedRelayId)).toEqual(['m02-isolde']);

    // Day 12: still in transfer
    pilot = { ...pilot, worldClock: { ...pilot.worldClock, worldDay: 12 } };
    pilot = advanceBaseLifeToDay(pilot, lifeCfg, mulberry32(1), undefined, undefined, nationCfg).pilot;
    expect(pilot.managers!.byId['m01-gideon']?.status).toBe('transfer');

    // Day 13: arrives active and bumps unlocked m02-marcus to reserve
    pilot = { ...pilot, worldClock: { ...pilot.worldClock, worldDay: 13 } };
    pilot = advanceBaseLifeToDay(pilot, lifeCfg, mulberry32(1), undefined, undefined, nationCfg).pilot;
    expect(getBaseManagers(pilot, alliedRelayId)).toEqual(['m01-gideon']);
    expect(pilot.managers!.byId['m02-isolde']?.status).toBe('reserve');

    // Recall moves back to reserve
    const recalled = applyRecallManager(pilot, 'm01-gideon', nationCfg);
    expect(recalled.ok).toBe(true);
    expect(recalled.pilot!.managers!.byId['m01-gideon']?.status).toBe('reserve');
  });

  it('4) monthly payroll charges full active/transfer + 50% reserve, unpaid -> leaves, and lost base recalls to reserve', () => {
    const fresh = createFreshCampaignState('PayPilot', 'striker', mulberry32(14));
    const nationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nationCfg.switches.managers = true;
    nationCfg.switches.hr = false;
    nationCfg.managers.autoAssign = false;
    nationCfg.managers.reserveSalaryPct = 50;
    nationCfg.managers.unpaidMonthsToLeave = 1;

    const alliedId = getAlliedSectorId();
    const hostileId = getHostileNonCapitalId();
    const m1 = getRosterById('m01-gideon') as RosterVssManager;
    const m2 = getRosterById('m06-celeste') as RosterVssManager;
    const m3 = getRosterById('m09-ingrid') as RosterVssManager;

    const expectedTotal =
      m1.salary + Math.round((m2.salary * 50) / 100) + Math.round((m3.salary * 50) / 100);

    // m3 is stationed on a now-hostile base -> recalled to reserve BEFORE payroll so charged at 50%
    const pilot: PilotAccount = {
      ...fresh.pilot,
      nationFund: expectedTotal + 500,
      managers: {
        byId: {
          'm01-gideon': { status: 'active', sectorId: alliedId },
          'm06-celeste': { status: 'reserve' },
          'm09-ingrid': { status: 'active', sectorId: hostileId },
        },
        candidateIds: [],
        candidatesMonth: 1,
      },
    };

    const paid = runMonthlyManagersTick(
      pilot,
      2,
      nationCfg,
      DEFAULT_BASE_LIFE_CONFIG,
      mulberry32(2)
    );
    expect(paid.pilot.managers!.byId['m09-ingrid']?.status).toBe('reserve');
    expect(
      paid.news.some(
        (n) => n.kind === 'managers' && n.params?.type === 'base_lost_recall'
      )
    ).toBe(true);
    expect(computeMonthlyManagerSalaryTotal(paid.pilot.managers, nationCfg)).toBe(
      expectedTotal
    );
    expect(paid.salaryPaid).toBe(expectedTotal);
    expect(paid.pilot.nationFund).toBe(500);
    expect(
      paid.news.some(
        (n) =>
          n.kind === 'economy' &&
          n.params?.type === 'manager_salary' &&
          n.params?.amount === expectedTotal
      )
    ).toBe(true);

    // Next month with only 500 CR (< expectedTotal): nobody paid, unpaidMonths=1 >= 1 -> all leave to candidate
    const unpaid = runMonthlyManagersTick(
      paid.pilot,
      3,
      nationCfg,
      DEFAULT_BASE_LIFE_CONFIG,
      mulberry32(3)
    );
    expect(unpaid.salaryPaid).toBe(0);
    expect(unpaid.pilot.nationFund).toBe(500);
    expect(unpaid.leftIds.sort()).toEqual([
      'm01-gideon',
      'm06-celeste',
      'm09-ingrid',
    ]);
    expect(unpaid.pilot.managers!.byId['m01-gideon']?.status).toBe('candidate');
    expect(
      unpaid.news.filter(
        (n) => n.kind === 'managers' && n.params?.type === 'unpaid_leave'
      )
    ).toHaveLength(3);
  });

  it('5) auto fills empty seats with best fit (reserve first, then candidate within keep-fund cap) and never moves locked managers', () => {
    const fresh = createFreshCampaignState('AutoPilot', 'striker', mulberry32(15));
    const nationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nationCfg.switches.managers = true;
    nationCfg.switches.hr = true;
    nationCfg.managers.autoAssign = true;
    nationCfg.managers.seatsByTier = [0, 0, 0, 0, 2]; // Only allied capital has 2 seats
    nationCfg.managers.transferDays = 0;
    nationCfg.managers.autoHireKeepFundPct = 20;

    const capitalId = getCapitalNodeId();
    // Heavily weight military need so m01-gideon (military=9) beats m13-elise (military=1)
    nationCfg.managers.needWeights = {
      military: 10,
      economy: 0,
      logistics: 0,
      civil: 0,
      intel: 0,
    };

    const pilot: PilotAccount = {
      ...fresh.pilot,
      nationFund: 500000,
      baseStates: {
        ...fresh.pilot.baseStates,
        [capitalId]: {
          ...fresh.pilot.baseStates[capitalId],
          faction: 'allied',
          status: 'operational',
          underAttack: true,
        },
      },
      managers: {
        byId: {
          // Locked active manager stays put in seat 1
          'm06-celeste': {
            status: 'active',
            sectorId: capitalId,
            locked: true,
          },
          // Locked reserve manager must NOT be moved by auto even with high military
          'm04-sasha': {
            status: 'reserve',
            locked: true,
          },
          // Unlocked reserve managers competing for seat 2
          'm01-gideon': { status: 'reserve' },
          'm13-elise': { status: 'reserve' },
        },
        candidateIds: [],
        candidatesMonth: 1,
      },
    };

    const gideonFit = getManagerFit(pilot, 'm01-gideon', capitalId, nationCfg);
    const eliseFit = getManagerFit(pilot, 'm13-elise', capitalId, nationCfg);
    expect(gideonFit).toBeGreaterThanOrEqual(0);
    expect(gideonFit).toBeLessThanOrEqual(100);
    expect(gideonFit).toBeGreaterThan(eliseFit);

    const afterAuto = runMonthlyManagersTick(
      pilot,
      2,
      nationCfg,
      DEFAULT_BASE_LIFE_CONFIG,
      mulberry32(4)
    );

    // Seat 1 still locked m06-celeste; Seat 2 filled by best unlocked reserve m01-gideon
    expect(getBaseManagers(afterAuto.pilot, capitalId).sort()).toEqual([
      'm01-gideon',
      'm06-celeste',
    ]);
    // Locked reserve m04-darius was NEVER moved
    expect(afterAuto.pilot.managers!.byId['m04-sasha']).toMatchObject({
      status: 'reserve',
      locked: true,
    });
    // m13-elise stays in reserve
    expect(afterAuto.pilot.managers!.byId['m13-elise']?.status).toBe('reserve');
    // Monthly HR candidate refresh populated 3 candidates not in reserve/active/transfer
    expect(afterAuto.pilot.managers!.candidateIds).toHaveLength(
      nationCfg.managers.candidatesPerMonth
    );
    for (const cid of afterAuto.pilot.managers!.candidateIds) {
      const st = afterAuto.pilot.managers!.byId[cid]?.status;
      expect(st).not.toBe('active');
      expect(st).not.toBe('reserve');
      expect(st).not.toBe('transfer');
    }
  });
});
