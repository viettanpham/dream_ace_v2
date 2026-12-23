import { describe, expect, it, vi } from 'vitest';
import { getMapNodes } from '../../data/maps';
import type { PilotAccount } from '../../types/game';
import {
  computeBaseMonthlyUpkeep,
  transferCommanderCreditsToNation,
} from '../baseEconomy';
import { advanceBaseLifeToDay } from '../baseLife';
import { cloneBaseLifeConfig, DEFAULT_BASE_LIFE_CONFIG } from '../baseLifeConfig';
import { advanceCampaignMonth } from '../mapWorld';
import {
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  migrateSaveData,
} from '../migration';
import { cloneNationConfig, DEFAULT_NATION_CONFIG } from '../nationConfig';
import {
  applyWithdrawNationToCommander,
  createInboxItem,
  expireInbox,
  registerInboxKindHandler,
  resolveInboxItem,
} from '../nationInbox';

function makeAllOffNationConfig() {
  const cfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
  cfg.switches = {
    managers: false,
    hr: false,
    subsidyInbox: false,
    withdraw: false,
    policies: false,
    council: false,
    enemyLeaders: false,
    enemyManagers: false,
    battleFund: false,
    wpExchange: false,
    intelMerchant: false,
  };
  return cfg;
}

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

function makeAlliedDeficitPilot(
  seed: number,
  opts: {
    nationFund: number;
    baseFund: number;
    garrisonReady: number;
    worldDay?: number;
  }
): { pilot: PilotAccount; sectorId: string; upkeep: number; lifeCfg: ReturnType<typeof cloneBaseLifeConfig> } {
  const fresh = createFreshCampaignState('Nat4Pilot', 'striker', mulberry32(seed));
  const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
  lifeCfg.switches.economy = true;
  lifeCfg.switches.life = true;
  lifeCfg.switches.garrison = true;
  lifeCfg.switches.clashes = false;
  lifeCfg.switches.traits = false;
  lifeCfg.switches.buildings = false;
  lifeCfg.garrison.upkeepPerGearMonth = 500;
  lifeCfg.garrison.supportUpkeepMonth = 0;

  const nodes = getMapNodes();
  const alliedNode = nodes.find((n) => n.initialFaction === 'allied')!;
  // Keep only ONE allied node with zero monthlyCredits interference by making others hostile
  const nextBaseStates = { ...fresh.pilot.baseStates };
  for (const n of nodes) {
    if (n.id === alliedNode.id) {
      nextBaseStates[n.id] = {
        ...nextBaseStates[n.id],
        faction: 'allied',
        status: 'operational',
        underAttack: false,
        life: {
          score: 10,
          pop: 0, // popRatio = 0 -> base income scaled down predictably
          supply: 100,
          fund: opts.baseFund,
          tier: 1,
          traits: [],
          buildings: [],
          garrison: { ready: opts.garrisonReady, damagedUntil: [] },
          support: { ready: 0, damagedUntil: [] },
          lastUpdateDay: opts.worldDay ?? 10,
        },
      };
    } else {
      nextBaseStates[n.id] = {
        ...nextBaseStates[n.id],
        faction: 'hostile',
        status: 'operational',
        underAttack: false,
      };
    }
  }

  const pilot: PilotAccount = {
    ...fresh.pilot,
    credits: 50000,
    warPoints: 777,
    nationFund: opts.nationFund,
    worldClock: {
      ...fresh.pilot.worldClock,
      worldDay: opts.worldDay ?? 10,
      lastSimDay: opts.worldDay ?? 10,
    },
    baseStates: nextBaseStates,
  };

  const upkeep = computeBaseMonthlyUpkeep(
    nextBaseStates[alliedNode.id].life!,
    lifeCfg
  );

  return { pilot, sectorId: alliedNode.id, upkeep, lifeCfg };
}

describe('TASK NAT-4 — Nation inbox, hybrid subsidies, withdraw & ledger', () => {
  it('1) small deficit is auto-paid (subsidy_auto ledger, no inbox item) and all switches OFF stays identical', () => {
    expect(CURRENT_SAVE_VERSION).toBe(16);

    // Baseline check: all switches OFF -> deterministic month tick for fixed seed
    const baseFresh = createFreshCampaignState('OffSeed', 'striker', mulberry32(9));
    const allOffNationCfg = makeAllOffNationConfig();
    const offA = advanceCampaignMonth(
      baseFresh.pilot,
      10,
      baseFresh.adminConfig.baseSiege,
      baseFresh.adminConfig.monthlyEconomy,
      mulberry32(42),
      DEFAULT_BASE_LIFE_CONFIG,
      allOffNationCfg
    );
    const offB = advanceCampaignMonth(
      baseFresh.pilot,
      10,
      baseFresh.adminConfig.baseSiege,
      baseFresh.adminConfig.monthlyEconomy,
      mulberry32(42),
      DEFAULT_BASE_LIFE_CONFIG,
      allOffNationCfg
    );
    expect(offB.pilot).toEqual(offA.pilot);
    expect(offB.pilot.nationInbox).toBeUndefined();
    expect(
      (offB.pilot.nationLedger ?? []).filter(
        (e) =>
          e.kind === 'subsidy_auto' ||
          e.kind === 'subsidy_inbox' ||
          e.kind === 'withdraw'
      )
    ).toEqual([]);
    expect(offB.pilot.nationWithdraw).toBeUndefined();

    // Small deficit: upkeep = 4 * 500 = 2000, nationFund = 100000 -> autoMax 10% = 10000, reserve 20% = 20000
    const { pilot, sectorId, lifeCfg } = makeAlliedDeficitPilot(1, {
      nationFund: 100000,
      baseFund: 0,
      garrisonReady: 4,
      worldDay: 10,
    });
    const nationCfg = makeAllOffNationConfig();
    nationCfg.switches.subsidyInbox = true;
    nationCfg.inbox.autoMaxPctOfFund = 10;
    nationCfg.inbox.reservePct = 20;

    const res = advanceCampaignMonth(
      pilot,
      10,
      undefined,
      undefined,
      mulberry32(101),
      lifeCfg,
      nationCfg
    );

    expect(res.subsidyPaid).toBeGreaterThan(0);
    expect(res.desertedSectorIds).toEqual([]);
    expect(res.pilot.baseStates[sectorId].life!.garrison.ready).toBe(4);
    expect(res.pilot.nationInbox?.items ?? []).toHaveLength(0);
    expect(
      res.pilot.nationLedger?.some(
        (e) => e.kind === 'subsidy_auto' && e.sectorId === sectorId && e.amount < 0
      )
    ).toBe(true);
  });

  it('2) big deficit creates a subsidy inbox item and defers garrison desertion until closed', () => {
    // Upkeep = 20 * 500 = 10000; nationFund = 25000 -> autoMax 10% = 2500 (< deficit), reserve 20% = 5000
    const { pilot, sectorId, lifeCfg } = makeAlliedDeficitPilot(2, {
      nationFund: 25000,
      baseFund: 0,
      garrisonReady: 20,
      worldDay: 15,
    });
    const nationCfg = makeAllOffNationConfig();
    nationCfg.switches.subsidyInbox = true;
    nationCfg.inbox.autoMaxPctOfFund = 10;
    nationCfg.inbox.reservePct = 20;
    nationCfg.inbox.deadlineDaysByKind.subsidy = 3;

    const res = advanceCampaignMonth(
      pilot,
      10,
      undefined,
      undefined,
      mulberry32(202),
      lifeCfg,
      nationCfg
    );

    // Desertion MUST wait; garrison stays 20 while inbox item is open
    expect(res.desertedSectorIds).toEqual([]);
    expect(res.pilot.baseStates[sectorId].life!.garrison.ready).toBe(20);

    const items = res.pilot.nationInbox?.items ?? [];
    expect(items).toHaveLength(1);
    const item = items[0];
    expect(item.id.startsWith('ni_')).toBe(true);
    expect(item.kind).toBe('subsidy');
    expect(item.action).toBe('subsidy_over_cap');
    expect(item.sectorId).toBe(sectorId);
    expect(item.status).toBe('open');
    expect(item.risk).toBe('safe');
    expect(item.councilPick).toBe('partial');
    expect(item.deadlineDay).toBe(18);
    expect(item.amount).toBeGreaterThan(2500);

    // Rejecting the item triggers the deferred desertion once
    const rejected = resolveInboxItem(
      res.pilot,
      item.id,
      'reject',
      undefined,
      nationCfg,
      lifeCfg
    );
    expect(rejected.ok).toBe(true);
    expect(rejected.item?.status).toBe('rejected');
    expect(rejected.item?.resolvedBy).toBe('commander');
    expect(rejected.pilot!.baseStates[sectorId].life!.garrison.ready).toBe(19);
  });

  it('3) timeout on risk "safe" applies council partial via daily advanceBaseLifeToDay', () => {
    // Upkeep = 20 * 500 = 10000; nationFund = 10000 -> reserve 20% = 2000 -> councilAmount ~ 8000 (< deficit)
    const { pilot, sectorId, lifeCfg } = makeAlliedDeficitPilot(3, {
      nationFund: 10000,
      baseFund: 0,
      garrisonReady: 20,
      worldDay: 20,
    });
    const nationCfg = makeAllOffNationConfig();
    nationCfg.switches.subsidyInbox = true;
    nationCfg.inbox.autoMaxPctOfFund = 10;
    // reservePct 50 leaves councilAmount ~5000 (+50% frontline bonus = ~7500 < deficit)
    nationCfg.inbox.reservePct = 50;
    nationCfg.inbox.deadlineDaysByKind.subsidy = 3;

    const afterMonth = advanceCampaignMonth(
      pilot,
      10,
      undefined,
      undefined,
      mulberry32(303),
      lifeCfg,
      nationCfg
    );
    const openItem = afterMonth.pilot.nationInbox!.items[0];
    expect(openItem.status).toBe('open');
    expect(openItem.risk).toBe('safe');
    expect(openItem.deadlineDay).toBe(23);
    const expectedCouncilPay = openItem.councilAmount!;
    expect(expectedCouncilPay).toBeGreaterThan(0);
    expect(expectedCouncilPay).toBeLessThan(openItem.amount!);

    const fundBeforeExpiry = afterMonth.pilot.nationFund!;
    // Advance clock to deadlineDay = 23 and run daily base-life update
    const atDeadline: PilotAccount = {
      ...afterMonth.pilot,
      worldClock: { ...afterMonth.pilot.worldClock, worldDay: 23 },
    };
    const daily = advanceBaseLifeToDay(
      atDeadline,
      lifeCfg,
      mulberry32(304),
      20,
      undefined,
      nationCfg
    );

    const closed = daily.pilot.nationInbox!.items.find(
      (i) => i.id === openItem.id
    )!;
    expect(closed.status).toBe('approved');
    expect(closed.resolvedBy).toBe('council');
    expect(daily.pilot.nationFund).toBe(fundBeforeExpiry - expectedCouncilPay);
    // Partial paid < deficit -> 1 garrison deserted once
    expect(daily.pilot.baseStates[sectorId].life!.garrison.ready).toBe(19);
    expect(
      daily.pilot.nationLedger?.some(
        (e) =>
          e.kind === 'subsidy_inbox' &&
          e.sectorId === sectorId &&
          e.amount === -expectedCouncilPay
      )
    ).toBe(true);
  });

  it('4) a "danger" inbox item expires at deadline with nothing applied', () => {
    const fresh = createFreshCampaignState('DangerPilot', 'striker', mulberry32(4));
    const nationCfg = cloneNationConfig(DEFAULT_NATION_CONFIG);
    nationCfg.inbox.deadlineDaysByKind.council_policy = 3;

    const policySpy = vi.fn(() => ({ ok: true }));
    registerInboxKindHandler('council_policy', policySpy);

    const created = createInboxItem(
      {
        ...fresh.pilot,
        nationFund: 50000,
        worldClock: { ...fresh.pilot.worldClock, worldDay: 10 },
      },
      {
        kind: 'council_policy',
        action: 'national_policy_change', // default risk = 'danger'
        createdDay: 10,
        councilPick: 'approve',
        payload: { policyId: 'tong_dong_vien' },
      },
      nationCfg
    );

    expect(created.item.risk).toBe('danger');
    expect(created.item.deadlineDay).toBe(13);

    // Before deadline: still open
    const before = expireInbox(created.pilot, 12, nationCfg);
    expect(before.expiredIds).toEqual([]);
    expect(before.pilot.nationInbox!.items[0].status).toBe('open');

    // At deadline: expires with nothing applied
    const expired = expireInbox(created.pilot, 13, nationCfg);
    expect(expired.expiredIds).toEqual([created.item.id]);
    expect(expired.resolvedIds).toEqual([]);
    expect(expired.pilot.nationInbox!.items[0].status).toBe('expired');
    expect(expired.pilot.nationInbox!.items[0].resolvedBy).toBe('system');
    expect(expired.pilot.nationFund).toBe(50000);
    expect(policySpy).not.toHaveBeenCalled();
  });

  it('5) withdraw enforces 3% monthly limit and capPerMonth, Credits only, writes ledger, and migrates at save v16', () => {
    const fresh = createFreshCampaignState('WithdrawPilot', 'striker', mulberry32(5));
    const nationCfg = makeAllOffNationConfig();
    nationCfg.switches.withdraw = true;
    nationCfg.withdraw.pctPerMonth = 3;
    nationCfg.withdraw.capPerMonth = 1000000;

    // 3% of 100,000 = 3,000 CR limit
    const basePilot: PilotAccount = {
      ...fresh.pilot,
      campaignMonth: 2,
      credits: 1000,
      warPoints: 555,
      nationFund: 100000,
      worldClock: { ...fresh.pilot.worldClock, worldDay: 35 },
    };

    const overPct = applyWithdrawNationToCommander(basePilot, 3001, nationCfg);
    expect(overPct.ok).toBe(false);
    expect(overPct.reason).toBe('limit_exceeded');
    expect(overPct.remainingLimit).toBe(3000);

    const w1 = applyWithdrawNationToCommander(basePilot, 2000, nationCfg);
    expect(w1.ok).toBe(true);
    expect(w1.pilot!.credits).toBe(3000);
    expect(w1.pilot!.nationFund).toBe(98000);
    expect(w1.pilot!.warPoints).toBe(555); // WP never withdrawn
    expect(w1.remainingLimit).toBe(1000);

    const w2Over = applyWithdrawNationToCommander(w1.pilot!, 1001, nationCfg);
    expect(w2Over.ok).toBe(false);
    expect(w2Over.reason).toBe('limit_exceeded');

    const w2Ok = applyWithdrawNationToCommander(w1.pilot!, 1000, nationCfg);
    expect(w2Ok.ok).toBe(true);
    expect(w2Ok.pilot!.nationWithdraw).toEqual({
      month: 2,
      amount: 3000,
      fundMonthStart: 100000,
    });

    // Huge fund: 3% of 100,000,000 = 3,000,000 > capPerMonth 1,000,000 -> capped at 1,000,000
    const whalePilot: PilotAccount = {
      ...basePilot,
      campaignMonth: 3,
      nationFund: 100000000,
      nationWithdraw: undefined,
    };
    const overCap = applyWithdrawNationToCommander(whalePilot, 1000001, nationCfg);
    expect(overCap.ok).toBe(false);
    expect(overCap.reason).toBe('limit_exceeded');
    expect(overCap.remainingLimit).toBe(1000000);

    const atCap = applyWithdrawNationToCommander(whalePilot, 1000000, nationCfg);
    expect(atCap.ok).toBe(true);
    expect(atCap.pilot!.nationFund).toBe(99000000);
    expect(
      atCap.pilot!.nationLedger?.some(
        (e) => e.kind === 'withdraw' && e.amount === -1000000
      )
    ).toBe(true);

    // Deposit also logs to ledger and migration preserves inbox/withdraw/ledger at v16
    const lifeCfg = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    lifeCfg.switches.economy = true;
    const dep = transferCommanderCreditsToNation(w2Ok.pilot!, 500, lifeCfg, nationCfg);
    expect(dep.ok).toBe(true);
    expect(
      dep.pilot!.nationLedger?.some((e) => e.kind === 'deposit' && e.amount === 500)
    ).toBe(true);

    const migrated = migrateSaveData(
      { pilot: dep.pilot, adminConfig: { ...fresh.adminConfig, nation: nationCfg } },
      CURRENT_SAVE_VERSION
    );
    expect(migrated.pilot.nationWithdraw).toEqual(dep.pilot!.nationWithdraw);
    expect(migrated.pilot.nationLedger).toEqual(dep.pilot!.nationLedger);
  });
});
