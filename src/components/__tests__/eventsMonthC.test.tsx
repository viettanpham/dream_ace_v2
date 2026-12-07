// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  cloneDefaultEventCaps,
  cloneDefaultEvents,
  DEFAULT_EVENT_CAP_MAX_PCT,
  DEFAULT_EVENT_CAP_MIN_PCT,
} from '../../data/events';
import { DEFAULT_WORLD_TIME_CONFIG } from '../../engine/migration';
import { translate } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { GameEvent } from '../../types/game';
import { searchAdminSections } from '../../utils/adminSearch';
import { AdminPanel } from '../AdminPanel';
import { TopHud } from '../TopHud';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setReactInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  )!.set!;
  setter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function setReactSelectValue(select: HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLSelectElement.prototype,
    'value'
  )!.set!;
  setter.call(select, value);
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

function openCampaignSection(container: HTMLElement, sectionId: string) {
  act(() => {
    container
      .querySelector<HTMLButtonElement>('[data-testid="admin-tab-campaign"]')!
      .click();
  });
  const toggle = container.querySelector<HTMLButtonElement>(
    `[data-testid="admin-section-toggle-${sectionId}"]`
  )!;
  if (toggle.getAttribute('aria-expanded') !== 'true') {
    act(() => {
      toggle.click();
    });
  }
}

describe('TASK EVENTS-MONTH-c', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('MonthCTester', 'striker');
    useGameStore.getState().setLanguage('vi');
    useGameStore.getState().adminUpdateConfig({
      events: cloneDefaultEvents(),
      eventCaps: cloneDefaultEventCaps(),
      worldTime: {
        ...DEFAULT_WORLD_TIME_CONFIG,
        monthSeconds: 300,
        daysPerMonth: 30,
      },
    });
    const st = useGameStore.getState();
    useGameStore.setState({
      adminPanelOpen: true,
      pilot: {
        ...st.pilot,
        worldClock: { ...st.pilot.worldClock, worldDay: 56, paused: false },
      },
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    container = null;
  });

  it('1) worldMonths is default, fields persist through sanitize, and live cycle + save lines render', () => {
    const legacyWeekly: GameEvent = {
      id: 'legacy_weekly_test',
      nameVi: 'Sự kiện tuần cũ',
      nameEn: 'Legacy weekly',
      descriptionVi: '',
      iconId: 'EV08',
      enabled: true,
      modifiers: [{ target: 'exp', percent: 25, side: 'player' }],
      scope: 'global',
      duration: { kind: 'weekly', days: [0], start: '20:00', lengthMin: 60 },
      createdBy: 'mods',
      priority: 10,
    };
    act(() => {
      useGameStore.getState().adminUpdateConfig({
        events: [...cloneDefaultEvents(), legacyWeekly],
      });
      root!.render(createElement(AdminPanel));
    });
    openCampaignSection(container!, 'events');

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-event-create-btn"]')!
        .click();
    });

    const durSelect = container!.querySelector<HTMLSelectElement>(
      '[data-testid="admin-event-form-duration-kind"]'
    )!;
    expect(durSelect.value).toBe('worldMonths');
    expect(Array.from(durSelect.options).map((o) => o.value)).toEqual([
      'worldMonths',
      'combats',
      'untilOff',
    ]);

    expect(
      container!.querySelector('[data-testid="admin-event-form-wm-cycle-ex"]')
        ?.textContent
    ).toBe(
      'Chu kỳ 12 tháng = 360 ngày game ≈ 60 phút thật (1 tháng = 300 giây)'
    );
    expect(
      container!.querySelector('[data-testid="admin-event-form-wm-save-ex"]')
        ?.textContent
    ).toBe('Save hiện tại: đang chạy, còn 1 tháng 4 ngày');
    expect(
      container!.querySelector('[data-testid="admin-event-hint-wm-cooldown"]')
        ?.textContent
    ).toContain('Nghỉ tính từ lúc hết đợt bật');

    act(() => {
      setReactInputValue(
        container!.querySelector<HTMLInputElement>('[data-testid="admin-event-form-wm-active"]')!,
        '1.5'
      );
      setReactInputValue(
        container!.querySelector<HTMLInputElement>('[data-testid="admin-event-form-wm-cooldown"]')!,
        '0.5'
      );
      setReactInputValue(
        container!.querySelector<HTMLInputElement>('[data-testid="admin-event-form-wm-offset"]')!,
        '4'
      );
    });
    expect(
      container!.querySelector('[data-testid="admin-event-form-wm-save-ex"]')
        ?.textContent
    ).toContain('bắt đầu sau');

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-event-form-save"]')!
        .click();
    });
    const saved = useGameStore
      .getState()
      .adminConfig.events?.find((e) => e.id === 'ev_custom_1');
    expect(saved?.duration).toEqual({
      kind: 'worldMonths',
      activeMonths: 1.5,
      cooldownMonths: 0.5,
      offsetMonths: 4,
      repeat: true,
    });

    // Editing a legacy weekly event shows weekly labelled "(giờ thật – cũ)" + switch hint
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-event-edit-legacy_weekly_test"]'
        )!
        .click();
    });
    const legacyOpts = Array.from(
      container!.querySelector<HTMLSelectElement>(
        '[data-testid="admin-event-form-duration-kind"]'
      )!.options
    );
    expect(legacyOpts.map((o) => o.value)).toContain('weekly');
    expect(legacyOpts.find((o) => o.value === 'weekly')?.textContent).toContain(
      '(giờ thật – cũ)'
    );
    expect(
      container!.querySelector('[data-testid="admin-event-legacy-duration-hint"]')
        ?.textContent
    ).toContain("Chọn 'Theo tháng game' để đổi");
  });

  it('2) startAfterMonths on combats/untilOff and winOnly persist, and Admin search finds tháng game + Trần cộng dồn', () => {
    act(() => {
      root!.render(createElement(AdminPanel));
    });
    openCampaignSection(container!, 'events');

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-event-create-btn"]')!
        .click();
    });

    const durSelect = container!.querySelector<HTMLSelectElement>(
      '[data-testid="admin-event-form-duration-kind"]'
    )!;
    act(() => {
      setReactSelectValue(durSelect, 'untilOff');
    });

    const startAfterInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-event-form-start-after"]'
    )!;
    const winOnlyCheckbox = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-event-form-win-only"]'
    )!;
    expect(
      container!.querySelector('[data-testid="admin-event-hint-win-only"]')
        ?.textContent
    ).toContain('Tắt = cộng cả khi thua');

    act(() => {
      setReactInputValue(startAfterInput, '3');
      winOnlyCheckbox.click();
    });

    expect(
      container!.querySelector('[data-testid="admin-event-form-start-after-ex"]')
        ?.textContent
    ).toBe('Bắt đầu sau 3 tháng = 90 ngày game ≈ 15 phút thật');
    expect(
      container!.querySelector('[data-testid="admin-event-form-start-after-save"]')
        ?.textContent
    ).toBe('Save hiện tại: đang chờ, còn 1 tháng 4 ngày');

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-event-form-save"]')!
        .click();
    });

    const saved = useGameStore
      .getState()
      .adminConfig.events?.find((e) => e.id === 'ev_custom_1');
    expect(saved?.duration).toEqual({ kind: 'untilOff' });
    expect(saved?.startAfterMonths).toBe(3);
    expect(saved?.winOnly).toBe(true);

    const tVi = (
      key: Parameters<typeof translate>[1],
      params?: Record<string, string | number>
    ) => translate('vi', key, params);
    expect(searchAdminSections('tháng game', tVi).map((r) => r.id)).toContain(
      'events'
    );
    expect(searchAdminSections('Trần cộng dồn', tVi).map((r) => r.id)).toContain(
      'event-caps'
    );
  });

  it('3) event-caps edit persists (min clamped at -100), live example updates, and reset restores defaults', () => {
    act(() => {
      root!.render(createElement(AdminPanel));
    });
    const capsToggle = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-section-toggle-event-caps"]'
    );
    // Navigate to campaign tab first, confirm collapsed by default, then open
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-campaign"]')!
        .click();
    });
    expect(capsToggle).toBeNull(); // rendered on campaign tab after tab click
    const toggle = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-section-toggle-event-caps"]'
    )!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    act(() => {
      toggle.click();
    });

    expect(
      container!.querySelector('[data-testid="admin-event-caps-table-wrap"]')
        ?.className
    ).toContain('overflow-x-auto');
    expect(
      container!.querySelector('[data-testid="admin-event-caps-live-example"]')
        ?.textContent
    ).toBe('Giờ vàng +100% + Hỗ trợ quốc gia +200% = Credit +300%');

    act(() => {
      setReactInputValue(
        container!.querySelector<HTMLInputElement>(
          '[data-testid="admin-event-cap-min-credits"]'
        )!,
        '-150'
      );
      setReactInputValue(
        container!.querySelector<HTMLInputElement>(
          '[data-testid="admin-event-cap-max-credits"]'
        )!,
        '250'
      );
    });

    expect(useGameStore.getState().adminConfig.eventCaps?.credits).toEqual({
      minPct: -100,
      maxPct: 250,
    });
    expect(
      container!.querySelector('[data-testid="admin-event-caps-live-example"]')
        ?.textContent
    ).toContain('Credit +250%');

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-event-caps-reset"]')!
        .click();
    });
    expect(useGameStore.getState().adminConfig.eventCaps?.credits).toEqual({
      minPct: DEFAULT_EVENT_CAP_MIN_PCT,
      maxPct: DEFAULT_EVENT_CAP_MAX_PCT,
    });
    expect(
      container!.querySelector('[data-testid="admin-event-caps-live-example"]')
        ?.textContent
    ).toBe('Giờ vàng +100% + Hỗ trợ quốc gia +200% = Credit +300%');
  });

  it('4) player-facing HUD row of always-on events contains no "Tới khi tắt" while Admin row shows "Luôn bật"', () => {
    const alwaysOnWorld: GameEvent = {
      id: 'ev_always_wm',
      nameVi: 'Thường trực',
      nameEn: 'Permanent WM',
      descriptionVi: '',
      iconId: 'EV09',
      enabled: true,
      modifiers: [{ target: 'exp', percent: 40, side: 'player' }],
      scope: 'global',
      duration: {
        kind: 'worldMonths',
        activeMonths: 1,
        cooldownMonths: 0,
        offsetMonths: 0,
        repeat: true,
      },
      createdBy: 'mods',
      priority: 90,
    };
    const untilOffEv: GameEvent = {
      ...cloneDefaultEvents().find((e) => e.id === 'sys_wp_week')!,
      duration: { kind: 'untilOff' },
      startAfterMonths: 0,
    };

    act(() => {
      useGameStore.getState().adminUpdateConfig({
        events: [alwaysOnWorld, untilOffEv],
      });
      root!.render(createElement('div', null, createElement(TopHud), createElement(AdminPanel)));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="tophud-event-chip"]')!
        .click();
    });
    const popoverText =
      container!.querySelector('[data-testid="event-hud-popover"]')?.textContent ?? '';
    expect(popoverText).toContain('Thường trực');
    expect(popoverText).toContain('Tuần WP');
    expect(popoverText).not.toContain('Tới khi tắt');
    expect(popoverText).not.toContain('Luôn bật');

    openCampaignSection(container!, 'events');
    expect(
      container!.querySelector('[data-testid="admin-event-row-meta-sys_wp_week"]')
        ?.textContent
    ).toContain('Luôn bật');
  });
});
