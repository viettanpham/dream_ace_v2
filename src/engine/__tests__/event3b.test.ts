import { describe, expect, it } from 'vitest';
import {
  EVENT3_DICH_BENH_ID,
  EVENT3_LE_HOI_MUA_VU_ID,
  EVENT3_SU_CO_CONG_TRINH_ID,
  EVENT3_THANG_MUA_SAM_ID,
  EVENT3_TO_CHUC_LE_HOI_ID,
  SYS_EVENT_TEMPLATES,
  cloneDefaultEventScales,
  cloneDefaultEventSystemConfig,
  cloneGameEvent,
} from '../../data/events';
import { getMapNodes } from '../../data/maps';
import type { AdminConfig, PilotAccount } from '../../types/game';
import {
  applyShoppingMonthDiscount,
  chooseBaseEventAutoOption,
  depositToBaseEventFund,
  getMedicineCostForPop,
  isBuildingPaused,
  quotePaidBaseEvent,
  resolveBaseEventCard,
  rollBaseEventForSector,
  startPaidBaseEvent,
  tickBaseEventsForDay,
} from '../baseEvents';
import { initBaseLife } from '../baseLife';
import { sanitizeBaseLifeConfig } from '../baseLifeConfig';
import { computePlannedGearProduction } from '../baseProduction';
import { createDefaultAdminConfig, sanitizeWorldTimeConfig } from '../migration';
import { expireInbox } from '../nationInbox';
import { useGameStore } from '../../store/useGameStore';

function makeTestSetup(): {
  pilot: PilotAccount;
  adminCfg: AdminConfig;
  capitalId: string;
  otherAlliedId: string;
} {
  const adminCfg = createDefaultAdminConfig();
  adminCfg.events = SYS_EVENT_TEMPLATES.map((ev) => cloneGameEvent(ev));
  adminCfg.eventScales = cloneDefaultEventScales();
  adminCfg.eventSystem = cloneDefaultEventSystemConfig();
  adminCfg.baseLife = sanitizeBaseLifeConfig(adminCfg.baseLife);

  useGameStore.getState().startCampaign('CmdrEvent3B', 'striker');
  const rawPilot = useGameStore.getState().pilot!;
  const initialized = initBaseLife(
    rawPilot,
    adminCfg.baseLife,
    undefined,
    'event3b',
    0,
    adminCfg.nation,
    adminCfg.forceCommit,
    adminCfg.baseTypes
  );
  const pilot: PilotAccount = {
    ...initialized,
    credits: 5_000_000,
    worldClock: {
      ...(initialized.worldClock ?? {
        worldDay: 0,
        lastRealTs: 0,
        speed: 1,
        paused: false,
      }),
      worldDay: 30,
    },
  };

  const nodes = getMapNodes();
  const isAllied = (n: (typeof nodes)[number]) =>
    (pilot.baseStates?.[n.id]?.faction ?? n.initialFaction) === 'allied';
  const capitalNode =
    nodes.find((n) => n.baseType === 'capital' && isAllied(n)) ??
    nodes.find((n) => isAllied(n)) ??
    nodes[0];
  const otherAlliedNode =
    nodes.find((n) => n.id !== capitalNode.id && isAllied(n)) ?? capitalNode;

  return {
    pilot,
    adminCfg,
    capitalId: capitalNode.id,
    otherAlliedId: otherAlliedNode.id,
  };
}

describe('TASK EVENT3-ALL PART B — Base events & Quỹ tổ chức sự kiện', () => {
  it('1) Seeded roll picks le_hoi_mua_vu when happiness > 70 and activates instance', () => {
    const { pilot: basePilot, adminCfg, capitalId } = makeTestSetup();
    const bs = basePilot.baseStates![capitalId];
    const pilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [capitalId]: {
          ...bs,
          life: {
            ...bs.life!,
            happiness: 85,
          },
        },
      },
    };

    // Deterministic RNG sequence: 0.01 triggers (< 5%), 0.001 picks first candidate (le_hoi_mua_vu)
    const rolls = [0.01, 0.001];
    let idx = 0;
    const rng = () => rolls[idx++] ?? 0.001;

    const res = rollBaseEventForSector(pilot, capitalId, 30, adminCfg, rng);
    expect(res.triggered).toBe(true);
    expect(res.rowId).toBe(EVENT3_LE_HOI_MUA_VU_ID);
    expect(
      (res.pilot.eventInstances ?? []).some(
        (i) => i.rowId === EVENT3_LE_HOI_MUA_VU_ID && i.sectorId === capitalId
      )
    ).toBe(true);
  });

  it('2) Medicine for 100,000 people = 2,000 CR, and timeout follows 3-month upkeep fund rule', () => {
    const { pilot: basePilot, adminCfg, capitalId } = makeTestSetup();
    expect(getMedicineCostForPop(100_000, adminCfg)).toBe(2000);

    const bs = basePilot.baseStates![capitalId];
    // Case A: rich base fund (well above 3 months upkeep + 2000) -> auto picks buy_medicine
    const richPilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [capitalId]: {
          ...bs,
          life: {
            ...bs.life!,
            pop: 100_000,
            fund: 5_000_000,
          },
        },
      },
    };
    expect(
      chooseBaseEventAutoOption(richPilot, capitalId, EVENT3_DICH_BENH_ID, adminCfg)
    ).toBe('buy_medicine');

    // Case B: low base fund (under 3 months upkeep) -> timeout auto picks quarantine (free)
    const poorPilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [capitalId]: {
          ...bs,
          life: {
            ...bs.life!,
            pop: 100_000,
            fund: 100,
          },
        },
      },
    };
    expect(
      chooseBaseEventAutoOption(poorPilot, capitalId, EVENT3_DICH_BENH_ID, adminCfg)
    ).toBe('quarantine');

    // Simulate inbox item timing out on richPilot -> deducts 2,000 CR
    const withInbox: PilotAccount = {
      ...richPilot,
      nationInbox: {
        items: [
          {
            id: 'inbox_ep_1',
            kind: 'base_event',
            action: 'council_policy',
            risk: 'safe',
            sectorId: capitalId,
            amount: 2000,
            createdDay: 30,
            deadlineDay: 60,
            councilPick: 'approve',
            status: 'open',
            payload: {
              rowId: EVENT3_DICH_BENH_ID,
              sectorId: capitalId,
              costCr: 2000,
            },
          },
        ],
      },
    };
    const resolved = expireInbox(
      withInbox,
      60,
      adminCfg.nation,
      adminCfg.baseLife
    );
    expect(resolved.resolvedIds).toContain('inbox_ep_1');
    expect(resolved.pilot.baseStates![capitalId].life!.fund).toBe(5_000_000 - 2000);
  });

  it('3) Festival at 500,000 people = 5,000 / 25,000 / 50,000 CR, happiness +10/+20/+30, cooldown refused', () => {
    const { pilot: basePilot, adminCfg, capitalId } = makeTestSetup();
    const bs = basePilot.baseStates![capitalId];
    const pilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [capitalId]: {
          ...bs,
          life: {
            ...bs.life!,
            pop: 500_000,
            fund: 500_000,
          },
        },
      },
    };

    const qNormal = quotePaidBaseEvent(pilot, capitalId, EVENT3_TO_CHUC_LE_HOI_ID, 'normal', 30, adminCfg);
    const qBig = quotePaidBaseEvent(pilot, capitalId, EVENT3_TO_CHUC_LE_HOI_ID, 'big', 30, adminCfg);
    const qHuge = quotePaidBaseEvent(pilot, capitalId, EVENT3_TO_CHUC_LE_HOI_ID, 'huge', 30, adminCfg);

    expect(qNormal.feeCr).toBe(5000);
    expect(qBig.feeCr).toBe(25000);
    expect(qHuge.feeCr).toBe(50000);

    expect(qNormal.scaledEffects.find((e) => e.key === 'happinessPlus')?.value).toBe(10);
    expect(qBig.scaledEffects.find((e) => e.key === 'happinessPlus')?.value).toBe(20);
    expect(qHuge.scaledEffects.find((e) => e.key === 'happinessPlus')?.value).toBe(30);

    const started = startPaidBaseEvent(
      pilot,
      capitalId,
      EVENT3_TO_CHUC_LE_HOI_ID,
      'huge',
      30,
      adminCfg
    );
    expect(started.ok).toBe(true);
    expect(started.feeCr).toBe(50000);
    expect(started.pilot.baseStates![capitalId].life!.fund).toBe(450_000);

    // Repeat within 6 months -> refused with 'cooldown'
    const second = startPaidBaseEvent(
      started.pilot,
      capitalId,
      EVENT3_TO_CHUC_LE_HOI_ID,
      'normal',
      30 + 60,
      adminCfg
    );
    expect(second.ok).toBe(false);
    expect(second.reason).toBe('cooldown');
    expect(second.cooldownLeftDays).toBeGreaterThan(0);
  });

  it('4) Để tự sửa pauses the damaged building for 10 days and resumes after 10 days', () => {
    const { pilot: basePilot, adminCfg, capitalId } = makeTestSetup();
    const bs = basePilot.baseStates![capitalId];
    const buildings = [
      ...(bs.life!.buildings ?? []).filter((b) => b.id !== 'xuong_che_tao'),
      { id: 'xuong_che_tao', level: 5, doneDay: null },
    ];
    const pilot: PilotAccount = {
      ...basePilot,
      baseStates: {
        ...basePilot.baseStates,
        [capitalId]: {
          ...bs,
          life: {
            ...bs.life!,
            pop: 200_000,
            happiness: 80,
            buildings,
          },
        },
      },
    };

    const beforeProd = computePlannedGearProduction(
      capitalId,
      pilot.baseStates![capitalId].life!,
      'capital',
      undefined,
      adminCfg.baseLife,
      adminCfg.baseTypes,
      { staffing: () => 1 }
    );
    expect(beforeProd).toBeGreaterThan(0);

    const res = resolveBaseEventCard(
      pilot,
      capitalId,
      EVENT3_SU_CO_CONG_TRINH_ID,
      'self_fix',
      30,
      adminCfg,
      { buildingId: 'xuong_che_tao' }
    );
    expect(res.ok).toBe(true);
    const pausedLife = res.pilot.baseStates![capitalId].life!;
    expect(pausedLife.buildingPausedUntil?.['xuong_che_tao']).toBe(40);
    expect(isBuildingPaused(pausedLife, 'xuong_che_tao', 30)).toBe(true);
    expect(isBuildingPaused(pausedLife, 'xuong_che_tao', 39)).toBe(true);
    expect(isBuildingPaused(pausedLife, 'xuong_che_tao', 40)).toBe(false);

    // Paused factory produces less (0 from xuong_che_tao)
    const duringProd = computePlannedGearProduction(
      capitalId,
      pausedLife,
      'capital',
      undefined,
      adminCfg.baseLife,
      adminCfg.baseTypes,
      { staffing: () => 1 }
    );
    expect(duringProd).toBeLessThan(beforeProd);

    // On day 40, daily tick clears pause
    const afterTick = tickBaseEventsForDay(res.pilot, 40, adminCfg);
    const resumedLife = afterTick.pilot.baseStates![capitalId].life!;
    expect(resumedLife.buildingPausedUntil?.['xuong_che_tao']).toBeUndefined();
    const afterProd = computePlannedGearProduction(
      capitalId,
      resumedLife,
      'capital',
      undefined,
      adminCfg.baseLife,
      adminCfg.baseTypes,
      { staffing: () => 1 }
    );
    expect(afterProd).toBe(beforeProd);
  });

  it('5) Shopping month discounts chỉ huy (and other bases) NOT that base government, and eventFund can go negative', () => {
    const { pilot: basePilot, adminCfg, capitalId, otherAlliedId } = makeTestSetup();
    const dpm = sanitizeWorldTimeConfig(adminCfg.worldTime).daysPerMonth;
    const bs = basePilot.baseStates![capitalId];
    let pilot: PilotAccount = {
      ...basePilot,
      credits: 2_000_000,
      baseStates: {
        ...basePilot.baseStates,
        [capitalId]: {
          ...bs,
          life: {
            ...bs.life!,
            fund: 500_000,
            eventFund: 0,
          },
        },
      },
    };

    // Cannot open Tháng mua sắm without >= 500,000 in Quỹ tổ chức sự kiện
    const failOpen = startPaidBaseEvent(
      pilot,
      capitalId,
      EVENT3_THANG_MUA_SAM_ID,
      'normal',
      30,
      adminCfg
    );
    expect(failOpen.ok).toBe(false);
    expect(failOpen.reason).toBe('needs_event_fund');

    // Chỉ huy deposits 500,000 into eventFund
    const dep = depositToBaseEventFund(pilot, capitalId, 500_000);
    expect(dep.ok).toBe(true);
    pilot = dep.pilot;
    expect(pilot.baseStates![capitalId].life!.eventFund).toBe(500_000);

    // Now open Tháng mua sắm (normal: -30% buyPrice, 100,000 CR opening fee from base fund)
    const opened = startPaidBaseEvent(
      pilot,
      capitalId,
      EVENT3_THANG_MUA_SAM_ID,
      'normal',
      30,
      adminCfg
    );
    expect(opened.ok).toBe(true);
    pilot = opened.pilot;
    expect(pilot.baseStates![capitalId].life!.fund).toBe(400_000);

    // Base government buying from itself gets NO discount
    const selfDisc = applyShoppingMonthDiscount(
      pilot,
      capitalId,
      'base',
      1_000_000,
      35,
      adminCfg,
      { buyerSectorId: capitalId }
    );
    expect(selfDisc.eligible).toBe(false);
    expect(selfDisc.discountCr).toBe(0);
    expect(selfDisc.finalPriceCr).toBe(1_000_000);

    // Chỉ huy buying gets 30% discount; big purchase drives eventFund NEGATIVE!
    const cmdrDisc = applyShoppingMonthDiscount(
      pilot,
      capitalId,
      'chi_huy',
      2_000_000,
      35,
      adminCfg
    );
    expect(cmdrDisc.eligible).toBe(true);
    expect(cmdrDisc.discountPct).toBe(30);
    expect(cmdrDisc.discountCr).toBe(600_000);
    expect(cmdrDisc.finalPriceCr).toBe(1_400_000);
    expect(cmdrDisc.pilot.baseStates![capitalId].life!.eventFund).toBe(-100_000);
    expect(
      (cmdrDisc.pilot.nationLedger ?? []).some(
        (e) => e.kind === 'khuyen_mai' && e.amount === -600_000
      )
    ).toBe(true);

    // Another base buying from capital DOES get discount
    if (otherAlliedId !== capitalId) {
      const otherDisc = applyShoppingMonthDiscount(
        cmdrDisc.pilot,
        capitalId,
        'base',
        100_000,
        35,
        adminCfg,
        { buyerSectorId: otherAlliedId }
      );
      expect(otherDisc.eligible).toBe(true);
      expect(otherDisc.discountCr).toBe(30_000);
    }

    // Even after 3-month cooldown, reopen refused while eventFund is negative!
    const reopenFail = startPaidBaseEvent(
      cmdrDisc.pilot,
      capitalId,
      EVENT3_THANG_MUA_SAM_ID,
      'normal',
      30 + 4 * dpm,
      adminCfg
    );
    expect(reopenFail.ok).toBe(false);
    expect(reopenFail.reason).toBe('needs_event_fund');
  });
});
