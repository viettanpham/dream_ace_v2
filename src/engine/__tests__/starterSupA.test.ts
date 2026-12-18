import { describe, expect, it } from 'vitest';
import { cloneDefaultEvents, SYS_EVENT_GOLDEN_HOUR_ID } from '../../data/events';
import { useGameStore } from '../../store/useGameStore';
import { applyEventModifiersToBattleRewards, getActiveEvents } from '../events';
import { createFreshCampaignState } from '../migration';
import { mulberry32 } from '../mapGenerator';
import {
  buildStarterSupportEvent,
  computeStarterSupportExp,
  DEFAULT_STARTER_SUPPORT_CONFIG,
  getStarterSupportMaxLevel,
  isStarterSupportActive,
  sanitizeStarterSupportConfig,
  SYS_STARTER_SUPPORT_EVENT_ID,
} from '../starterSupport';

describe('TASK STARTER-SUP-a — Starter Warrior Support (Hỗ trợ chiến binh VSS)', () => {
  it('(a) calculates max level = 30 + 50 x 50% = 55, and turns off when enabled=false or maxLevel<=0', () => {
    expect(getStarterSupportMaxLevel(DEFAULT_STARTER_SUPPORT_CONFIG)).toBe(55);
    expect(
      getStarterSupportMaxLevel({
        ...DEFAULT_STARTER_SUPPORT_CONFIG,
        enabled: false,
      })
    ).toBe(0);
    expect(
      isStarterSupportActive(
        { ...DEFAULT_STARTER_SUPPORT_CONFIG, enabled: false },
        10
      )
    ).toBe(false);
    expect(
      getStarterSupportMaxLevel({
        ...DEFAULT_STARTER_SUPPORT_CONFIG,
        baseLevel: 0,
        worldLevel: 0,
      })
    ).toBe(0);
    expect(
      isStarterSupportActive(
        { ...DEFAULT_STARTER_SUPPORT_CONFIG, baseLevel: 0, worldLevel: 0 },
        1
      )
    ).toBe(false);

    const sanitized = sanitizeStarterSupportConfig({
      enabled: true,
      lossHpRatio: -5,
      winExpRatio: Number.NaN,
      baseLevel: 10,
      worldLevel: 999_999_999_999,
      worldLevelPct: 50,
      includeRetreat: false,
    });
    expect(sanitized.lossHpRatio).toBe(0);
    expect(sanitized.winExpRatio).toBe(DEFAULT_STARTER_SUPPORT_CONFIG.winExpRatio);
    expect(sanitized.worldLevel).toBe(999_999_999);
    expect(sanitized.includeRetreat).toBe(false);
  });

  it('(b) computes HP-lost EXP, win share EXP, loss winPart=0, retreat includeRetreat=false -> 0, and finalize adds HP-only EXP', () => {
    expect(
      computeStarterSupportExp(
        { hpLost: 400, won: true, retreated: false, winExp: 1260 },
        DEFAULT_STARTER_SUPPORT_CONFIG
      )
    ).toEqual({
      hpLost: 400,
      lossPart: 800,
      winPart: 630,
      total: 1430,
    });

    expect(
      computeStarterSupportExp(
        { hpLost: 400, won: false, retreated: false, winExp: 1260 },
        DEFAULT_STARTER_SUPPORT_CONFIG
      )
    ).toEqual({
      hpLost: 400,
      lossPart: 800,
      winPart: 0,
      total: 800,
    });

    expect(
      computeStarterSupportExp(
        { hpLost: 400, won: false, retreated: true, winExp: 1260 },
        { ...DEFAULT_STARTER_SUPPORT_CONFIG, includeRetreat: false }
      )
    ).toEqual({
      hpLost: 400,
      lossPart: 0,
      winPart: 0,
      total: 0,
    });

    // Store finalize path: only HP damage (not shield) counts; total is added after events
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('StarterTester', 'striker');
    useGameStore.getState().adminUpdateConfig({
      events: [],
      prestage: { enabled: false, countdownSec: 0 },
      starterSupport: { ...DEFAULT_STARTER_SUPPORT_CONFIG },
    });
    useGameStore.getState().startBattle();
    const battleBefore = useGameStore.getState().battle!;
    const playerUnit = battleBefore.units.find((u) => u.isPlayer)!;
    const enemyUnit = battleBefore.units.find((u) => u.side === 'enemy')!;
    useGameStore.setState({
      battle: {
        ...battleBefore,
        events: [
          ...battleBefore.events,
          {
            id: 'ev_dmg_hp_shield',
            round: 1,
            turn: 1,
            type: 'damage',
            actorId: enemyUnit.id,
            targetId: playerUnit.id,
            amount: 550,
            shieldAbsorbed: 150,
            hpDamage: 400,
          },
        ],
      },
    });
    useGameStore.getState().retreatBattle();
    const summary = useGameStore.getState().battle?.summary;
    expect(summary?.starterSupport).toEqual({
      hpLost: 400,
      lossPart: 800,
      winPart: 0,
      total: 800,
      maxLevel: 55,
    });
    expect(summary?.expGained).toBeGreaterThanOrEqual(800);
  });

  it('(c) GEAR level 55 or more receives no starter support and no synthetic event', () => {
    expect(isStarterSupportActive(DEFAULT_STARTER_SUPPORT_CONFIG, 54)).toBe(true);
    expect(isStarterSupportActive(DEFAULT_STARTER_SUPPORT_CONFIG, 55)).toBe(false);
    expect(isStarterSupportActive(DEFAULT_STARTER_SUPPORT_CONFIG, 70)).toBe(false);
    expect(buildStarterSupportEvent(DEFAULT_STARTER_SUPPORT_CONFIG, 55)).toBeNull();
    expect(buildStarterSupportEvent(DEFAULT_STARTER_SUPPORT_CONFIG, 80)).toBeNull();

    const fresh = createFreshCampaignState('CapTester', 'striker', mulberry32(7));
    const cappedPilot = {
      ...fresh.pilot,
      gears: {
        ...fresh.pilot.gears,
        [fresh.pilot.activeGearId]: {
          ...fresh.pilot.gears[fresh.pilot.activeGearId],
          level: 55,
        },
      },
    };
    const active = getActiveEvents({
      pilot: cappedPilot,
      adminConfig: { ...fresh.adminConfig, events: [] },
    });
    expect(active.some((e) => e.id === SYS_STARTER_SUPPORT_EVENT_ID)).toBe(false);

    // Finalize at level 55 omits starterSupport summary
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('CapTester', 'striker');
    useGameStore.getState().adminUpdateConfig({
      events: [],
      prestage: { enabled: false, countdownSec: 0 },
    });
    const st = useGameStore.getState();
    useGameStore.setState({
      pilot: {
        ...st.pilot,
        gears: {
          ...st.pilot.gears,
          [st.pilot.activeGearId]: {
            ...st.pilot.gears[st.pilot.activeGearId],
            level: 55,
          },
        },
      },
    });
    useGameStore.getState().startBattle();
    const b = useGameStore.getState().battle!;
    const p = b.units.find((u) => u.isPlayer)!;
    const e = b.units.find((u) => u.side === 'enemy')!;
    useGameStore.setState({
      battle: {
        ...b,
        events: [
          ...b.events,
          {
            id: 'ev_dmg_55',
            round: 1,
            turn: 1,
            type: 'damage',
            actorId: e.id,
            targetId: p.id,
            amount: 400,
            shieldAbsorbed: 0,
            hpDamage: 400,
          },
        ],
      },
    });
    useGameStore.getState().retreatBattle();
    expect(useGameStore.getState().battle?.summary?.starterSupport).toBeUndefined();
  });

  it('(d) sys_starter_support appears in getActiveEvents only while active and keeps existing events/rewards identical', () => {
    const fresh = createFreshCampaignState('EventTester', 'striker', mulberry32(19));
    const fixedNow = Date.parse('2026-11-27T10:00:00+07:00');
    const goldenOnly = cloneDefaultEvents().filter(
      (ev) => ev.id === SYS_EVENT_GOLDEN_HOUR_ID
    );
    const adminBase = {
      ...fresh.adminConfig,
      events: goldenOnly,
      worldTime: { ...fresh.adminConfig.worldTime!, daysPerMonth: 30 },
    };
    const activePilot = {
      ...fresh.pilot,
      worldClock: { ...fresh.pilot.worldClock!, worldDay: 10 },
    };

    // Missing pilot -> never appended
    const noPilotActive = getActiveEvents(
      { adminConfig: adminBase, worldDay: 10 },
      fixedNow
    );
    expect(noPilotActive.some((e) => e.id === SYS_STARTER_SUPPORT_EVENT_ID)).toBe(false);

    // Active pilot (< 55) -> appended once with empty modifiers and maxLevel in descriptions
    const withPilotActive = getActiveEvents(
      { pilot: activePilot, adminConfig: adminBase, worldDay: 10 },
      fixedNow
    );
    const starterMatches = withPilotActive.filter(
      (e) => e.id === SYS_STARTER_SUPPORT_EVENT_ID
    );
    expect(starterMatches).toHaveLength(1);
    expect(starterMatches[0].modifiers).toEqual([]);
    expect(starterMatches[0].duration).toEqual({ kind: 'untilOff' });
    expect(starterMatches[0].nameVi).toBe('Hỗ trợ chiến binh VSS');
    expect(starterMatches[0].descriptionVi).toContain('cấp 55.');
    expect(starterMatches[0].descriptionVi).not.toContain('Tới khi tắt');
    expect(starterMatches[0].descriptionEn).not.toContain('Until off');

    // Also never duplicated if already in events list
    const withDuplicateInput = getActiveEvents(
      {
        pilot: activePilot,
        adminConfig: { ...adminBase, events: [...goldenOnly, starterMatches[0]] },
        worldDay: 10,
      },
      fixedNow
    );
    expect(
      withDuplicateInput.filter((e) => e.id === SYS_STARTER_SUPPORT_EVENT_ID)
    ).toHaveLength(1);

    // Existing events & reward math remain identical when starterSupport toggles ON vs OFF
    const baseRewards = {
      expGained: 1000,
      creditsGained: 500,
      warPointsGained: 40,
      fullVictoryExp: 1000,
    };
    const rewardsWithStarter = applyEventModifiersToBattleRewards(baseRewards, {
      pilot: activePilot,
      adminConfig: adminBase,
      worldDay: 10,
      nowMs: fixedNow,
      won: true,
    });
    const rewardsWithoutStarter = applyEventModifiersToBattleRewards(baseRewards, {
      pilot: activePilot,
      adminConfig: {
        ...adminBase,
        starterSupport: { ...DEFAULT_STARTER_SUPPORT_CONFIG, enabled: false },
      },
      worldDay: 10,
      nowMs: fixedNow,
      won: true,
    });
    expect(rewardsWithStarter).toEqual(rewardsWithoutStarter);
    expect(
      withPilotActive.some((e) => e.id === SYS_EVENT_GOLDEN_HOUR_ID)
    ).toBe(true);
  });
});
