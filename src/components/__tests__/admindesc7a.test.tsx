// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EN_TRANSLATIONS } from '../../i18n/en';
import { VI_TRANSLATIONS } from '../../i18n/vi';
import { useGameStore } from '../../store/useGameStore';
import type { AdminConfig, PilotAccount } from '../../types/game';
import { AdminPanel } from '../AdminPanel';

(
  globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;
let basePilotSnapshot: PilotAccount | null = null;
let baseAdminSnapshot: AdminConfig | null = null;

function clonePilot(p: PilotAccount): PilotAccount {
  return JSON.parse(JSON.stringify(p)) as PilotAccount;
}

function cloneAdmin(a: AdminConfig): AdminConfig {
  return JSON.parse(JSON.stringify(a)) as AdminConfig;
}

function setReactInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function openShopSections(sectionIds: readonly string[]) {
  act(() => {
    root!.render(createElement(AdminPanel));
  });
  act(() => {
    container!
      .querySelector<HTMLButtonElement>('[data-testid="admin-tab-shop"]')!
      .click();
  });
  for (const id of sectionIds) {
    const toggle = container!.querySelector<HTMLButtonElement>(
      `[data-testid="admin-section-toggle-${id}"]`
    );
    if (toggle && toggle.getAttribute('aria-expanded') === 'false') {
      act(() => {
        toggle.click();
      });
    }
  }
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  if (!basePilotSnapshot) {
    basePilotSnapshot = clonePilot(useGameStore.getState().pilot);
  }
  if (!baseAdminSnapshot) {
    baseAdminSnapshot = cloneAdmin(useGameStore.getState().adminConfig);
  }
  useGameStore.setState({
    pilot: clonePilot(basePilotSnapshot),
    adminConfig: cloneAdmin(baseAdminSnapshot),
    adminPanelOpen: true,
    language: 'vi',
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

describe('TASK ADMIN-DESC-7a — Admin shop hints part 1 & live examples', () => {
  it('1) vi/en key parity and non-empty strings for all 20 hints and 18 live examples', () => {
    const prefixes = [
      'admin.hint.shop-stock.',
      'admin.hint.price-table.',
      'admin.hint.shop-module-drop.',
      'admin.hint.shop-force-add.',
      'admin.hint.supply-shop.',
    ];
    const matchesHint = (k: string) => prefixes.some((p) => k.startsWith(p));
    const viHints = Object.keys(VI_TRANSLATIONS).filter(matchesHint);
    const enHints = Object.keys(EN_TRANSLATIONS).filter(matchesHint);

    expect(viHints.length).toBe(20);
    expect(enHints.sort()).toEqual(viHints.slice().sort());

    const liveKeys = [
      'admin.shopStock.minStockEx',
      'admin.shopStock.maxStockEx',
      'admin.shopStock.priceMultEx',
      'admin.shopStock.rarityWeightEx',
      'admin.moduleDrop.factorPctEx',
      'admin.moduleDrop.shopCountEx',
      'admin.moduleDrop.statWeightEx',
      'admin.moduleDrop.traitWeightEx',
      'admin.supplyShop.minTypesEx',
      'admin.supplyShop.maxTypesEx',
      'admin.supplyShop.minQtyEx',
      'admin.supplyShop.maxQtyEx',
      'admin.supplyShop.maxRefreshesEx',
      'admin.supplyShop.refreshBaseCostEx',
      'admin.supplyShop.wpPriceDivisorEx',
      'admin.supplyShop.wpMinTierEx',
      'admin.supplyShop.wpDupWeightEx',
      'admin.supplyShop.wpMaxCopiesEx',
    ];

    for (const k of [...viHints, ...liveKeys]) {
      const viVal = (VI_TRANSLATIONS as Record<string, string>)[k];
      const enVal = (EN_TRANSLATIONS as Record<string, string>)[k];
      expect(typeof viVal).toBe('string');
      expect(typeof enVal).toBe('string');
      expect(viVal.trim().length).toBeGreaterThan(0);
      expect(enVal.trim().length).toBeGreaterThan(0);
    }
  });

  it('2) renders AdminFieldHint in shop-stock, price-table, shop-module-drop, shop-force-add, and supply-shop', () => {
    openShopSections([
      'shop-stock',
      'price-table',
      'shop-module-drop',
      'shop-force-add',
      'supply-shop',
    ]);

    expect(
      container!.querySelector('[data-testid="admin-hint-shop-stock-minStock"]')
    ).not.toBeNull();
    expect(
      container!.querySelector('[data-testid="admin-hint-price-table-search"]')
    ).not.toBeNull();
    expect(
      container!.querySelectorAll(
        '[data-testid="admin-hint-price-table-overrideCr"]'
      ).length
    ).toBe(1);
    expect(
      container!.querySelector(
        '[data-testid="admin-hint-shop-module-drop-factorPct"]'
      )
    ).not.toBeNull();
    expect(
      container!.querySelectorAll(
        '[data-testid="admin-hint-shop-force-add-selectors"]'
      ).length
    ).toBe(1);
    expect(
      container!.querySelector(
        '[data-testid="admin-hint-supply-shop-supplyShopMinTypes"]'
      )
    ).not.toBeNull();
  });

  it('3) live examples in shop-module-drop and supply-shop follow current input values', () => {
    openShopSections(['shop-module-drop', 'supply-shop']);

    act(() => {
      setReactInputValue(
        container!.querySelector<HTMLInputElement>(
          '[data-testid="admin-module-drop-factor"]'
        )!,
        '25'
      );
    });

    expect(
      container!.querySelector('[data-testid="admin-module-drop-factor-ex"]')
        ?.textContent
    ).toBe('Với 25%, cứ 100 lượt rơi đồ có khoảng 25 module');

    act(() => {
      setReactInputValue(
        container!.querySelector<HTMLInputElement>(
          '[data-testid="admin-supply-shop-refresh-base-cost"]'
        )!,
        '750'
      );
    });

    expect(
      container!.querySelector(
        '[data-testid="admin-supply-shop-refresh-base-cost-ex"]'
      )?.textContent
    ).toBe('Bấm làm mới lần đầu tốn 750 CR');
  });
});
