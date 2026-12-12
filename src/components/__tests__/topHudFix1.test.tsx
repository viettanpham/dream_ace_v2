// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  GameEvent,
  PilotAccount,
  ScreenState,
} from '../../types/game';
import { formatClockCompact, getWorldClockView } from '../../utils/worldClockView';
import { sanitizeWorldTimeConfig } from '../../engine/migration';
import { TopHud } from '../TopHud';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;
let baseScreenSnapshot: ScreenState = 'HANGAR';

function clonePilot(pilot: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(pilot)) as PilotAccount;
}

function setViewport(width: number, height: number): void {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    writable: true,
    value: height,
  });
  window.dispatchEvent(new Event('resize'));
}

function makeActiveEvent(id = 'ev_act_1'): GameEvent {
  return {
    id,
    nameVi: 'Giờ EXP',
    nameEn: 'EXP Hour',
    descriptionVi: 'Tăng EXP',
    iconId: 'EV01',
    enabled: true,
    modifiers: [{ target: 'exp', percent: 50, side: 'player' }],
    scope: 'global',
    duration: { kind: 'combats', n: 5 },
    createdBy: 'mods',
    priority: 80,
  };
}

function makeUpcomingEvent(id = 'ev_up_1'): GameEvent {
  const now = Date.now();
  return {
    id,
    nameVi: 'Tuần Credit',
    nameEn: 'Credit Week',
    descriptionVi: 'Tăng Credit',
    iconId: 'EV02',
    enabled: true,
    modifiers: [{ target: 'credits', percent: 40, side: 'player' }],
    scope: 'global',
    duration: {
      kind: 'window',
      startAt: now + 3_600_000,
      endAt: now + 7_200_000,
    },
    createdBy: 'mods',
    priority: 70,
  };
}

function makeTestAdmin(events: GameEvent[]): AdminConfig {
  const admin = JSON.parse(JSON.stringify(baseAdminSnapshot!)) as AdminConfig;
  admin.events = events;
  if (admin.starterSupport) {
    admin.starterSupport = { ...admin.starterSupport, enabled: false };
  }
  return admin;
}

describe('TASK TOPHUD-FIX-1 — battle clock & collapsible event sections', () => {
  beforeEach(() => {
    const cur = useGameStore.getState();
    basePilotSnapshot = clonePilot(cur.pilot);
    baseAdminSnapshot = JSON.parse(JSON.stringify(cur.adminConfig)) as AdminConfig;
    baseScreenSnapshot = cur.screen;
    setViewport(1280, 800);
    useGameStore.setState({
      language: 'vi',
      screen: 'HANGAR',
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root!.unmount();
      });
      root = null;
    }
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
      container = null;
    }
    setViewport(1280, 800);
    if (basePilotSnapshot && baseAdminSnapshot) {
      useGameStore.setState({
        pilot: basePilotSnapshot,
        adminConfig: baseAdminSnapshot,
        screen: baseScreenSnapshot,
      });
    }
  });

  it('(a) desktop battle shows tophud-world-clock before the events chip', () => {
    setViewport(1280, 800);
    const admin = makeTestAdmin([makeActiveEvent()]);

    act(() => {
      useGameStore.setState({
        screen: 'BATTLE',
        adminConfig: admin,
      });
      root!.render(createElement(TopHud));
    });

    const header = container!.querySelector('[data-testid="tophud-standard"]');
    expect(header).not.toBeNull();
    const clock = header!.querySelector('[data-testid="tophud-world-clock"]');
    const eventChip = header!.querySelector('[data-testid="tophud-event-chip"]');
    expect(clock).not.toBeNull();
    expect(eventChip).not.toBeNull();
    expect(
      clock!.compareDocumentPosition(eventChip!) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).not.toBe(0);
  });

  it('(b) phone battle bar shows the compact clock text before the events chip', () => {
    setViewport(360, 740);
    const admin = makeTestAdmin([makeActiveEvent()]);
    const pilot = clonePilot(useGameStore.getState().pilot);
    const expectedCompact = formatClockCompact(
      getWorldClockView(
        pilot,
        sanitizeWorldTimeConfig(admin.worldTime),
        Date.now(),
        'vi'
      ),
      'vi'
    );

    act(() => {
      useGameStore.setState({
        screen: 'BATTLE',
        pilot,
        adminConfig: admin,
      });
      root!.render(createElement(TopHud));
    });

    const phoneHeader = container!.querySelector(
      '[data-testid="tophud-phone-battle"]'
    );
    expect(phoneHeader).not.toBeNull();
    const clock = phoneHeader!.querySelector(
      '[data-testid="tophud-world-clock"]'
    );
    const eventChip = phoneHeader!.querySelector(
      '[data-testid="tophud-event-chip"]'
    );
    expect(clock).not.toBeNull();
    expect(clock!.textContent).toContain(expectedCompact);
    expect(eventChip).not.toBeNull();
    expect(
      clock!.compareDocumentPosition(eventChip!) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).not.toBe(0);
  });

  it('(c) panel opens with active expanded and upcoming collapsed, counts in the headers', () => {
    setViewport(1280, 800);
    const admin = makeTestAdmin([
      makeActiveEvent('ev_act_1'),
      makeUpcomingEvent('ev_up_1'),
    ]);

    act(() => {
      useGameStore.setState({
        screen: 'HANGAR',
        adminConfig: admin,
      });
      root!.render(createElement(TopHud));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="tophud-event-chip"]')!
        .click();
    });

    const popover = container!.querySelector('[data-testid="event-hud-popover"]');
    expect(popover).not.toBeNull();

    const activeToggle = popover!.querySelector<HTMLButtonElement>(
      '[data-testid="event-section-active-toggle"]'
    )!;
    const upcomingToggle = popover!.querySelector<HTMLButtonElement>(
      '[data-testid="event-section-upcoming-toggle"]'
    )!;

    expect(activeToggle.textContent).toContain('Đang diễn ra (1)');
    expect(activeToggle.getAttribute('aria-expanded')).toBe('true');
    expect(
      popover!.querySelector('[data-testid="event-hud-active-ev_act_1"]')
    ).not.toBeNull();

    expect(upcomingToggle.textContent).toContain('Sắp diễn ra (1)');
    expect(upcomingToggle.getAttribute('aria-expanded')).toBe('false');
    expect(
      popover!.querySelector('[data-testid="event-hud-upcoming-ev_up_1"]')
    ).toBeNull();
  });

  it('(d) clicking the upcoming header shows the upcoming rows', () => {
    setViewport(1280, 800);
    const admin = makeTestAdmin([
      makeActiveEvent('ev_act_1'),
      makeUpcomingEvent('ev_up_1'),
    ]);

    act(() => {
      useGameStore.setState({
        screen: 'HANGAR',
        adminConfig: admin,
      });
      root!.render(createElement(TopHud));
    });

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="tophud-event-chip"]')!
        .click();
    });

    const upcomingToggle = container!.querySelector<HTMLButtonElement>(
      '[data-testid="event-section-upcoming-toggle"]'
    )!;
    act(() => {
      upcomingToggle.click();
    });

    expect(upcomingToggle.getAttribute('aria-expanded')).toBe('true');
    expect(
      container!.querySelector('[data-testid="event-hud-upcoming-ev_up_1"]')
    ).not.toBeNull();
  });

  it('(e) reopening the panel resets the sections (desktop popover and phone sheet)', () => {
    setViewport(1280, 800);
    const admin = makeTestAdmin([
      makeActiveEvent('ev_act_1'),
      makeUpcomingEvent('ev_up_1'),
    ]);

    act(() => {
      useGameStore.setState({
        screen: 'HANGAR',
        adminConfig: admin,
      });
      root!.render(createElement(TopHud));
    });

    // Open desktop popover, collapse active & expand upcoming
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="tophud-event-chip"]')!
        .click();
    });
    act(() => {
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="event-section-active-toggle"]'
        )!
        .click();
      container!
        .querySelector<HTMLButtonElement>(
          '[data-testid="event-section-upcoming-toggle"]'
        )!
        .click();
    });

    expect(
      container!
        .querySelector('[data-testid="event-section-active-toggle"]')!
        .getAttribute('aria-expanded')
    ).toBe('false');
    expect(
      container!
        .querySelector('[data-testid="event-section-upcoming-toggle"]')!
        .getAttribute('aria-expanded')
    ).toBe('true');

    // Close & reopen desktop popover
    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="tophud-event-chip"]')!
        .click();
    });
    expect(
      container!.querySelector('[data-testid="event-hud-popover"]')
    ).toBeNull();

    act(() => {
      container!
        .querySelector<HTMLButtonElement>('[data-testid="tophud-event-chip"]')!
        .click();
    });
    expect(
      container!
        .querySelector('[data-testid="event-section-active-toggle"]')!
        .getAttribute('aria-expanded')
    ).toBe('true');
    expect(
      container!
        .querySelector('[data-testid="event-section-upcoming-toggle"]')!
        .getAttribute('aria-expanded')
    ).toBe('false');

    // Also verify phone BottomSheet renders the same reset state
    act(() => {
      setViewport(360, 740);
    });
    const sheetPopover = document.body.querySelector(
      '[data-testid="event-hud-popover"]'
    );
    expect(sheetPopover).not.toBeNull();
    expect(
      sheetPopover!
        .querySelector('[data-testid="event-section-active-toggle"]')!
        .getAttribute('aria-expanded')
    ).toBe('true');
    expect(
      sheetPopover!
        .querySelector('[data-testid="event-section-upcoming-toggle"]')!
        .getAttribute('aria-expanded')
    ).toBe('false');
  });
});
