// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createFreshCampaignState,
  sanitizeWorldTimeConfig,
} from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import {
  formatClockDateTime,
  formatNextMonth,
  formatWorldDuration,
  getWorldClockView,
} from '../../utils/worldClockView';
import { MapView } from '../MapView';
import { TopHud } from '../TopHud';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const T0 = 1_700_000_000_000;
let container: HTMLDivElement | null = null;
let root: Root | null = null;

describe('WORLD-CLOCK-UI-2 — Calendar world clock', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useGameStore.setState({
      ...createFreshCampaignState('CalendarPilot', 'striker'),
      language: 'vi',
      screen: 'HANGAR',
      battle: null,
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
    }
    container = null;
  });

  it('1) computes calendar fields for fixed worldDay/month/daysPerMonth', () => {
    const view = getWorldClockView(
      {
        campaignMonth: 65,
        worldClock: {
          worldDay: 11 + 10 / 24,
          lastTickAt: T0,
          speedMode: 'custom',
          secondsPerDay: 10,
          paused: false,
          nextMonthAtDay: 30,
          lastSimDay: null,
        },
      },
      {
        monthSeconds: 300,
        daysPerMonth: 30,
        maxCatchUpDays: 90,
        maxMonthsPerTick: 3,
        pauseInBattle: false,
        tickSeconds: 5,
        startYear: 2150,
        calendarV2: true,
      },
      T0,
      'vi'
    );

    expect(view.dayOfMonth).toBe(12);
    expect(view.hour).toBe(10);
    expect(view.minute).toBe(0);
    expect(view.weekdayIndex).toBe(4);
    expect(view.year).toBe(2155);
    expect(view.monthOfYear).toBe(5);
  });

  it('2) formats formatClockDateTime (vi) and formatWorldDuration', () => {
    expect(
      formatClockDateTime(
        {
          hour: 10,
          minute: 0,
          weekdayIndex: 2,
          dayOfMonth: 12,
          monthOfYear: 5,
          year: 2151,
        },
        'vi'
      )
    ).toBe('10:00 Sáng, Thứ Tư 12/05/2151');

    expect(formatWorldDuration(12 + 5 / 24, 'vi')).toBe('12 ngày 5 giờ');
    expect(formatWorldDuration(5 / 24, 'vi')).toBe('5 giờ');
    expect(formatWorldDuration(-3, 'vi')).toBe('0 giờ');
  });

  it('3) formats formatNextMonth with world duration + real ETA', () => {
    expect(
      formatNextMonth(
        {
          paused: false,
          worldDaysToNextMonth: 12 + 5 / 24,
          secondsToNextMonth: 120,
        },
        'vi'
      )
    ).toBe('Tháng sau còn 12 ngày 5 giờ (~2 phút)');

    expect(
      formatNextMonth(
        {
          paused: true,
          worldDaysToNextMonth: null,
          secondsToNextMonth: null,
        },
        'vi'
      )
    ).toBe('⏸ Đồng hồ đang dừng');
  });

  it('4) migrates old worldTime once to daysPerMonth 30 + maxCatchUpDays 90 and preserves typed values afterwards', () => {
    const migrated = sanitizeWorldTimeConfig({
      monthSeconds: 300,
      daysPerMonth: 2,
      maxCatchUpDays: 30,
      maxMonthsPerTick: 3,
      pauseInBattle: false,
      tickSeconds: 5,
    });
    expect(migrated.daysPerMonth).toBe(30);
    expect(migrated.maxCatchUpDays).toBe(90);
    expect(migrated.calendarV2).toBe(true);
    expect(migrated.startYear).toBe(2150);

    const updated = sanitizeWorldTimeConfig({
      ...migrated,
      daysPerMonth: 15,
      maxCatchUpDays: 30,
      startYear: 2200,
    });
    expect(updated.daysPerMonth).toBe(15);
    expect(updated.maxCatchUpDays).toBe(30);
    expect(updated.startYear).toBe(2200);
  });

  it('5) TopHud chip renders 2-line calendar + countdown on desktop and 1 compact line on phone', () => {
    vi.spyOn(Date, 'now').mockReturnValue(T0);

    useGameStore.setState((s) => ({
      screen: 'HANGAR',
      pilot: {
        ...s.pilot,
        campaignMonth: 5,
        worldClock: {
          worldDay: 11 + 10 / 24,
          lastTickAt: T0,
          speedMode: 'custom',
          secondsPerDay: 10,
          paused: false,
          nextMonthAtDay: 30,
          lastSimDay: null,
        },
      },
    }));

    act(() => {
      root!.render(createElement(TopHud));
    });

    const chip = container!.querySelector(
      '[data-testid="tophud-world-clock"]'
    ) as HTMLElement;
    expect(chip).not.toBeNull();

    const phoneSpan = chip.querySelector('.sm\\:hidden') as HTMLElement;
    expect(phoneSpan.textContent).toBe('N12 T5 · 10:00 · còn 18n 14g');

    const desktopLine = chip.querySelector('.hidden.sm\\:inline') as HTMLElement;
    expect(desktopLine).not.toBeNull();
    expect(desktopLine.textContent).toBe('10:00 Sáng, Thứ Sáu 12/05/2150');
    expect(chip.textContent).not.toContain('Tháng sau còn');
    expect(chip.title).toContain('Tháng sau còn 18 ngày 14 giờ (~3 phút)');
  });

  it('6) formats vi/en clock strings without Ngày/Tháng/Năm or dots and MapView renders no world clock', () => {
    expect(
      formatClockDateTime(
        {
          hour: 13,
          minute: 5,
          weekdayIndex: 1,
          dayOfMonth: 1,
          monthOfYear: 1,
          year: 1000,
        },
        'vi'
      )
    ).toBe('13:05 Chiều, Thứ Ba 01/01/1000');

    expect(
      formatClockDateTime(
        {
          hour: 12,
          minute: 30,
          weekdayIndex: 1,
          dayOfMonth: 1,
          monthOfYear: 1,
          year: 1000,
        },
        'en'
      )
    ).toBe('12:30 PM, Tuesday 01/01/1000');

    act(() => {
      root!.render(createElement(MapView));
    });
    expect(
      container!.querySelector('[data-testid="map-month-badge-phone"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="map-month-badge-desktop"]')
    ).toBeNull();
  });
});
