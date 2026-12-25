// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cloneDefaultEvents,
  SYS_EVENT_GOLDEN_HOUR_ID,
  SYS_EVENT_WP_WEEK_ID,
} from '../../data/events';
import { DEFAULT_WORLD_TIME_CONFIG } from '../../engine/migration';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { useGameStore } from '../../store/useGameStore';
import type { GameEvent } from '../../types/game';
import { CommandView } from '../command/CommandView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function openEventsTab(container: HTMLElement) {
  act(() => {
    container
      .querySelector<HTMLButtonElement>('[data-testid="command-section-toggle-events"]')!
      .click();
  });
}

describe('TASK EVENTS-MONTH-d — CommandView Events tab', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('CmdEventsTester', 'striker');
    useGameStore.getState().setLanguage('vi');
    useGameStore.getState().adminUpdateConfig({
      worldTime: {
        ...DEFAULT_WORLD_TIME_CONFIG,
        monthSeconds: 300,
        daysPerMonth: 30,
      },
    });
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

  it('(a) running worldMonths event (Giờ vàng 3/9) shows in "Đang chạy" with cycle line and remaining text', () => {
    const golden = cloneDefaultEvents().find(
      (e) => e.id === SYS_EVENT_GOLDEN_HOUR_ID
    )!;
    const disabledEv: GameEvent = {
      id: 'ev_disabled',
      nameVi: 'Sự kiện tắt',
      nameEn: 'Disabled',
      descriptionVi: '',
      iconId: 'EV01',
      enabled: false,
      modifiers: [{ target: 'exp', percent: 10, side: 'player' }],
      scope: 'global',
      duration: { kind: 'untilOff' },
      createdBy: 'mods',
      priority: 1,
    };
    const expiredEv: GameEvent = {
      id: 'ev_expired',
      nameVi: 'Đợt cũ đã qua',
      nameEn: 'Ended run',
      descriptionVi: '',
      iconId: 'EV03',
      enabled: true,
      modifiers: [{ target: 'credits', percent: 50, side: 'player' }],
      scope: 'global',
      duration: {
        kind: 'worldMonths',
        activeMonths: 1,
        cooldownMonths: 0,
        offsetMonths: 0,
        repeat: false,
      },
      createdBy: 'mods',
      priority: 5,
    };

    act(() => {
      const st = useGameStore.getState();
      useGameStore.setState({
        pilot: {
          ...st.pilot,
          worldClock: { ...st.pilot.worldClock, worldDay: 45, paused: false },
        },
        adminConfig: {
          ...st.adminConfig,
          events: [golden, disabledEv, expiredEv],
        },
      });
      root!.render(createElement(CommandView));
    });

    openEventsTab(container!);

    const runningGroup = container!.querySelector(
      '[data-testid="command-events-group-running"]'
    );
    expect(runningGroup?.textContent).toContain('Đang chạy (1)');
    const card = container!.querySelector(
      `[data-testid="command-event-running-${SYS_EVENT_GOLDEN_HOUR_ID}"]`
    );
    expect(card?.textContent).toContain('Giờ vàng');
    expect(card?.textContent).toContain('Chỉ khi thắng');
    expect(
      container!.querySelector(
        `[data-testid="command-event-running-rem-${SYS_EVENT_GOLDEN_HOUR_ID}"]`
      )?.textContent
    ).toContain('còn 1 tháng 15 ngày');
    expect(
      container!.querySelector(
        `[data-testid="command-event-running-cycle-${SYS_EVENT_GOLDEN_HOUR_ID}"]`
      )?.textContent
    ).toContain('bật 3 tháng · nghỉ 9 tháng');

    // Disabled event is hidden
    expect(container!.textContent).not.toContain('Sự kiện tắt');

    // Ended group is collapsed by default and opens on click
    const endedToggle = container!.querySelector<HTMLButtonElement>(
      '[data-testid="command-events-ended-toggle"]'
    )!;
    expect(endedToggle.getAttribute('aria-expanded')).toBe('false');
    expect(
      container!.querySelector('[data-testid="command-event-ended-ev_expired"]')
    ).toBeNull();
    act(() => {
      endedToggle.click();
    });
    expect(
      container!.querySelector('[data-testid="command-event-ended-ev_expired"]')
        ?.textContent
    ).toContain('Đợt cũ đã qua');
  });

  it('(b) always-on untilOff running event shows name + effects and never renders "Tới khi tắt" or "Until off"', () => {
    const wpWeek = cloneDefaultEvents().find(
      (e) => e.id === SYS_EVENT_WP_WEEK_ID
    )!;

    act(() => {
      const st = useGameStore.getState();
      useGameStore.setState({
        adminConfig: {
          ...st.adminConfig,
          events: [wpWeek],
        },
      });
      root!.render(createElement(CommandView));
    });

    openEventsTab(container!);

    const card = container!.querySelector(
      `[data-testid="command-event-running-${SYS_EVENT_WP_WEEK_ID}"]`
    );
    expect(card).not.toBeNull();
    expect(card!.textContent).toContain('Tuần WP');
    expect(card!.textContent).toContain('+100%');
    expect(
      container!.querySelector(
        `[data-testid="command-event-running-rem-${SYS_EVENT_WP_WEEK_ID}"]`
      )
    ).toBeNull();
    expect(container!.textContent).not.toContain('Tới khi tắt');
    expect(container!.textContent).not.toContain('Until off');

    act(() => {
      useGameStore.getState().setLanguage('en');
    });
    expect(container!.textContent).toContain('WP Week');
    expect(container!.textContent).not.toContain('Tới khi tắt');
    expect(container!.textContent).not.toContain('Until off');
  });

  it('(c) upcoming events are sorted soonest-first and the top "Event kế tiếp" line names the soonest one', () => {
    vi.useFakeTimers();
    const fixedNow = Date.parse('2026-12-01T10:00:00+07:00');
    vi.setSystemTime(fixedNow);

    const laterWorld: GameEvent = {
      id: 'up_world_later',
      nameVi: 'Hỗ trợ quốc gia',
      nameEn: 'National support',
      descriptionVi: '',
      iconId: 'EV07',
      enabled: true,
      modifiers: [{ target: 'credits', percent: 200, side: 'player' }],
      scope: 'global',
      duration: {
        kind: 'worldMonths',
        activeMonths: 3,
        cooldownMonths: 9,
        offsetMonths: 4,
        repeat: true,
      },
      createdBy: 'mods',
      priority: 90,
    };
    const soonestGated: GameEvent = {
      id: 'up_gated_soon',
      nameVi: 'Tăng tốc tháng 2',
      nameEn: 'Month 2 Boost',
      descriptionVi: '',
      iconId: 'EV02',
      enabled: true,
      modifiers: [{ target: 'exp', percent: 50, side: 'player' }],
      scope: 'global',
      duration: { kind: 'untilOff' },
      createdBy: 'mods',
      priority: 60,
      startAfterMonths: 2,
    };
    const midWindow: GameEvent = {
      id: 'up_window_mid',
      nameVi: 'Đợt giờ thực',
      nameEn: 'Real-time window',
      descriptionVi: '',
      iconId: 'EV05',
      enabled: true,
      modifiers: [{ target: 'wp', percent: 30, side: 'player' }],
      scope: 'global',
      duration: {
        kind: 'window',
        startAt: fixedNow + 10 * 60_000,
        endAt: fixedNow + 70 * 60_000,
      },
      createdBy: 'mods',
      priority: 50,
    };

    // worldDay = 25, dpm = 30, monthSeconds = 300 (10s/day):
    // soonestGated starts at day 60 -> 35 days = 1 tháng 5 ngày (~350s ≈ 6 phút thật)
    // midWindow starts in 10 phút (600s)
    // laterWorld starts at day 120 -> 95 days = 3 tháng 5 ngày (~950s ≈ 16 phút thật)
    act(() => {
      const st = useGameStore.getState();
      useGameStore.setState({
        pilot: {
          ...st.pilot,
          worldClock: { ...st.pilot.worldClock, worldDay: 25, paused: false },
        },
        adminConfig: {
          ...st.adminConfig,
          events: [laterWorld, midWindow, soonestGated],
        },
      });
      root!.render(createElement(CommandView));
    });

    openEventsTab(container!);

    const cards = Array.from(
      container!.querySelectorAll<HTMLElement>(
        '[data-testid^="command-event-upcoming-"]'
      )
    ).filter((el) => !el.getAttribute('data-testid')!.includes('-wait-'));

    expect(cards.map((el) => el.getAttribute('data-testid'))).toEqual([
      'command-event-upcoming-up_gated_soon',
      'command-event-upcoming-up_window_mid',
      'command-event-upcoming-up_world_later',
    ]);

    const nextLine = container!.querySelector(
      '[data-testid="command-events-next-line"]'
    )?.textContent;
    expect(nextLine).toBe(
      'Event kế tiếp: Tăng tốc tháng 2 trong 1 tháng 5 ngày (≈ 6 phút thật)'
    );
    expect(
      container!.querySelector(
        '[data-testid="command-event-upcoming-wait-up_gated_soon"]'
      )?.textContent
    ).toBe('Bắt đầu sau 1 tháng 5 ngày (≈ 6 phút thật)');
    expect(
      container!.querySelector(
        '[data-testid="command-event-upcoming-wait-up_window_mid"]'
      )?.textContent
    ).toBe('Bắt đầu sau 10 phút');
  });

  it('(d) the events tab chip appears right after overview even when all nation switches are off', () => {
    act(() => {
      const st = useGameStore.getState();
      const baseNation = sanitizeNationConfig(st.adminConfig.nation);
      useGameStore.setState({
        adminConfig: {
          ...st.adminConfig,
          nation: {
            ...baseNation,
            switches: {
              ...baseNation.switches,
              managers: false,
              subsidyInbox: false,
              policies: false,
              council: false,
              enemyLeaders: false,
              enemyManagers: false,
            },
          },
        },
      });
      root!.render(createElement(CommandView));
    });

    const sectionIds = Array.from(
      container!.querySelectorAll<HTMLElement>('[data-testid^="command-section-toggle-"]')
    ).map((b) => b.getAttribute('data-testid'));
    expect(sectionIds[0]).toBe('command-section-toggle-overview');
    expect(sectionIds[1]).toBe('command-section-toggle-events');
    expect(
      container!.querySelector('[data-testid="command-section-toggle-events"]')?.textContent
    ).toContain('Sự kiện');
  });
});
