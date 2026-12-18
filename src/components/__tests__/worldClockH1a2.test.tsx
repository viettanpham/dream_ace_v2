// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { advanceCampaignMonth } from '../../engine/mapWorld';
import { createFreshCampaignState } from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import {
  formatClockLong,
  formatClockShort,
  formatEta,
  getWorldClockView,
} from '../../utils/worldClockView';
import { WorldClockAdminBlock } from '../admin/WorldClockAdminBlock';
import { MapView } from '../MapView';
import { TopHud } from '../TopHud';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const T0 = 1_700_000_000_000;
let container: HTMLDivElement | null = null;
let root: Root | null = null;

function setInputValue(input: HTMLInputElement, value: string) {
  const desc = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  );
  desc?.set?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('H1a-2 — World clock UI & month report', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useGameStore.setState({
      ...createFreshCampaignState('ClockUiPilot', 'striker'),
      language: 'vi',
      screen: 'HANGAR',
      battle: null,
      lastMonthTicks: null,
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

  it('1) getWorldClockView + formatters with a fixed clock', () => {
    const pilot = {
      campaignMonth: 5,
      worldClock: {
        worldDay: 12,
        lastTickAt: T0,
        speedMode: 'custom' as const,
        secondsPerDay: 150,
        paused: false,
        nextMonthAtDay: 13.6,
        lastSimDay: null,
      },
    };
    const worldTime = {
      monthSeconds: 300,
      daysPerMonth: 2,
      maxCatchUpDays: 30,
      maxMonthsPerTick: 3,
      pauseInBattle: false,
      tickSeconds: 5,
      calendarV2: true,
    };

    const view = getWorldClockView(pilot, worldTime, T0, 'vi');
    expect(view.month).toBe(5);
    expect(view.day).toBe(12);
    expect(view.secondsToNextMonth).toBeCloseTo(240, 4);
    expect(view.paused).toBe(false);
    expect(view.presetName).toBe('Bình thường');

    expect(formatClockLong(5, 12, 'vi')).toBe('Tháng 5 · Ngày 12');
    expect(formatClockShort(5, 12, 'vi')).toBe('T5 · N12');
    expect(formatEta(240, 'vi')).toBe('~4 phút');
    expect(formatEta(240, 'vi', true)).toBe('~4 ph');
    expect(formatEta(45, 'vi')).toBe('~45 giây');
    expect(formatEta(7200, 'vi')).toBe('~2 giờ');

    const pausedView = getWorldClockView(
      { ...pilot, worldClock: { ...pilot.worldClock, paused: true } },
      { ...worldTime, monthSeconds: 200 },
      T0,
      'vi'
    );
    expect(pausedView.secondsToNextMonth).toBeNull();
    expect(pausedView.presetName).toBe('Tùy chỉnh');
  });

  it('2) chip shows long on desktop and short text on phone and is absent in the battle header', () => {
    vi.spyOn(Date, 'now').mockReturnValue(T0);
    useGameStore.setState((s) => ({
      screen: 'HANGAR',
      pilot: {
        ...s.pilot,
        campaignMonth: 5,
        worldClock: {
          worldDay: 12,
          lastTickAt: T0,
          speedMode: 'custom',
          secondsPerDay: 150,
          paused: false,
          nextMonthAtDay: 13.6,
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
    expect(chip.querySelector('.sm\\:hidden')?.textContent).toContain(
      'N29 T5 · 00:00 · còn 1n 14g'
    );
    expect(chip.querySelector('.hidden.sm\\:inline')?.textContent).toContain(
      '29/05/2150'
    );
    expect(chip.title).toContain('Tháng sau còn 1 ngày 14 giờ');

    // Absent in standard BATTLE screen AND phone battle header
    act(() => {
      useGameStore.setState({ screen: 'BATTLE' });
    });
    expect(container!.querySelector('[data-testid="tophud-world-clock"]')).toBeNull();
  });

  it('3) setWorldPaused keeps worldDay continuous', () => {
    useGameStore.setState((s) => ({
      pilot: {
        ...s.pilot,
        worldClock: {
          worldDay: 10,
          lastTickAt: T0,
          speedMode: 'custom',
          secondsPerDay: 150,
          paused: false,
          nextMonthAtDay: 12,
          lastSimDay: null,
        },
      },
    }));

    // 75s elapsed at default 10s/day (300s / 30 days) -> settles +7.5 worldDay before pausing
    useGameStore.getState().setWorldPaused(true, T0 + 75_000);
    const pausedClock = useGameStore.getState().pilot.worldClock;
    expect(pausedClock.paused).toBe(true);
    expect(pausedClock.worldDay).toBeCloseTo(17.5, 6);
    expect(pausedClock.lastTickAt).toBe(T0 + 75_000);

    // Another 300s while paused -> unpausing advances lastTickAt without leaking paused days
    useGameStore.getState().setWorldPaused(false, T0 + 375_000);
    const resumedClock = useGameStore.getState().pilot.worldClock;
    expect(resumedClock.paused).toBe(false);
    expect(resumedClock.worldDay).toBeCloseTo(17.5, 6);
    expect(resumedClock.lastTickAt).toBe(T0 + 375_000);
  });

  it('4) month report opens once with the "Đã qua 3 tháng" line and not during a battle', () => {
    const pilot = useGameStore.getState().pilot;
    const summary = advanceCampaignMonth(pilot, 10);

    // Active battle -> MapView must not open report or clear lastMonthTicks
    useGameStore.setState({
      screen: 'BATTLE',
      battle: {
        sectorId: 'aegis_relay',
        sectorName: 'Aegis Relay',
        round: 1,
        turnCounter: 1,
        units: [],
        turnQueue: [],
        actedUnitIds: [],
        activeUnitId: null,
        selectedTargetId: null,
        log: [],
        summary: null,
        autoBattle: false,
      } as unknown as ReturnType<typeof useGameStore.getState>['battle'],
      lastMonthTicks: { lastSummary: summary, count: 3 },
    });

    act(() => {
      root!.render(createElement(MapView));
    });
    expect(
      container!.querySelector('[data-testid="map-month-report-modal"]')
    ).toBeNull();
    expect(useGameStore.getState().lastMonthTicks?.count).toBe(3);

    // Exit battle -> opens once with "Đã qua 3 tháng" and clears lastMonthTicks
    act(() => {
      useGameStore.setState({ screen: 'HANGAR', battle: null });
    });

    const modal = container!.querySelector(
      '[data-testid="map-month-report-modal"]'
    ) as HTMLElement;
    expect(modal).not.toBeNull();
    expect(
      modal.querySelector('[data-testid="map-month-report-count"]')?.textContent
    ).toBe('Đã qua 3 tháng');
    expect(useGameStore.getState().lastMonthTicks).toBeNull();

    // Closing does not reopen it
    const closeBtn = modal.querySelector(
      '[data-testid="map-month-report-close"]'
    ) as HTMLButtonElement;
    act(() => {
      closeBtn.click();
    });
    expect(
      container!.querySelector('[data-testid="map-month-report-modal"]')
    ).toBeNull();
  });

  it('5) preset button fills the input without changing the config until Xác nhận', () => {
    act(() => {
      root!.render(createElement(WorldClockAdminBlock));
    });

    const input = container!.querySelector(
      '[data-testid="admin-world-clock-month-seconds"]'
    ) as HTMLInputElement;
    expect(input.value).toBe('300');
    expect(useGameStore.getState().adminConfig.worldTime?.monthSeconds).toBe(300);

    // Click preset "15 giây" -> fills input only
    const btn15 = container!.querySelector(
      '[data-testid="admin-world-clock-preset-val-15"]'
    ) as HTMLButtonElement;
    act(() => {
      btn15.click();
    });
    expect(input.value).toBe('15');
    expect(useGameStore.getState().adminConfig.worldTime?.monthSeconds).toBe(300);

    // Click [Xác nhận thay đổi] -> opens confirmation dialog
    const applyBtn = container!.querySelector(
      '[data-testid="admin-world-clock-apply-btn"]'
    ) as HTMLButtonElement;
    act(() => {
      applyBtn.click();
    });
    const dialog = container!.querySelector(
      '[data-testid="admin-world-clock-confirm-dialog"]'
    ) as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain(
      'Bạn có muốn đổi sang Siêu nhanh (1 tháng = 15 giây)?'
    );
    expect(useGameStore.getState().adminConfig.worldTime?.monthSeconds).toBe(300);

    // Confirm -> applies 15
    const okBtn = dialog.querySelector(
      '[data-testid="admin-world-clock-confirm-ok"]'
    ) as HTMLButtonElement;
    act(() => {
      okBtn.click();
    });
    expect(useGameStore.getState().adminConfig.worldTime?.monthSeconds).toBe(15);
    expect(
      container!.querySelector('[data-testid="admin-world-clock-confirm-dialog"]')
    ).toBeNull();
  });
});
