// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ensureStartingFleetAdmirals } from '../../engine/admirals';
import {
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_FLEETS_CONFIG,
  createInitialPilotFleets,
} from '../../engine/fleets';
import { createDefaultAdminConfig } from '../../engine/migration';
import { DEFAULT_NATION_CONFIG } from '../../engine/nationConfig';
import { getMapNodes } from '../../data/maps';
import { useGameStore } from '../../store/useGameStore';
import type { NationInboxItem } from '../../types/game';
import { isFleetsTabVisible } from '../../utils/hubNav';
import { HangarScreen } from '../HangarScreen';
import { ShopScreen } from '../ShopScreen';
import { WarehouseView } from '../WarehouseView';
import { CommandInboxTab } from '../command/CommandInboxTab';
import { CommandOverviewTab } from '../command/CommandOverviewTab';
import { CommandView, getVisibleCommandGroups } from '../command/CommandView';

describe('TASK UI-HAUCAN-CHIHUY', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;
  let originalWidth = 1024;

  beforeEach(() => {
    (
      globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    originalWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 1440,
    });
    window.localStorage.clear();

    useGameStore.getState().resetCampaign();
    useGameStore.getState().startCampaign('Tester', 'striker');
    useGameStore.getState().setLanguage('vi');

    const current = useGameStore.getState();
    useGameStore.setState({
      activeTab: 'shop',
      shopSubTab: 'buy',
      commandTabRequest: null,
      pilot: {
        ...current.pilot,
        credits: 500_000,
        warPoints: 5_000,
      },
      supplyShopStock: [{ templateId: 'sup_hp_t1', remaining: 5 }],
      supplyShopStockWp: [{ slotId: 'wp_s1', templateId: 'sup_hp_t1', remaining: 3 }],
      voucherShopStockWp: [{ voucherId: 'v_credit_1', remaining: 2 }],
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
    if (container) {
      container.remove();
      container = null;
    }
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: originalWidth,
    });
  });

  it('Shop buy tab uses ONE filter button at PC width (no inline slot/class rows) and row opens detail sheet to buy', () => {
    act(() => {
      root!.render(createElement(ShopScreen));
    });

    expect(container!.querySelector('[data-testid="shop-toolbar"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="shop-filter-open-btn"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="shop-slot-tabs"]')).toBeNull();
    expect(container!.querySelector('[data-testid="shop-class-tabs"]')).toBeNull();

    const firstItem = useGameStore.getState().shopStock[0];
    expect(firstItem).toBeDefined();
    const rowBtn = container!.querySelector(
      `[data-testid="shop-item-card-${firstItem.instanceId}"]`
    ) as HTMLButtonElement;
    expect(rowBtn).not.toBeNull();

    act(() => {
      rowBtn.click();
    });

    const buyBtn = document.querySelector(
      `[data-testid="shop-detail-buy-btn-${firstItem.instanceId}"]`
    ) as HTMLButtonElement;
    expect(buyBtn).not.toBeNull();

    const creditsBefore = useGameStore.getState().pilot.credits;
    act(() => {
      buyBtn.click();
    });

    const after = useGameStore.getState();
    expect(after.pilot.credits).toBe(creditsBefore - firstItem.price);
    expect(after.shopStock.find((s) => s.instanceId === firstItem.instanceId)?.soldOut).toBe(true);
  });

  it('Supply shop splits CR and WP areas with 2-button switch', () => {
    useGameStore.setState({ shopSubTab: 'supply' });
    act(() => {
      root!.render(createElement(ShopScreen));
    });

    expect(container!.querySelector('[data-testid="supply-area-switch"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="supply-credit-section"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="supply-wp-section"]')).toBeNull();

    const wpBtn = container!.querySelector('[data-testid="supply-tab-wp"]') as HTMLButtonElement;
    act(() => {
      wpBtn.click();
    });

    expect(container!.querySelector('[data-testid="supply-credit-section"]')).toBeNull();
    expect(container!.querySelector('[data-testid="supply-wp-section"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="voucher-wp-section"]')).not.toBeNull();
  });

  it('Warehouse removes empty toolbar box and renders 72px cells', () => {
    const state = useGameStore.getState();
    const eqId = Object.values(state.pilot.gears[state.pilot.activeGearId].equipped).find(Boolean);
    const eqItem = state.pilot.inventory.find((i) => i.instanceId === eqId);
    expect(eqItem).toBeDefined();

    act(() => {
      root!.render(createElement(WarehouseView));
    });

    const filterEl = container!.querySelector('[data-testid="warehouse-slot-filter"]');
    expect(filterEl).not.toBeNull();
    const moveAllBtn = container!.querySelector('[data-testid="warehouse-move-all-btn"]');
    expect(moveAllBtn).not.toBeNull();
    expect(filterEl!.parentElement).toBe(moveAllBtn!.parentElement);
    expect(filterEl!.closest('section')).toBeNull();

    const cell = container!.querySelector(
      `[data-testid="warehouse-cell-box-${eqItem!.instanceId}"]`
    ) as HTMLElement;
    expect(cell).not.toBeNull();
    expect(cell.className).toContain('h-[72px]');
    expect(cell.className).not.toContain('bg-emerald-500/12');
    expect(
      container!.querySelector(`[data-testid="warehouse-equipped-badge-${eqItem!.instanceId}"]`)
    ).not.toBeNull();
  });

  it('Fleets hub consolidates Commander & Regular fleets, isFleetsTabVisible uses OR, and openCommandSubTab("fleet", id) focuses fleet', () => {
    const baseAdmin = createDefaultAdminConfig();
    const baseFleets = baseAdmin.fleets ?? DEFAULT_FLEETS_CONFIG;
    const baseCmdr = {
      ...DEFAULT_COMMANDER_FLEETS_CONFIG,
      ...baseFleets.commander,
    };
    expect(
      isFleetsTabVisible({
        ...baseAdmin,
        fleets: {
          ...baseFleets,
          switchOn: true,
          commander: { ...baseCmdr, switchOn: false },
        },
      })
    ).toBe(true);
    expect(
      isFleetsTabVisible({
        ...baseAdmin,
        fleets: {
          ...baseFleets,
          switchOn: false,
          commander: { ...baseCmdr, switchOn: true },
        },
      })
    ).toBe(true);

    const currentPilot = useGameStore.getState().pilot;
    const withFleets = {
      ...currentPilot,
      fleets: createInitialPilotFleets(currentPilot, baseFleets, () => 0.25),
    };
    const seededPilot = ensureStartingFleetAdmirals(withFleets, baseAdmin, () => 0.25);
    const firstFleetId = seededPilot.fleets?.ally?.[0]?.id;
    expect(firstFleetId).toBeTruthy();

    useGameStore.setState({
      pilot: seededPilot,
      adminConfig: {
        ...baseAdmin,
        fleets: {
          ...baseFleets,
          switchOn: true,
          commander: { ...baseCmdr, switchOn: true },
        },
      },
      activeTab: 'fleets',
    });

    act(() => {
      root!.render(createElement(HangarScreen));
    });

    expect(container!.querySelector('[data-testid="fleets-switch-cmdr"]')).not.toBeNull();
    expect(container!.querySelector('[data-testid="fleets-switch-regular"]')).not.toBeNull();

    // openCommandSubTab('fleet', firstFleetId) switches to Fleets > Regular & focuses target fleet
    act(() => {
      useGameStore.getState().openCommandSubTab('fleet', firstFleetId);
    });

    expect(useGameStore.getState().activeTab).toBe('fleets');
    const regularBtn = container!.querySelector(
      '[data-testid="fleets-switch-regular"]'
    ) as HTMLButtonElement;
    expect(regularBtn.getAttribute('aria-selected')).toBe('true');

    const card = container!.querySelector(
      `[data-testid="fleet-card-${firstFleetId}"]`
    ) as HTMLElement;
    expect(card).not.toBeNull();
    expect(card.getAttribute('data-focused')).toBe('true');
    expect(
      container!.querySelector(`[data-testid="fleet-details-${firstFleetId}"]`)
    ).not.toBeNull();
  });

  it('CommandView has no fleet section and labels military tab as Tình báo', () => {
    const { adminConfig, pilot } = useGameStore.getState();
    const groups = getVisibleCommandGroups(adminConfig, pilot);
    const allSections = groups.flatMap((g) => g.visibleSections.map((s) => s.id));
    expect(allSections).not.toContain('fleet' as string);

    act(() => {
      root!.render(createElement(CommandView));
    });

    const intelTab = container!.querySelector('[data-testid="command-tab-military"]');
    expect(intelTab).not.toBeNull();
    expect(intelTab!.textContent).toContain('Tình báo');
    expect(container!.querySelector('[data-testid="command-section-fleet"]')).toBeNull();
  });

  it('CommandOverviewTab shows Action Needed lines and empty message when clear; inbox formats decimal days as days/hours', () => {
    const baseState = useGameStore.getState();
    const baseNation = baseState.adminConfig.nation ?? DEFAULT_NATION_CONFIG;
    const baseFleets = baseState.adminConfig.fleets ?? DEFAULT_FLEETS_CONFIG;
    const cleanAdmin = {
      ...baseState.adminConfig,
      nation: {
        ...baseNation,
        switches: {
          ...baseNation.switches,
          managers: false,
          intelMerchant: false,
        },
      },
      fleets: {
        ...baseFleets,
        commander: {
          ...DEFAULT_COMMANDER_FLEETS_CONFIG,
          ...baseFleets.commander,
          switchOn: false,
        },
      },
    };
    const cleanPilot = {
      ...baseState.pilot,
      nationInbox: { items: [] },
      baseStates: {},
    };
    useGameStore.setState({ adminConfig: cleanAdmin, pilot: cleanPilot });

    act(() => {
      root!.render(createElement(CommandOverviewTab, { onOpenLog: () => {} }));
    });
    expect(container!.querySelector('[data-testid="overview-action-empty"]')).not.toBeNull();

    // Now add an open inbox item & an under-attack allied base
    const alliedNode = getMapNodes()[0];
    const openLetter: NationInboxItem = {
      id: 'inbox_test_1',
      kind: 'reinforce_request',
      action: 'counter_offensive',
      sectorId: alliedNode.id,
      amount: 2,
      risk: 'medium',
      status: 'open',
      createdDay: 0,
      deadlineDay: 2.9979,
      councilPick: 'approve',
      payload: { need: 2, capitalAvailable: 4, fleetAvailable: 1 },
    };
    useGameStore.setState({
      pilot: {
        ...cleanPilot,
        worldClock: { ...cleanPilot.worldClock, worldDay: 0 },
        nationInbox: { items: [openLetter] },
        baseStates: {
          [alliedNode.id]: {
            faction: 'allied',
            garrison: 5,
            underAttack: true,
          } as never,
        },
      },
    });

    act(() => {
      root!.render(createElement(CommandOverviewTab, { onOpenLog: () => {} }));
    });

    expect(container!.querySelector('[data-testid="overview-action-empty"]')).toBeNull();
    const inboxLine = container!.querySelector('[data-testid="overview-action-inbox"]');
    expect(inboxLine).not.toBeNull();
    expect(inboxLine!.textContent).toContain('2 ngày 23 giờ');
    expect(
      container!.querySelector(`[data-testid="overview-action-attack-${alliedNode.id}"]`)
    ).not.toBeNull();

    // Inbox card itself must also show "2 ngày 23 giờ", never "2.9979"
    act(() => {
      root!.render(createElement(CommandInboxTab));
    });
    const reinforceCard = container!.querySelector('[data-testid="inbox-reinforce-inbox_test_1"]');
    expect(reinforceCard).not.toBeNull();
    expect(reinforceCard!.textContent).toContain('2 ngày 23 giờ');
    expect(reinforceCard!.textContent).not.toContain('2.9979');
  });
});
