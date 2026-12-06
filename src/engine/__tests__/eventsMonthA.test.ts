import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EVENT_CAP_MAX_PCT,
  DEFAULT_EVENT_CAP_MIN_PCT,
  EVENT_MODIFIER_TARGETS,
  SYS_EVENT_ENEMY_REINFORCE_ID,
  SYS_EVENT_GOLDEN_HOUR_ID,
  SYS_EVENT_NATIONAL_SUPPORT_ID,
  SYS_EVENT_TEMPLATES,
  SYS_EVENT_WP_WEEK_ID,
  cloneDefaultEvents,
} from '../../data/events';
import type { GameEvent } from '../../types/game';
import {
  applyEventModifiersToBattleRewards,
  getEventStartGate,
  getWorldMonthsPhase,
  isEventActive,
} from '../events';
import {
  applyEventsMonthV1Migration,
  createDefaultAdminConfig,
  createDefaultWorldClock,
  DEFAULT_WORLD_TIME_CONFIG,
} from '../migration';

describe('EVENTS-MONTH-a', () => {
  it('1) getWorldMonthsPhase handles 3/9 cycle, offsetMonths 3, and repeat false', () => {
    const cycle39 = {
      kind: 'worldMonths' as const,
      activeMonths: 3,
      cooldownMonths: 9,
      offsetMonths: 0,
      repeat: true,
    };
    expect(getWorldMonthsPhase(cycle39, 0, 30)).toEqual({
      active: true,
      daysLeft: 90,
      daysUntilStart: null,
      cycleIndex: 0,
    });
    expect(getWorldMonthsPhase(cycle39, 89, 30)).toEqual({
      active: true,
      daysLeft: 1,
      daysUntilStart: null,
      cycleIndex: 0,
    });
    expect(getWorldMonthsPhase(cycle39, 90, 30)).toEqual({
      active: false,
      daysLeft: null,
      daysUntilStart: 270,
      cycleIndex: 0,
    });
    expect(getWorldMonthsPhase(cycle39, 360, 30)).toEqual({
      active: true,
      daysLeft: 90,
      daysUntilStart: null,
      cycleIndex: 1,
    });

    const withOffset = { ...cycle39, offsetMonths: 3 };
    expect(getWorldMonthsPhase(withOffset, 89, 30)).toEqual({
      active: false,
      daysLeft: null,
      daysUntilStart: 1,
      cycleIndex: 0,
    });
    expect(getWorldMonthsPhase(withOffset, 90, 30).active).toBe(true);

    const noRepeat = { ...cycle39, repeat: false };
    expect(getWorldMonthsPhase(noRepeat, 89, 30)).toEqual({
      active: true,
      daysLeft: 1,
      daysUntilStart: null,
      cycleIndex: 0,
    });
    expect(getWorldMonthsPhase(noRepeat, 90, 30)).toEqual({
      active: false,
      daysLeft: null,
      daysUntilStart: null,
      cycleIndex: 0,
    });
    expect(getWorldMonthsPhase(noRepeat, 360, 30)).toEqual({
      active: false,
      daysLeft: null,
      daysUntilStart: null,
      cycleIndex: 0,
    });
  });

  it('2) isEventActive reads pilot.worldClock for worldMonths events', () => {
    const golden = SYS_EVENT_TEMPLATES.find(
      (ev) => ev.id === SYS_EVENT_GOLDEN_HOUR_ID
    )!;
    const adminConfig = createDefaultAdminConfig();
    adminConfig.worldTime = { ...DEFAULT_WORLD_TIME_CONFIG, daysPerMonth: 30 };

    expect(
      isEventActive(golden, {
        pilot: {
          eventState: {},
          worldClock: { ...createDefaultWorldClock(), worldDay: 15 },
        },
        adminConfig,
      })
    ).toBe(true);

    expect(
      isEventActive(golden, {
        pilot: {
          eventState: {},
          worldClock: { ...createDefaultWorldClock(), worldDay: 95 },
        },
        adminConfig,
      })
    ).toBe(false);
  });

  it('3) winOnly gives +100% EXP on win and nothing on loss', () => {
    const ev: GameEvent = {
      id: 'win_only_exp',
      nameVi: 'Thắng mới có',
      nameEn: 'Win only',
      descriptionVi: '',
      iconId: 'EV10',
      enabled: true,
      modifiers: [{ target: 'exp', percent: 100, side: 'player' }],
      scope: 'global',
      duration: { kind: 'untilOff' },
      createdBy: 'mods',
      priority: 10,
      winOnly: true,
    };
    const base = {
      expGained: 100,
      creditsGained: 50,
      warPointsGained: 20,
      fullVictoryExp: 100,
    };

    const onWin = applyEventModifiersToBattleRewards(base, {
      events: [ev],
      won: true,
    });
    expect(onWin.expGained).toBe(200);
    expect(onWin.totals.exp).toBe(100);

    const onLoss = applyEventModifiersToBattleRewards(base, {
      events: [ev],
      won: false,
    });
    expect(onLoss.expGained).toBe(100);
    expect(onLoss.totals.exp).toBe(0);
    expect(onLoss.lines).toEqual([]);
  });

  it('4) eventsMonthV1 upgrade converts golden hour + appends national support once and sets caps -100/999999999', () => {
    const customEvent: GameEvent = {
      id: 'custom_mod_ev',
      nameVi: 'Custom',
      nameEn: 'Custom',
      descriptionVi: '',
      iconId: 'EV01',
      enabled: true,
      modifiers: [{ target: 'credits', percent: 25, side: 'player' }],
      scope: 'global',
      duration: { kind: 'untilOff' },
      createdBy: 'mods',
      priority: 5,
    };
    const oldAdmin = {
      ...createDefaultAdminConfig(),
      eventsMonthV1: undefined,
      events: [
        {
          id: SYS_EVENT_GOLDEN_HOUR_ID,
          nameVi: 'Giờ vàng cũ',
          nameEn: 'Old Golden Hour',
          descriptionVi: 'old',
          iconId: 'EV10',
          enabled: false,
          modifiers: [{ target: 'exp', percent: 50, side: 'player' }],
          scope: 'global',
          duration: {
            kind: 'weekly',
            days: [0, 6],
            start: '20:00',
            lengthMin: 120,
          },
          createdBy: 'sys',
          priority: 100,
        } satisfies GameEvent,
        ...cloneDefaultEvents().filter(
          (ev) =>
            ev.id === SYS_EVENT_WP_WEEK_ID ||
            ev.id === SYS_EVENT_ENEMY_REINFORCE_ID
        ),
        customEvent,
      ],
      eventCaps: {
        exp: { maxPct: 200, minPct: -90 },
      },
    };

    const upgraded = applyEventsMonthV1Migration(oldAdmin);
    expect(upgraded.eventsMonthV1).toBe(true);
    const golden = upgraded.events!.find(
      (ev) => ev.id === SYS_EVENT_GOLDEN_HOUR_ID
    );
    const national = upgraded.events!.find(
      (ev) => ev.id === SYS_EVENT_NATIONAL_SUPPORT_ID
    );
    expect(golden?.duration.kind).toBe('worldMonths');
    expect(golden?.enabled).toBe(false);
    expect(golden?.winOnly).toBe(true);
    expect(national?.enabled).toBe(true);
    expect(national?.duration).toEqual({
      kind: 'worldMonths',
      activeMonths: 9,
      cooldownMonths: 18,
      offsetMonths: 3,
      repeat: true,
    });
    expect(
      upgraded.events!.some((ev) => ev.id === customEvent.id)
    ).toBe(true);
    expect(DEFAULT_EVENT_CAP_MIN_PCT).toBe(-100);
    expect(DEFAULT_EVENT_CAP_MAX_PCT).toBe(999_999_999);
    for (const target of EVENT_MODIFIER_TARGETS) {
      expect(upgraded.eventCaps?.[target]).toEqual({
        minPct: -100,
        maxPct: 999_999_999,
      });
    }

    const secondRun = applyEventsMonthV1Migration(upgraded);
    expect(secondRun).toBe(upgraded);
  });

  it('5) startAfterMonths 2 on an untilOff event is inactive before day 60 and active after', () => {
    const gated: GameEvent = {
      id: 'gated_until_off',
      nameVi: 'Gated',
      nameEn: 'Gated',
      descriptionVi: '',
      iconId: 'EV02',
      enabled: true,
      modifiers: [{ target: 'wp', percent: 50, side: 'player' }],
      scope: 'global',
      duration: { kind: 'untilOff' },
      createdBy: 'mods',
      priority: 10,
      startAfterMonths: 2,
    };
    const adminConfig = createDefaultAdminConfig();
    adminConfig.worldTime = { ...DEFAULT_WORLD_TIME_CONFIG, daysPerMonth: 30 };

    expect(getEventStartGate(gated, 59, 30)).toEqual({
      waiting: true,
      daysUntilStart: 1,
    });
    expect(getEventStartGate(gated, 60, 30)).toEqual({
      waiting: false,
      daysUntilStart: 0,
    });
    expect(
      isEventActive(gated, {
        pilot: {
          eventState: {},
          worldClock: { ...createDefaultWorldClock(), worldDay: 59 },
        },
        adminConfig,
      })
    ).toBe(false);
    expect(
      isEventActive(gated, {
        pilot: {
          eventState: {},
          worldClock: { ...createDefaultWorldClock(), worldDay: 60 },
        },
        adminConfig,
      })
    ).toBe(true);
  });
});
