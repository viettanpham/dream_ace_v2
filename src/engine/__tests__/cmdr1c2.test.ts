import { describe, expect, it } from 'vitest';
import type { PilotAccount } from '../../types/game';
import {
  getCommanderUpkeepView,
  getEffectiveNationSharePct,
  runMonthlyCommanderUpkeep,
  sanitizeCommanderFleetsConfig,
} from '../commanderFleets';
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

describe('CMDR-1c2: Commander fleet upkeep funding split, cap & council proposal', () => {
  it('(a) defaults: 100 GEAR x 300 = 30.000/month -> nation 9.000 / wallet 21.000; override cmdrNationSharePct=0 -> nation 0 / wallet 30.000', () => {
    const fresh = createFreshCampaignState('SplitTest', 'striker', makeSeededRng(101));
    const pilot: PilotAccount = {
      ...fresh.pilot,
      credits: 100_000,
      nationFund: 100_000,
    };

    expect(getEffectiveNationSharePct(pilot, fresh.adminConfig)).toBe(30);
    const viewBefore = getCommanderUpkeepView(pilot, fresh.adminConfig);
    expect(viewBefore.perMonthCost).toBe(30_000);
    expect(viewBefore.sharePct).toBe(30);
    expect(viewBefore.nationPart).toBe(9_000);
    expect(viewBefore.walletPart).toBe(21_000);
    expect(viewBefore.capRemaining).toBe(491_000);
    expect(viewBefore.walletEnough).toBe(true);
    expect(viewBefore.last).toBeNull();
    expect(viewBefore.openProposal).toBeNull();

    const m1 = runMonthlyCommanderUpkeep(pilot, 30, fresh.adminConfig);
    expect(m1.totalCost).toBe(30_000);
    expect(m1.nationPaid).toBe(9_000);
    expect(m1.walletPaid).toBe(21_000);
    expect(m1.nationInPlace).toBe(0);
    expect(m1.debtAdded).toBe(0);
    expect(m1.fundShort).toBe(false);
    expect(m1.capHit).toBe(false);
    expect(m1.pilot.credits).toBe(79_000);
    expect(m1.pilot.nationFund).toBe(91_000);

    // Override pilot.cmdrNationSharePct = 0 -> 100% wallet (nation 0 / wallet 30.000)
    const pilotZero: PilotAccount = {
      ...m1.pilot,
      cmdrNationSharePct: 0,
    };
    expect(getEffectiveNationSharePct(pilotZero, fresh.adminConfig)).toBe(0);
    const m2 = runMonthlyCommanderUpkeep(pilotZero, 60, fresh.adminConfig);
    expect(m2.nationPaid).toBe(0);
    expect(m2.walletPaid).toBe(30_000);
    expect(m2.nationInPlace).toBe(0);
    expect(m2.debtAdded).toBe(0);
    expect(m2.pilot.credits).toBe(49_000);
    expect(m2.pilot.nationFund).toBe(91_000);
  });

  it('(b) cap: cost 2.000.000 with share 90% -> nation pays exactly 500.000, rest from wallet', () => {
    const fresh = createFreshCampaignState('CapTest', 'striker', makeSeededRng(202));
    // 100 GEAR x 20.000 CR/GEAR = 2.000.000 CR/month
    const cfg = {
      ...fresh.adminConfig,
      fleets: {
        ...fresh.adminConfig.fleets!,
        commander: {
          ...fresh.adminConfig.fleets!.commander!,
          upkeepPerGearMonth: 20_000,
          nationMonthlyCapCr: 500_000,
        },
      },
    };
    const pilot: PilotAccount = {
      ...fresh.pilot,
      cmdrNationSharePct: 90,
      credits: 2_000_000,
      nationFund: 5_000_000,
    };

    const res = runMonthlyCommanderUpkeep(pilot, 30, cfg);
    expect(res.totalCost).toBe(2_000_000);
    expect(res.nationPaid).toBe(500_000);
    expect(res.walletPaid).toBe(1_500_000);
    expect(res.nationInPlace).toBe(0);
    expect(res.debtAdded).toBe(0);
    expect(res.capHit).toBe(true);
    expect(res.fundShort).toBe(false);
    expect(res.pilot.credits).toBe(500_000);
    expect(res.pilot.nationFund).toBe(4_500_000);
  });

  it('(c) wallet short: wallet 5.000 -> nation pays in place within cap, remainder to commanderDebt, no fleet removed, lastCmdrUpkeep adds up', () => {
    const fresh = createFreshCampaignState('ShortWalletTest', 'striker', makeSeededRng(303));
    // 100 GEAR x 1.000 = 100.000 CR/month; cap 40.000, share 30% -> nationWanted 30.000,
    // walletWanted 70.000, wallet pays 5.000, missing 65.000 -> nationInPlace capped at 10.000, debt +55.000
    const cfg = {
      ...fresh.adminConfig,
      fleets: {
        ...fresh.adminConfig.fleets!,
        commander: {
          ...fresh.adminConfig.fleets!.commander!,
          upkeepPerGearMonth: 1_000,
          nationMonthlyCapCr: 40_000,
        },
      },
    };
    const pilot: PilotAccount = {
      ...fresh.pilot,
      credits: 5_000,
      nationFund: 500_000,
    };
    const fleetCountBefore = pilot.fleets!.ally.length;

    const res = runMonthlyCommanderUpkeep(pilot, 30, cfg);
    expect(res.totalCost).toBe(100_000);
    expect(res.nationPaid).toBe(30_000);
    expect(res.walletPaid).toBe(5_000);
    expect(res.nationInPlace).toBe(10_000);
    expect(res.debtAdded).toBe(55_000);
    expect(res.capHit).toBe(true);
    expect(res.fundShort).toBe(false);
    expect(res.pilot.credits).toBe(0);
    expect(res.pilot.nationFund).toBe(460_000);
    expect(res.pilot.commanderDebt).toBe(55_000);
    expect(res.pilot.fleets!.ally.length).toBe(fleetCountBefore);

    const last = res.pilot.fleets!.lastCmdrUpkeep;
    expect(last).toBeDefined();
    expect(last!.day).toBe(30);
    expect(
      last!.nationPaid + last!.walletPaid + last!.nationInPlace + last!.debtAdded
    ).toBe(last!.cost);

    const lastLog = res.pilot.fleetLog?.[res.pilot.fleetLog.length - 1];
    expect(lastLog?.textVi).toContain('trả thay');
    expect(lastLog?.textEn).toContain('nation in place');
  });

  it('(d) fund short creates ONE council_cmdr_share item "…xuống 15%", no duplicate while open; Approve lowers to 15, Reject changes nothing', () => {
    const fresh = createFreshCampaignState('ProposalTest', 'striker', makeSeededRng(404));
    const pilot: PilotAccount = {
      ...fresh.pilot,
      credits: 100_000,
      nationFund: 2_000, // short of 9.000
    };

    const m1 = runMonthlyCommanderUpkeep(pilot, 30, fresh.adminConfig);
    expect(m1.fundShort).toBe(true);
    expect(m1.nationPaid).toBe(2_000);
    expect(m1.walletPaid).toBe(28_000);
    expect(m1.pilot.nationFund).toBe(0);

    const openItems1 = (m1.pilot.nationInbox?.items ?? []).filter(
      (i) => i.kind === 'council_cmdr_share' && i.status === 'open'
    );
    expect(openItems1.length).toBe(1);
    const proposal = openItems1[0];
    expect(proposal.risk).toBe('safe');
    expect(proposal.deadlineDay).toBe(37);
    expect(proposal.payload?.newPct).toBe(15);
    expect(proposal.payload?.oldPct).toBe(30);
    expect(String(proposal.payload?.textVi ?? '')).toContain('xuống 15%');
    expect(String(proposal.payload?.textEn ?? '')).toContain('15%');

    const view = getCommanderUpkeepView(m1.pilot, fresh.adminConfig);
    expect(view.openProposal).toEqual({
      id: proposal.id,
      newPct: 15,
      deadlineDay: 37,
    });

    // Second month while still open: must NOT create a second open proposal
    const m2 = runMonthlyCommanderUpkeep(
      { ...m1.pilot, nationFund: 0 },
      60,
      fresh.adminConfig
    );
    const openItems2 = (m2.pilot.nationInbox?.items ?? []).filter(
      (i) => i.kind === 'council_cmdr_share' && i.status === 'open'
    );
    expect(openItems2.length).toBe(1);

    // Reject changes nothing
    const rejected = resolveInboxItem(
      m1.pilot,
      proposal.id,
      'reject',
      undefined,
      fresh.adminConfig.nation,
      fresh.adminConfig.baseLife,
      'commander'
    );
    expect(rejected.ok).toBe(true);
    expect(rejected.pilot?.cmdrNationSharePct).toBeUndefined();
    expect(getEffectiveNationSharePct(rejected.pilot!, fresh.adminConfig)).toBe(30);

    // Approve lowers share to 15
    const approved = resolveInboxItem(
      m1.pilot,
      proposal.id,
      'approve',
      undefined,
      fresh.adminConfig.nation,
      fresh.adminConfig.baseLife,
      'commander'
    );
    expect(approved.ok).toBe(true);
    expect(approved.pilot?.cmdrNationSharePct).toBe(15);
    expect(getEffectiveNationSharePct(approved.pilot!, fresh.adminConfig)).toBe(15);
  });

  it('(e) open item auto-approves at deadline (created + 7) as system and never raises share; old save loads with defaults', () => {
    const fresh = createFreshCampaignState('AutoApproveTest', 'striker', makeSeededRng(505));
    const pilot: PilotAccount = {
      ...fresh.pilot,
      credits: 100_000,
      nationFund: 1_000,
    };

    const m1 = runMonthlyCommanderUpkeep(pilot, 30, fresh.adminConfig);
    const openItem = (m1.pilot.nationInbox?.items ?? []).find(
      (i) => i.kind === 'council_cmdr_share' && i.status === 'open'
    )!;
    expect(openItem.deadlineDay).toBe(37);

    // Day 36: still open
    const beforeDue = expireInbox(
      m1.pilot,
      36,
      fresh.adminConfig.nation,
      fresh.adminConfig.baseLife
    );
    expect(beforeDue.resolvedIds).toEqual([]);
    expect(beforeDue.pilot.cmdrNationSharePct).toBeUndefined();

    // Day 37 (created + 7): auto-approved as 'system' -> share drops to 15
    const atDue = expireInbox(
      m1.pilot,
      37,
      fresh.adminConfig.nation,
      fresh.adminConfig.baseLife
    );
    expect(atDue.resolvedIds).toEqual([openItem.id]);
    expect(atDue.pilot.cmdrNationSharePct).toBe(15);
    const resolvedItem = atDue.pilot.nationInbox?.items.find((i) => i.id === openItem.id);
    expect(resolvedItem?.status).toBe('approved');
    expect(resolvedItem?.resolvedBy).toBe('system');

    // Never raises share if player already lowered to 10 before deadline
    const alreadyLower: PilotAccount = { ...m1.pilot, cmdrNationSharePct: 10 };
    const atDueLower = expireInbox(
      alreadyLower,
      37,
      fresh.adminConfig.nation,
      fresh.adminConfig.baseLife
    );
    expect(atDueLower.pilot.cmdrNationSharePct).toBe(10);

    // Old save/config holding legacy upkeepWalletPct and missing new fields loads with defaults
    const legacyCmdrCfg = sanitizeCommanderFleetsConfig({
      upkeepWalletPct: 40,
    } as unknown as Record<string, unknown>);
    expect(legacyCmdrCfg.upkeepNationPct).toBe(30);
    expect(legacyCmdrCfg.nationMonthlyCapCr).toBe(500_000);
    expect(legacyCmdrCfg.councilProposalDays).toBe(7);
    expect(legacyCmdrCfg.councilProposalFactorPct).toBe(50);

    const rawSave = {
      ...fresh,
      pilot: { ...fresh.pilot },
      adminConfig: {
        ...fresh.adminConfig,
        fleets: {
          ...fresh.adminConfig.fleets,
          commander: { upkeepWalletPct: 40 },
        },
      },
    };
    const migrated = migrateSaveData(rawSave, CURRENT_SAVE_VERSION, makeSeededRng(606));
    expect(migrated.pilot.cmdrNationSharePct).toBeUndefined();
    expect(migrated.pilot.fleets?.lastCmdrUpkeep).toBeUndefined();
    expect(migrated.adminConfig.fleets?.commander?.upkeepNationPct).toBe(30);
    expect(migrated.adminConfig.fleets?.commander?.nationMonthlyCapCr).toBe(500_000);
    expect(migrated.adminConfig.fleets?.commander?.councilProposalDays).toBe(7);
    expect(migrated.adminConfig.fleets?.commander?.councilProposalFactorPct).toBe(50);
    expect(migrated.adminConfig.nation?.inbox?.deadlineDaysByKind?.council_cmdr_share).toBe(7);
  });
});
