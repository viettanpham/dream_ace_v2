// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createDefaultAdminConfig,
  createFreshCampaignState,
} from '../../engine/migration';
import { EN_TRANSLATIONS } from '../../i18n/en';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import { useGameStore } from '../../store/useGameStore';
import {
  getHubForTab,
  getVisibleHubs,
  resolveHubTargetTab,
} from '../../utils/hubNav';
import { CommandView } from '../command/CommandView';
import { GarageView } from '../GarageView';
import { readStatusBoardCollapsed } from '../RadarStatusBoard';
import { ShopScreen } from '../ShopScreen';
import { SidebarNav } from '../SidebarNav';
import { SkillView } from '../SkillView';
import { TopHud } from '../TopHud';
import { WarehouseView } from '../WarehouseView';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setViewport(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width,
  });
  Object.defineProperty(window, 'innerHeight', {
    writable: true,
    configurable: true,
    value: height,
  });
  window.dispatchEvent(new Event('resize'));
}

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let initialSnapshot: ReturnType<typeof useGameStore.getState>;

beforeEach(() => {
  window.localStorage.clear();
  initialSnapshot = useGameStore.getState();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  const fresh = createFreshCampaignState();
  useGameStore.setState({
    ...fresh,
    adminConfig: createDefaultAdminConfig(),
    language: 'vi',
    screen: 'HANGAR',
    activeTab: 'map',
    hubLastTab: {},
    mapLaunchRequest: null,
    battle: null,
  });
});

afterEach(() => {
  if (root) {
    act(() => {
      root!.unmount();
    });
    root = null;
  }
  if (container) {
    container.remove();
    container = null;
  }
  useGameStore.setState({
    pilot: initialSnapshot.pilot,
    adminConfig: initialSnapshot.adminConfig,
    language: initialSnapshot.language,
    screen: 'HANGAR',
    activeTab: 'map',
    hubLastTab: {},
    mapLaunchRequest: null,
    battle: null,
  });
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('TASK UI-NAV-4 — 4 hubs, HubTabs, map-as-home, launch flow, radar & badges', () => {
  it('ITEM 1: RadarStatusBoard defaults collapsed when viewport height < 1000px', () => {
    setViewport(1440, 900);
    expect(readStatusBoardCollapsed()).toBe(true);
    setViewport(1920, 1080);
    expect(readStatusBoardCollapsed()).toBe(false);
  });

  it('ITEM 2: hub mapping & visibility rules', () => {
    expect(getHubForTab('map')).toBe('map');
    expect(getHubForTab('gear')).toBe('aircraft');
    expect(getHubForTab('garage')).toBe('aircraft');
    expect(getHubForTab('skill')).toBe('aircraft');
    expect(getHubForTab('shop')).toBe('logistics');
    expect(getHubForTab('warehouse')).toBe('logistics');
    expect(getHubForTab('command')).toBe('command');
    expect(getHubForTab('fleets')).toBe('command');
    expect(getHubForTab('library')).toBeNull();

    const defaultAdmin = createDefaultAdminConfig();
    expect(getVisibleHubs(defaultAdmin)).toEqual([
      'map',
      'aircraft',
      'logistics',
      'command',
    ]);
    expect(resolveHubTargetTab('aircraft', {}, defaultAdmin)).toBe('gear');
    expect(resolveHubTargetTab('logistics', {}, defaultAdmin)).toBe('shop');
    expect(resolveHubTargetTab('command', {}, defaultAdmin)).toBe('command');
  });

  it('ITEM 2: session last-tab memory per hub', () => {
    act(() => {
      useGameStore.getState().setActiveTab('skill');
    });
    expect(useGameStore.getState().hubLastTab.aircraft).toBe('skill');

    act(() => {
      useGameStore.getState().openHub('logistics');
    });
    expect(useGameStore.getState().activeTab).toBe('shop');

    act(() => {
      useGameStore.getState().setActiveTab('warehouse');
    });
    expect(useGameStore.getState().hubLastTab.logistics).toBe('warehouse');

    act(() => {
      useGameStore.getState().openHub('aircraft');
    });
    expect(useGameStore.getState().activeTab).toBe('skill');

    act(() => {
      useGameStore.getState().openHub('logistics');
    });
    expect(useGameStore.getState().activeTab).toBe('warehouse');
  });

  it('ITEM 2 & 5: phone bottom bar has 4 hubs (no More sheet), TopHud has Library icon and no Settings deploy button', () => {
    setViewport(390, 800);
    act(() => {
      root!.render(createElement('div', null, createElement(TopHud), createElement(SidebarNav)));
    });

    const mobileBar = container!.querySelector('[data-testid="nav-mobile-bar"]');
    expect(mobileBar).not.toBeNull();
    expect(mobileBar!.querySelectorAll('button').length).toBe(4);
    expect(container!.querySelector('[data-testid="nav-mobile-more"]')).toBeNull();
    expect(container!.querySelector('[data-testid="nav-mobile-more-sheet"]')).toBeNull();

    const libBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="tophud-mobile-library-btn"]'
    );
    expect(libBtn).not.toBeNull();
    expect(libBtn!.getAttribute('aria-label')).toBe(VI_TRANSLATIONS['sidebar.library']);

    const settingsBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="tophud-settings-btn"]'
    );
    expect(settingsBtn).not.toBeNull();
    act(() => {
      settingsBtn!.click();
    });

    const deployText = VI_TRANSLATIONS['nav.deploy'];
    const allButtons = Array.from(document.body.querySelectorAll('button'));
    const settingsDeploy = allButtons.find(
      (b) =>
        b.textContent?.includes(deployText) &&
        !b.closest('[data-testid="nav-desktop-sidebar"]') &&
        !b.closest('[data-testid="nav-tablet-rail"]')
    );
    expect(settingsDeploy).toBeUndefined();
  });

  it('ITEM 3: single HubTabs row and no duplicate page titles across tabbed hubs', () => {
    const cases: Array<{
      tab: 'shop' | 'warehouse' | 'garage' | 'skill' | 'command';
      component: typeof ShopScreen;
      tabsTestId: string;
      forbiddenTitle: string;
    }> = [
      {
        tab: 'shop',
        component: ShopScreen,
        tabsTestId: 'hub-tabs-logistics',
        forbiddenTitle: VI_TRANSLATIONS['shop.title'],
      },
      {
        tab: 'warehouse',
        component: WarehouseView,
        tabsTestId: 'hub-tabs-logistics',
        forbiddenTitle: VI_TRANSLATIONS['warehouse.title'],
      },
      {
        tab: 'garage',
        component: GarageView,
        tabsTestId: 'hub-tabs-aircraft',
        forbiddenTitle: VI_TRANSLATIONS['garage.title'],
      },
      {
        tab: 'skill',
        component: SkillView,
        tabsTestId: 'hub-tabs-aircraft',
        forbiddenTitle: 'Kỹ năng',
      },
      {
        tab: 'command',
        component: CommandView,
        tabsTestId: 'hub-tabs-command',
        forbiddenTitle: VI_TRANSLATIONS['command.title'],
      },
    ];

    for (const c of cases) {
      act(() => {
        useGameStore.setState({ activeTab: c.tab });
        root!.render(createElement(c.component));
      });
      const hubTabsEls = container!.querySelectorAll(
        `[data-testid="${c.tabsTestId}"]`
      );
      expect(hubTabsEls.length).toBe(1);
      expect(hubTabsEls[0].querySelectorAll('[role="tablist"]').length).toBe(1);
      const headings = Array.from(container!.querySelectorAll('h1, h2')).map(
        (h) => h.textContent?.trim() ?? ''
      );
      expect(headings).not.toContain(c.forbiddenTitle);
    }
  });

  it('ITEM 4: map is home on startCampaign, continueCampaign, and returnToHangar', () => {
    act(() => {
      useGameStore.setState({ activeTab: 'gear' });
      useGameStore.getState().returnToHangar();
    });
    expect(useGameStore.getState().activeTab).toBe('map');

    act(() => {
      useGameStore.setState({ activeTab: 'shop', screen: 'TITLE' });
      useGameStore.getState().continueCampaign();
    });
    expect(useGameStore.getState().activeTab).toBe('map');

    act(() => {
      useGameStore.setState({ activeTab: 'skill', screen: 'TITLE' });
      useGameStore.getState().startCampaign('pilot_test', 'striker');
    });
    expect(useGameStore.getState().activeTab).toBe('map');
  });

  it('ITEM 5: sidebar deploy button hides on map and triggers map launch request from other tabs', () => {
    setViewport(1440, 900);
    act(() => {
      useGameStore.setState({ activeTab: 'map', mapLaunchRequest: null });
      root!.render(createElement(SidebarNav));
    });
    expect(
      container!.querySelector('[data-testid="sidebar-deploy-btn"]')
    ).toBeNull();

    act(() => {
      useGameStore.setState({ activeTab: 'gear' });
    });
    const deployBtn = container!.querySelector<HTMLButtonElement>(
      '[data-testid="sidebar-deploy-btn"]'
    );
    expect(deployBtn).not.toBeNull();
    act(() => {
      deployBtn!.click();
    });
    expect(useGameStore.getState().activeTab).toBe('map');
    expect(useGameStore.getState().mapLaunchRequest).not.toBeNull();
  });

  it('ITEM 6: map raid and operation badge translations use full words in vi & en', () => {
    expect(VI_TRANSLATIONS['map.raidCountdownMonths']).toContain('tháng');
    expect(EN_TRANSLATIONS['map.raidCountdownMonths']).toContain('months');
    expect(VI_TRANSLATIONS['map.nodeWorldOpBadge']).toContain('ngày');
    expect(EN_TRANSLATIONS['map.nodeWorldOpBadge']).toContain('days');
    expect(VI_TRANSLATIONS['map.statusBadge.worldOpDays']).toContain('ngày');
    expect(EN_TRANSLATIONS['map.statusBadge.worldOpDays']).toContain('days');
  });
});
