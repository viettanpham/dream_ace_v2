// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { sanitizeCommanderFleetsConfig, sanitizeFleetsConfig } from '../../engine/fleets';
import { createDefaultAdminConfig, createFreshCampaignState } from '../../engine/migration';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { useGameStore } from '../../store/useGameStore';
import { CommandView } from '../command/CommandView';
import { HangarScreen } from '../HangarScreen';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

function makeFullConfig() {
  const base = createDefaultAdminConfig();
  const baseLife = sanitizeBaseLifeConfig(base.baseLife);
  const fleets = sanitizeFleetsConfig(base.fleets);
  const nation = sanitizeNationConfig(base.nation);
  return {
    ...base,
    baseLife: {
      ...baseLife,
      switches: { ...baseLife.switches, economy: true },
    },
    nation: {
      ...nation,
      switches: {
        ...nation.switches,
        subsidyInbox: true,
        council: true,
        policies: true,
        managers: true,
        enemyLeaders: true,
        enemyManagers: true,
        intelMerchant: true,
      },
    },
    fleets: {
      ...fleets,
      switchOn: true,
      commander: {
        ...sanitizeCommanderFleetsConfig(fleets.commander),
        switchOn: true,
      },
    },
  };
}

beforeEach(() => {
  window.localStorage.clear();
  const fresh = createFreshCampaignState('PilotCmdTabs1', 'striker');
  useGameStore.setState({
    ...fresh,
    screen: 'HANGAR',
    activeTab: 'command',
    language: 'vi',
    commandTabRequest: null,
    adminConfig: makeFullConfig(),
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) {
    act(() => {
      root?.unmount();
    });
    root = null;
  }
  if (container && container.parentNode) {
    container.parentNode.removeChild(container);
  }
  container = null;
});

describe('TASK CMD-TABS-1 — Fleets screen + 5 Command tabs', () => {
  it('1) CommandView renders 5 group tabs and excludes cmdr', () => {
    act(() => {
      root!.render(createElement(CommandView));
    });

    const tabs = Array.from(container!.querySelectorAll('[role="tab"]')).map((el) =>
      el.getAttribute('data-testid')
    );
    expect(tabs).toEqual([
      'command-tab-overview',
      'command-tab-inbox',
      'command-tab-nation',
      'command-tab-bases',
      'command-tab-military',
    ]);
    expect(container!.querySelector('[data-testid="command-tab-cmdr"]')).toBeNull();
  });

  it('2) stacked blocks: first open, others closed/unmounted; toggle opens and closes', () => {
    act(() => {
      root!.render(createElement(CommandView));
    });

    const overviewSec = container!.querySelector('[data-testid="command-section-overview"]')!;
    const eventsSec = container!.querySelector('[data-testid="command-section-events"]')!;
    const logSec = container!.querySelector('[data-testid="command-section-log"]')!;

    expect(overviewSec.getAttribute('data-open')).toBe('true');
    expect(eventsSec.getAttribute('data-open')).toBe('false');
    expect(logSec.getAttribute('data-open')).toBe('false');
    expect(eventsSec.children.length).toBe(1); // header only when closed

    const toggleEvents = container!.querySelector(
      '[data-testid="command-section-toggle-events"]'
    ) as HTMLButtonElement;
    expect(toggleEvents.textContent).toContain('Mở');

    act(() => {
      toggleEvents.click();
    });
    expect(eventsSec.getAttribute('data-open')).toBe('true');
    expect(toggleEvents.textContent).toContain('Thu gọn');
    expect(eventsSec.children.length).toBe(2); // header + mounted body

    act(() => {
      toggleEvents.click();
    });
    expect(eventsSec.getAttribute('data-open')).toBe('false');
    expect(eventsSec.children.length).toBe(1);
  });

  it('3) openCommandSubTab("staff") opens Căn cứ tab and expands Nhân sự block', () => {
    act(() => {
      useGameStore.getState().openCommandSubTab('staff');
      root!.render(createElement(HangarScreen));
    });

    const basesTab = container!.querySelector(
      '[data-testid="command-tab-bases"]'
    )!;
    expect(basesTab.getAttribute('aria-selected')).toBe('true');
    const staffSec = container!.querySelector(
      '[data-testid="command-section-staff"]'
    )!;
    expect(staffSec).not.toBeNull();
    expect(staffSec.getAttribute('data-open')).toBe('true');
  });

  it('4) openCommandSubTab("cmdr") opens fleets screen; falls back to GEAR when hidden', () => {
    act(() => {
      useGameStore.getState().openCommandSubTab('cmdr');
      root!.render(createElement(HangarScreen));
    });

    expect(useGameStore.getState().activeTab).toBe('fleets');
    expect(container!.querySelector('[data-testid="fleets-view"]')).not.toBeNull();

    // Turn commander fleets off -> fallback to GEAR
    const cfg = makeFullConfig();
    cfg.fleets.commander.switchOn = false;
    act(() => {
      useGameStore.setState({ adminConfig: cfg });
    });
    expect(container!.querySelector('[data-testid="fleets-view"]')).toBeNull();
    expect(container!.querySelector('[data-testid="gear-chooser-bar"]')).not.toBeNull();
  });

  it('5) phone bar has Hạm đội and no Thư viện; desktop keeps Thư viện; GarageView has phone-only Thư viện btn', () => {
    act(() => {
      useGameStore.setState({ activeTab: 'garage' });
      root!.render(createElement(HangarScreen));
    });

    const mobileNav = container!.querySelector('nav[aria-label="Mobile navigation"]')!;
    const mobileBtns = Array.from(mobileNav.querySelectorAll('button'));
    expect(mobileNav.querySelector('[data-testid="nav-mobile-fleets"]')).not.toBeNull();
    expect(mobileNav.querySelector('[data-testid="nav-mobile-library"]')).toBeNull();
    expect(mobileNav.querySelector('[data-testid="nav-mobile-more"]')).not.toBeNull();
    const gridEl = mobileNav.firstElementChild as HTMLElement;
    expect(mobileBtns.length).toBe(5);
    expect(gridEl.style.gridTemplateColumns).toMatch(/^repeat\(5, minmax\(0(px)?, 1fr\)\)$/);

    expect(container!.querySelector('[data-testid="nav-desktop-library"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="nav-desktop-fleets"]')).not.toBeNull();

    const libBtn = container!.querySelector(
      '[data-testid="garage-open-library-btn"]'
    ) as HTMLButtonElement;
    expect(libBtn).not.toBeNull();
    expect(libBtn.className).toContain('md:hidden');
    act(() => {
      libBtn.click();
    });
    expect(useGameStore.getState().activeTab).toBe('library');
  });
});
