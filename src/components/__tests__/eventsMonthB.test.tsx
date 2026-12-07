// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_WORLD_TIME_CONFIG } from '../../engine/migration';
import { useGameStore } from '../../store/useGameStore';
import type { GameEvent } from '../../types/game';
import { formatEventRemainingText } from '../../utils/eventUi';
import { EventToastWatcher } from '../EventToastWatcher';
import { TopHud } from '../TopHud';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe('TASK EVENTS-MONTH-b', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('MonthBTester', 'striker');
    useGameStore.getState().setLanguage('vi');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    vi.useRealTimers();
    act(() => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    container = null;
  });

  it('1) running text includes game part and real part (or paused clock notice)', () => {
    const ev: GameEvent = {
      id: 'wm_running',
      nameVi: 'Giờ vàng',
      nameEn: 'Golden Hour',
      descriptionVi: '',
      iconId: 'EV10',
      enabled: true,
      modifiers: [{ target: 'exp', percent: 100, side: 'player' }],
      scope: 'global',
      duration: {
        kind: 'worldMonths',
        activeMonths: 3,
        cooldownMonths: 9,
        offsetMonths: 0,
        repeat: true,
      },
      createdBy: 'sys',
      priority: 100,
      winOnly: true,
    };
    const worldTime = {
      ...DEFAULT_WORLD_TIME_CONFIG,
      monthSeconds: 300,
      daysPerMonth: 30,
    };

    expect(
      formatEventRemainingText(ev, undefined, 'vi', 0, 'Asia/Ho_Chi_Minh', {
        worldDay: 20,
        worldTime,
        paused: false,
      })
    ).toBe('còn 2 tháng 10 ngày (≈ 12 phút thật)');

    expect(
      formatEventRemainingText(ev, undefined, 'vi', 0, 'Asia/Ho_Chi_Minh', {
        worldDay: 20,
        worldTime,
        paused: true,
      })
    ).toBe('còn 2 tháng 10 ngày (đồng hồ đang dừng)');
  });

  it('2) upcoming list mixes and sorts worldMonths, real-time, and startAfterMonths events by real ms', () => {
    vi.useFakeTimers();
    const fixedNow = Date.parse('2026-11-27T10:00:00+07:00');
    vi.setSystemTime(fixedNow);

    const activeAnchor: GameEvent = {
      id: 'active_anchor',
      nameVi: 'Đang chạy',
      nameEn: 'Running',
      descriptionVi: '',
      iconId: 'EV09',
      enabled: true,
      modifiers: [{ target: 'wp', percent: 50, side: 'player' }],
      scope: 'global',
      duration: { kind: 'untilOff' },
      createdBy: 'mods',
      priority: 100,
    };
    const gatedUpcoming: GameEvent = {
      id: 'gated_soon',
      nameVi: 'Cổng tháng',
      nameEn: 'Gated',
      descriptionVi: '',
      iconId: 'EV02',
      enabled: true,
      modifiers: [{ target: 'credits', percent: 30, side: 'player' }],
      scope: 'global',
      duration: { kind: 'untilOff' },
      createdBy: 'mods',
      priority: 60,
      startAfterMonths: 2,
    };
    const realTimeUpcoming: GameEvent = {
      id: 'realtime_mid',
      nameVi: 'Cửa sổ thực',
      nameEn: 'Real window',
      descriptionVi: '',
      iconId: 'EV03',
      enabled: true,
      modifiers: [{ target: 'exp', percent: 25, side: 'player' }],
      scope: 'global',
      duration: {
        kind: 'window',
        startAt: fixedNow + 10 * 60_000,
        endAt: fixedNow + 70 * 60_000,
      },
      createdBy: 'mods',
      priority: 50,
    };
    const worldUpcoming: GameEvent = {
      id: 'world_later',
      nameVi: 'Chu kỳ xa',
      nameEn: 'World later',
      descriptionVi: '',
      iconId: 'EV07',
      enabled: true,
      modifiers: [{ target: 'exp', percent: 100, side: 'player' }],
      scope: 'global',
      duration: {
        kind: 'worldMonths',
        activeMonths: 2,
        cooldownMonths: 4,
        offsetMonths: 6,
        repeat: true,
      },
      createdBy: 'mods',
      priority: 40,
    };

    act(() => {
      const state = useGameStore.getState();
      useGameStore.setState({
        pilot: {
          ...state.pilot,
          worldClock: { ...state.pilot.worldClock, worldDay: 9, paused: false },
        },
        adminConfig: {
          ...state.adminConfig,
          worldTime: {
            ...DEFAULT_WORLD_TIME_CONFIG,
            monthSeconds: 300,
            daysPerMonth: 30,
          },
          events: [
            activeAnchor,
            worldUpcoming,
            realTimeUpcoming,
            gatedUpcoming,
          ],
        },
      });
      root!.render(createElement(TopHud));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="tophud-event-chip"]')!
        .click();
    });

    const cards = Array.from(
      container!.querySelectorAll<HTMLElement>(
        '[data-testid="event-hud-popover"] [data-testid^="event-hud-upcoming-"]'
      )
    );
    expect(cards.map((el) => el.getAttribute('data-testid'))).toEqual([
      'event-hud-upcoming-gated_soon',
      'event-hud-upcoming-realtime_mid',
      'event-hud-upcoming-world_later',
    ]);
    expect(cards[0].textContent).toContain(
      'Bắt đầu sau 1 tháng 21 ngày (≈ 9 phút thật)'
    );
    expect(cards[1].textContent).toContain('Bắt đầu sau 10 phút');
    expect(cards[2].textContent).toContain(
      'Bắt đầu sau 5 tháng 21 ngày (≈ 29 phút thật)'
    );
  });

  it('3) chip appears when worldDay enters active window, shows cycle/winOnly details, and toasts once per cycle', () => {
    const cycleEv: GameEvent = {
      id: 'cycle_support',
      nameVi: 'Hỗ trợ quốc gia',
      nameEn: 'National support',
      descriptionVi: '',
      iconId: 'EV07',
      enabled: true,
      modifiers: [{ target: 'exp', percent: 100, side: 'player' }],
      scope: 'global',
      duration: {
        kind: 'worldMonths',
        activeMonths: 3,
        cooldownMonths: 9,
        offsetMonths: 3,
        repeat: true,
      },
      createdBy: 'sys',
      priority: 95,
      winOnly: true,
    };

    act(() => {
      const state = useGameStore.getState();
      useGameStore.setState({
        pilot: {
          ...state.pilot,
          worldClock: { ...state.pilot.worldClock, worldDay: 30, paused: false },
        },
        adminConfig: {
          ...state.adminConfig,
          worldTime: {
            ...DEFAULT_WORLD_TIME_CONFIG,
            monthSeconds: 300,
            daysPerMonth: 30,
          },
          events: [cycleEv],
        },
      });
      root!.render(
        createElement('div', null, createElement(TopHud), createElement(EventToastWatcher))
      );
    });

    expect(
      container!.querySelector('[data-testid="tophud-event-chip"]')
    ).toBeNull();
    expect(container!.querySelector('[data-testid="event-toast"]')).toBeNull();

    // Enter active window immediately on worldDay change (no 30s wait)
    act(() => {
      const state = useGameStore.getState();
      useGameStore.setState({
        pilot: {
          ...state.pilot,
          worldClock: { ...state.pilot.worldClock, worldDay: 90, paused: false },
        },
      });
    });

    const chip = container!.querySelector<HTMLButtonElement>(
      '[data-testid="tophud-event-chip"]'
    );
    expect(chip).not.toBeNull();
    const startToast = container!.querySelector('[data-testid="event-toast"]');
    expect(startToast?.textContent).toContain('Sự kiện bắt đầu: Hỗ trợ quốc gia');

    act(() => {
      startToast!.querySelector<HTMLButtonElement>('button')!.click();
      chip!.click();
    });

    const activeRow = container!.querySelector(
      '[data-testid="event-hud-active-cycle_support"]'
    );
    expect(activeRow?.textContent).toContain('Chỉ khi thắng');
    expect(activeRow?.textContent).toContain('còn 3 tháng (≈ 15 phút thật)');
    expect(activeRow?.textContent).toContain('Chu kỳ: bật 3 tháng · nghỉ 9 tháng');

    // Next tick while still active does not repeat start toast
    act(() => {
      const state = useGameStore.getState();
      useGameStore.setState({
        pilot: {
          ...state.pilot,
          worldClock: { ...state.pilot.worldClock, worldDay: 95, paused: false },
        },
      });
    });
    expect(container!.querySelector('[data-testid="event-toast"]')).toBeNull();

    // Exit active window -> end toast
    act(() => {
      const state = useGameStore.getState();
      useGameStore.setState({
        pilot: {
          ...state.pilot,
          worldClock: { ...state.pilot.worldClock, worldDay: 180, paused: false },
        },
      });
    });
    expect(
      container!.querySelector('[data-testid="tophud-event-chip"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="event-toast"]')?.textContent
    ).toContain('Sự kiện kết thúc: Hỗ trợ quốc gia');
  });
});
