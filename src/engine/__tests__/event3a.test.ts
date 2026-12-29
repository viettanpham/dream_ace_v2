import { describe, expect, it } from 'vitest';
import {
  EVENT3_CHUC_MUNG_NAM_MOI_ID,
  EVENT3_HOA_DANG_ID,
  EVENT3_MUNG_CHIEN_THANG_ID,
  EVENT3_NGAY_HOI_TUYEN_QUAN_ID,
  EVENT3_QUOC_TANG_ID,
  EVENT3_TRUONG_SINH_ID,
  SYS_EVENT_TEMPLATES,
  cloneDefaultEventScales,
  cloneDefaultEventSystemConfig,
  cloneGameEvent,
} from '../../data/events';
import { getMapNodes } from '../../data/maps';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { refreshBaseEffects } from '../baseEffects';
import {
  computeMonthlySecurityV2Step,
  initBaseLife,
} from '../baseLife';
import { sanitizeBaseLifeConfig } from '../baseLifeConfig';
import { applyBaseOwnerChange } from '../baseCapture';
import {
  getActiveEventEffects,
  getEventSecurityPresenceForMonth,
  onBaseCapturedOrLostForEvents,
  startNationEvent,
} from '../event3';
import { getActiveModifiers } from '../events';
import { createDefaultAdminConfig, sanitizeWorldTimeConfig } from '../migration';
import { getHappinessView } from '../residentMood';
import { useGameStore } from '../../store/useGameStore';

function makeTestSetup(): {
  pilot: PilotAccount;
  adminCfg: AdminConfig;
  alliedSectorId: string;
  hostileSectorId: string;
} {
  const adminCfg = createDefaultAdminConfig();
  adminCfg.events = SYS_EVENT_TEMPLATES.map((ev) => cloneGameEvent(ev));
  adminCfg.eventScales = cloneDefaultEventScales();
  adminCfg.eventSystem = cloneDefaultEventSystemConfig();
  const baseLifeCfg = sanitizeBaseLifeConfig(adminCfg.baseLife);
  adminCfg.baseLife = baseLifeCfg;

  useGameStore.getState().startCampaign('CmdrEvent3A', 'striker');
  const rawPilot = useGameStore.getState().pilot!;
  const initialized = initBaseLife(
    rawPilot,
    baseLifeCfg,
    undefined,
    'event3a',
    0,
    adminCfg.nation,
    adminCfg.forceCommit,
    adminCfg.baseTypes
  );
  const pilot: PilotAccount = {
    ...initialized,
    worldClock: {
      ...(initialized.worldClock ?? {
        worldDay: 0,
        lastRealTs: 0,
        speed: 1,
        paused: false,
      }),
      worldDay: 0,
    },
  };

  const nodes = getMapNodes();
  const alliedNode =
    nodes.find((n) => pilot.baseStates?.[n.id]?.faction === 'allied') ??
    nodes[0];
  const hostileNode =
    nodes.find((n) => pilot.baseStates?.[n.id]?.faction === 'hostile') ??
    nodes[nodes.length - 1];

  return {
    pilot,
    adminCfg,
    alliedSectorId: alliedNode.id,
    hostileSectorId: hostileNode.id,
  };
}

describe('TASK EVENT3-ALL PART A — 3-layer events engine', () => {
  it('1) New Year applies to both factions, battle EXP x3 (+200%), happiness clamped at 100', () => {
    const { pilot, adminCfg, alliedSectorId, hostileSectorId } = makeTestSetup();
    const baseLifeCfg = sanitizeBaseLifeConfig(adminCfg.baseLife);
    const worldDay = 0; // Month 1, Day 1

    const alliedView = getActiveEventEffects(pilot, adminCfg, {
      worldDay,
      faction: 'allied',
      sectorId: alliedSectorId,
    });
    const hostileView = getActiveEventEffects(pilot, adminCfg, {
      worldDay,
      faction: 'hostile',
      sectorId: hostileSectorId,
    });

    expect(
      alliedView.events.some((i) => i.rowId === EVENT3_CHUC_MUNG_NAM_MOI_ID)
    ).toBe(true);
    expect(
      hostileView.events.some((i) => i.rowId === EVENT3_CHUC_MUNG_NAM_MOI_ID)
    ).toBe(true);

    const modsAllied = getActiveModifiers('exp', 'player', {
      events: adminCfg.events,
      worldDay,
      adminConfig: adminCfg,
      pilot,
      sectorId: alliedSectorId,
    });
    const modsHostile = getActiveModifiers('exp', 'enemy', {
      events: adminCfg.events,
      worldDay,
      adminConfig: adminCfg,
      pilot,
      sectorId: hostileSectorId,
    });
    // battleExpPct +200 -> 3x EXP multiplier
    expect(modsAllied.percent).toBeGreaterThanOrEqual(200);
    expect(modsHostile.percent).toBeGreaterThanOrEqual(200);
    expect(modsAllied.multiplier).toBeGreaterThanOrEqual(3);

    // Refresh base effects so happiness +100 is applied via 'event' provider, then check clamp at 100
    const refreshed = refreshBaseEffects(pilot, adminCfg);
    const alliedLife = refreshed.baseStates?.[alliedSectorId]?.life;
    expect(alliedLife).toBeTruthy();
    const hapView = getHappinessView(alliedLife, 'capital', baseLifeCfg);
    expect(hapView.target).toBe(100);
    expect(hapView.value).toBeLessThanOrEqual(100);
  });

  it('2) 15 days of New Year (securityPerDay 300) add 4500 security presence to Month 1', () => {
    const { pilot, adminCfg, alliedSectorId } = makeTestSetup();
    const baseLifeCfg = sanitizeBaseLifeConfig(adminCfg.baseLife);
    const dpm = sanitizeWorldTimeConfig(adminCfg.worldTime).daysPerMonth; // 30

    const secPoints = getEventSecurityPresenceForMonth(
      pilot,
      alliedSectorId,
      'allied',
      0, // Month 1: days [0, 30)
      dpm,
      adminCfg
    );
    expect(secPoints).toBe(4500);

    const life = pilot.baseStates![alliedSectorId].life!;
    const baseStep = computeMonthlySecurityV2Step({
      pilot,
      sectorId: alliedSectorId,
      faction: 'allied',
      baseType: 'fortress',
      life,
      cfg: baseLifeCfg,
      extra: { securityEventPoints: 0 },
    });
    const withEventStep = computeMonthlySecurityV2Step({
      pilot,
      sectorId: alliedSectorId,
      faction: 'allied',
      baseType: 'fortress',
      life,
      cfg: baseLifeCfg,
      extra: { securityEventPoints: secPoints },
    });
    expect(withEventStep.presence - baseStep.presence).toBe(4500);
  });

  it('3) hoa_dang applies to allied only, truong_sinh applies to hostile only (Month 6 days 1-15)', () => {
    const { pilot, adminCfg, alliedSectorId, hostileSectorId } = makeTestSetup();
    const dpm = sanitizeWorldTimeConfig(adminCfg.worldTime).daysPerMonth; // 30
    const month6Day1 = 5 * dpm; // Month 6, Day 1 (index 150)

    const alliedView = getActiveEventEffects(pilot, adminCfg, {
      worldDay: month6Day1,
      faction: 'allied',
      sectorId: alliedSectorId,
    });
    const hostileView = getActiveEventEffects(pilot, adminCfg, {
      worldDay: month6Day1,
      faction: 'hostile',
      sectorId: hostileSectorId,
    });

    expect(alliedView.events.some((i) => i.rowId === EVENT3_HOA_DANG_ID)).toBe(true);
    expect(alliedView.events.some((i) => i.rowId === EVENT3_TRUONG_SINH_ID)).toBe(false);

    expect(hostileView.events.some((i) => i.rowId === EVENT3_TRUONG_SINH_ID)).toBe(true);
    expect(hostileView.events.some((i) => i.rowId === EVENT3_HOA_DANG_ID)).toBe(false);

    // Day 16 of Month 6 -> neither active
    const month6Day16 = month6Day1 + 15;
    const afterView = getActiveEventEffects(pilot, adminCfg, {
      worldDay: month6Day16,
      faction: 'allied',
      sectorId: alliedSectorId,
    });
    expect(afterView.events.some((i) => i.rowId === EVENT3_HOA_DANG_ID)).toBe(false);
  });

  it('4) Base capture starts both mung_chien_thang (capturer) and quoc_tang (loser); re-trigger extends without duplicating', () => {
    const { pilot, adminCfg, hostileSectorId } = makeTestSetup();
    const dpm = sanitizeWorldTimeConfig(adminCfg.worldTime).daysPerMonth; // 30
    const day1 = 60;

    // First capture: allied takes hostileSectorId
    const res1 = applyBaseOwnerChange(
      pilot,
      hostileSectorId,
      'allied',
      day1,
      'assault',
      {
        nationCfg: adminCfg.nation,
        baseCaptureCfg: adminCfg.baseCapture,
        baseLifeCfg: adminCfg.baseLife,
        baseTypesCfg: adminCfg.baseTypes,
      }
    );
    const p1 = res1.pilot;
    const winInst1 = (p1.eventInstances ?? []).filter(
      (i) => i.rowId === EVENT3_MUNG_CHIEN_THANG_ID && i.faction === 'allied'
    );
    const lossInst1 = (p1.eventInstances ?? []).filter(
      (i) => i.rowId === EVENT3_QUOC_TANG_ID && i.faction === 'hostile'
    );
    expect(winInst1).toHaveLength(1);
    expect(lossInst1).toHaveLength(1);
    expect(winInst1[0].endDay).toBe(day1 + dpm);
    expect(lossInst1[0].endDay).toBe(day1 + dpm);

    // Re-trigger 10 days later -> extends endDay, no duplicate instances
    const day2 = day1 + 10;
    const res2 = onBaseCapturedOrLostForEvents(
      p1,
      hostileSectorId,
      'allied',
      'hostile',
      day2,
      adminCfg
    );
    const p2 = res2.pilot;
    const winInst2 = (p2.eventInstances ?? []).filter(
      (i) => i.rowId === EVENT3_MUNG_CHIEN_THANG_ID && i.faction === 'allied'
    );
    const lossInst2 = (p2.eventInstances ?? []).filter(
      (i) => i.rowId === EVENT3_QUOC_TANG_ID && i.faction === 'hostile'
    );
    expect(winInst2).toHaveLength(1);
    expect(lossInst2).toHaveLength(1);
    expect(winInst2[0].endDay).toBe(day1 + 2 * dpm);
    expect(lossInst2[0].endDay).toBe(day1 + 2 * dpm);
  });

  it('5) Huge nation event charges 5,000,000 CR, scales recruitCostPct to -90, refuses second start within 12 months', () => {
    const { pilot: basePilot, adminCfg, alliedSectorId } = makeTestSetup();
    const dpm = sanitizeWorldTimeConfig(adminCfg.worldTime).daysPerMonth; // 30
    const startFund = 10_000_000;
    const pilot: PilotAccount = {
      ...basePilot,
      nationFund: startFund,
    };
    const worldDay = 40; // Avoid New Year overlap

    const res1 = startNationEvent(
      pilot,
      EVENT3_NGAY_HOI_TUYEN_QUAN_ID,
      'huge',
      'allied',
      worldDay,
      adminCfg
    );
    expect(res1.ok).toBe(true);
    expect(res1.feeCr).toBe(5_000_000);
    expect(res1.pilot.nationFund).toBe(startFund - 5_000_000);

    // Check scaled effect recruitCostPct = -30 * 3 = -90
    const effectsView = getActiveEventEffects(res1.pilot, adminCfg, {
      worldDay,
      faction: 'allied',
      sectorId: alliedSectorId,
    });
    const instView = effectsView.events.find(
      (i) => i.rowId === EVENT3_NGAY_HOI_TUYEN_QUAN_ID
    );
    expect(instView).toBeTruthy();
    const recruitLine = instView!.effects.find((e) => e.key === 'recruitCostPct');
    expect(recruitLine?.value).toBe(-90);

    // Second start within 12 months (e.g. 100 days later) refused due to cooldown
    const res2 = startNationEvent(
      res1.pilot,
      EVENT3_NGAY_HOI_TUYEN_QUAN_ID,
      'normal',
      'allied',
      worldDay + 100,
      adminCfg
    );
    expect(res2.ok).toBe(false);
    expect(res2.reason).toBe('cooldown');
    expect(res2.cooldownLeftDays).toBeGreaterThan(0);

    // After 12 months (360 days) allowed again
    const res3 = startNationEvent(
      { ...res1.pilot, nationFund: 10_000_000 },
      EVENT3_NGAY_HOI_TUYEN_QUAN_ID,
      'normal',
      'allied',
      worldDay + 12 * dpm,
      adminCfg
    );
    expect(res3.ok).toBe(true);
    expect(res3.feeCr).toBe(500_000);
  });
});
