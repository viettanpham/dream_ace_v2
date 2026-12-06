// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cloneDefaultEvents } from '../../data/events';
import { useGameStore } from '../../store/useGameStore';
import type { GameEvent } from '../../types/game';
import { AdminPanel } from '../AdminPanel';
import { EventToastWatcher } from '../EventToastWatcher';
import { TopHud } from '../TopHud';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  )!.set!;
  setter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('TASK E1b — Events Admin CP, TopHud chip/popover & toasts', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('EventTester', 'striker');
    useGameStore.getState().setLanguage('vi');
    useGameStore.getState().adminUpdateConfig({ events: cloneDefaultEvents() });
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

  it('1) Admin list shows the 2 sys templates, sys rows have no delete button, duplicate creates an editable copy', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-campaign"]')!
        .click();
    });

    const eventsToggle = container!.querySelector<HTMLButtonElement>(
      '[data-testid="admin-section-toggle-events"]'
    )!;
    expect(eventsToggle).not.toBeNull();
    expect(eventsToggle.getAttribute('aria-expanded')).toBe('false');

    act(() => {
      eventsToggle.click();
    });

    expect(
      container!.querySelector('[data-testid="admin-event-row-sys_golden_hour"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="admin-event-row-sys_wp_week"]')
    ).not.toBeNull();

    // System templates cannot be deleted
    expect(
      container!.querySelector('[data-testid="admin-event-delete-sys_golden_hour"]')
    ).toBeNull();
    expect(
      container!.querySelector('[data-testid="admin-event-delete-sys_wp_week"]')
    ).toBeNull();

    // Duplicate sys_golden_hour -> creates editable custom copy with delete button
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-event-duplicate-sys_golden_hour"]'
        )!
        .click();
    });

    expect(
      container!.querySelector(
        '[data-testid="admin-event-row-custom_golden_hour_copy"]'
      )
    ).not.toBeNull();
    expect(
      container!.querySelector(
        '[data-testid="admin-event-delete-custom_golden_hour_copy"]'
      )
    ).not.toBeNull();

    const nameViInput = container!.querySelector<HTMLInputElement>(
      '[data-testid="admin-event-form-name-vi"]'
    )!;
    expect(nameViInput).not.toBeNull();
    expect(nameViInput.disabled).toBe(false);

    act(() => {
      setInputValue(nameViInput, 'Giờ vàng riêng');
    });
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-event-form-save"]')!
        .click();
    });

    const saved = useGameStore
      .getState()
      .adminConfig.events?.find((e) => e.id === 'custom_golden_hour_copy');
    expect(saved?.nameVi).toBe('Giờ vàng riêng');
    expect(saved?.createdBy).toBe('mods');
  });

  it('2) form validation rejects an event with no modifier', () => {
    act(() => {
      useGameStore.setState({ adminPanelOpen: true });
      root!.render(createElement(AdminPanel));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-tab-campaign"]')!
        .click();
    });
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-section-toggle-events"]'
        )!
        .click();
    });

    const initialCount = useGameStore.getState().adminConfig.events?.length ?? 0;

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-event-create-btn"]')!
        .click();
    });
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="admin-event-remove-mod-0"]'
        )!
        .click();
    });
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="admin-event-form-save"]')!
        .click();
    });

    const errBox = container!.querySelector('[data-testid="admin-event-form-error"]');
    expect(errBox).not.toBeNull();
    expect(errBox!.textContent).toContain('modifier');
    expect(useGameStore.getState().adminConfig.events?.length ?? 0).toBe(
      initialCount
    );
  });

  it('3) chip is hidden with 0 active events, shows "2 sự kiện" with 2 and popover lists names + remaining', () => {
    act(() => {
      useGameStore.getState().adminUpdateConfig({
        events: cloneDefaultEvents().map((ev) => ({ ...ev, enabled: false })),
      });
      root!.render(createElement(TopHud));
    });
    expect(container!.querySelector('[data-testid="tophud-event-chip"]')).toBeNull();

    const customCombatEvent: GameEvent = {
      id: 'ev_exp_5',
      nameVi: 'Chiến dịch EXP',
      nameEn: 'EXP Campaign',
      descriptionVi: 'Tăng EXP 5 trận',
      iconId: 'EV01',
      enabled: true,
      modifiers: [{ target: 'exp', percent: 50, side: 'player' }],
      scope: 'global',
      duration: { kind: 'combats', n: 5 },
      createdBy: 'mods',
      priority: 80,
    };

    const nextEvents = cloneDefaultEvents().map((ev) => ({
      ...ev,
      enabled: ev.id === 'sys_wp_week',
    }));
    nextEvents.push(customCombatEvent);

    act(() => {
      useGameStore.getState().adminUpdateConfig({ events: nextEvents });
    });

    const chip = container!.querySelector<HTMLButtonElement>(
      '[data-testid="tophud-event-chip"]'
    );
    expect(chip).not.toBeNull();
    expect(chip!.textContent).toContain('2 sự kiện');

    act(() => {
      chip!.click();
    });

    const popover = container!.querySelector('[data-testid="event-hud-popover"]');
    expect(popover).not.toBeNull();
    expect(popover!.textContent).toContain('Tuần WP');
    expect(popover!.textContent).not.toContain('Tới khi tắt');
    expect(popover!.textContent).toContain('Chiến dịch EXP');
    expect(popover!.textContent).toContain('còn 5 trận');
  });

  it('4) toast is queued while a battle is active and shown after it ends (no toast on initial load)', () => {
    // Enable sys_wp_week BEFORE initial mount -> must NOT toast on first load
    const initialEvents = cloneDefaultEvents().map((ev) =>
      ev.id === 'sys_wp_week' ? { ...ev, enabled: true } : ev
    );
    act(() => {
      useGameStore.getState().adminUpdateConfig({ events: initialEvents });
      root!.render(createElement(EventToastWatcher));
    });
    expect(container!.querySelector('[data-testid="event-toast"]')).toBeNull();

    // Start battle -> battle is active
    act(() => {
      useGameStore.getState().startBattle();
    });
    expect(useGameStore.getState().screen).toBe('BATTLE');
    expect(useGameStore.getState().battle?.summary).toBeNull();

    // Activate a new event mid-battle -> queued, NOT rendered yet
    const newEvent: GameEvent = {
      id: 'ev_firestorm',
      nameVi: 'Bão lửa',
      nameEn: 'Firestorm',
      descriptionVi: '',
      iconId: 'EV03',
      enabled: true,
      modifiers: [{ target: 'damage', percent: 25, side: 'player' }],
      scope: 'global',
      duration: { kind: 'untilOff' },
      createdBy: 'mods',
      priority: 60,
    };
    act(() => {
      useGameStore
        .getState()
        .adminUpdateConfig({ events: [...initialEvents, newEvent] });
    });
    expect(container!.querySelector('[data-testid="event-toast"]')).toBeNull();

    // Battle ends -> queued toast becomes visible
    act(() => {
      useGameStore.getState().returnToHangar();
    });
    const toast = container!.querySelector('[data-testid="event-toast"]');
    expect(toast).not.toBeNull();
    expect(toast!.textContent).toContain('Sự kiện bắt đầu: Bão lửa');
  });

  it('5) upcoming weekly event shows "Bắt đầu sau ..."', () => {
    vi.useFakeTimers();
    // Saturday 2026-11-28 18:40 Asia/Ho_Chi_Minh (= 11:40Z) -> 1h 20m before 20:00
    vi.setSystemTime(new Date('2026-11-28T11:40:00.000Z'));

    const events = cloneDefaultEvents().map((ev) => ({
      ...ev,
      enabled: ev.id === 'sys_wp_week' || ev.id === 'sys_golden_hour',
    }));

    act(() => {
      useGameStore.getState().adminUpdateConfig({ events });
      root!.render(createElement(TopHud));
    });

    const chip = container!.querySelector<HTMLButtonElement>(
      '[data-testid="tophud-event-chip"]'
    );
    expect(chip).not.toBeNull();

    act(() => {
      chip!.click();
    });

    const upcomingCard = container!.querySelector(
      '[data-testid="event-hud-upcoming-sys_golden_hour"]'
    );
    expect(upcomingCard).not.toBeNull();
    expect(upcomingCard!.textContent).toContain('Giờ vàng');
    expect(upcomingCard!.textContent).toContain('Bắt đầu sau 1 giờ 20 phút');
  });
});
